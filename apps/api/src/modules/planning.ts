import { syncBranch, cancelFutureSlots } from './transitions';
import { units, sessions } from '../db';
import { sql } from 'drizzle-orm';
import { tasks } from '../db';
import { Router } from 'express';
import { and, desc, eq, inArray } from 'drizzle-orm';
import * as v from 'valibot';
import {
  GoalStatus,
  WorkingUnitStatus,
  cycleToday,
  scheduleError,
  goalLifecycle,
} from '@execution-os/contracts';
import { milestones, goals, type Database } from '../db';
import { HttpError, id, route, title } from '../http';

const date = v.optional(
  v.nullable(v.pipe(v.string(), v.isoTimestamp(), v.toDate())),
);
const milestone = v.strictObject({
  archivedAt: date,
  weight: v.optional(
    v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(10000)),
  ),
  title,
  description: v.optional(v.pipe(v.string(), v.maxLength(4000))),
  dueDate: date,
  status: v.optional(v.enum(WorkingUnitStatus)),
  position: v.optional(
    v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(99999)),
  ),
});
const task = v.strictObject({
  ...v.omit(milestone, ['position', 'weight']).entries,
  priority: v.optional(v.picklist(['LOW', 'MEDIUM', 'HIGH', 'URGENT'])),
  estimatedSessions: v.optional(
    v.nullable(
      v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(99999)),
    ),
  ),
});
const goal = v.strictObject({
  area: v.optional(title),
  measure: v.optional(
    v.nullable(
      v.union([
        v.pipe(
          v.object({
            mode: v.literal('numeric'),
            baseline: v.number(),
            current: v.number(),
            target: v.number(),
          }),
          v.check((m) => m.baseline !== m.target),
        ),
        v.object({
          mode: v.literal('manual'),
          percent: v.pipe(v.number(), v.minValue(0), v.maxValue(100)),
        }),
        v.object({ mode: v.literal('weighted') }),
      ]),
    ),
  ),
  title,
  description: v.optional(v.pipe(v.string(), v.maxLength(4000))),
  targetDate: date,
  status: v.optional(v.enum(GoalStatus)),
  archivedAt: date,
  startDate: v.optional(v.nullable(v.pipe(v.string(), v.isoDate()))),
});

// Serialize status changes with Focus commands from other devices.
async function guardSession(
  tx: Database,
  owner: string,
  params: Record<string, string>,
  patch: { status?: string; archivedAt?: Date | null },
) {
  if (
    !patch.archivedAt &&
    (!patch.status || ['ACTIVE', 'IN_PROGRESS'].includes(patch.status))
  )
    return;
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${owner}))`);
  const [running] = await tx
    .select({ id: sessions.id })
    .from(sessions)
    .leftJoin(units, eq(sessions.workingUnitId, units.id))
    .where(
      and(
        eq(sessions.owner, owner),
        eq(sessions.goalId, v.parse(id, params.id)),
        params.mid ? eq(units.milestoneId, v.parse(id, params.mid)) : undefined,
        params.tid ? eq(units.taskId, v.parse(id, params.tid)) : undefined,
        params.uid ? eq(units.id, v.parse(id, params.uid)) : undefined,
        inArray(sessions.status, ['RUNNING', 'PAUSED']),
      ),
    )
    .limit(1);
  if (running)
    throw new HttpError(
      409,
      'Finish the active session before changing this status.',
    );
}

export function planning(db: Database): Router {
  const router = Router();
  const owned = (owner: string, key: string) =>
    and(eq(goals.owner, owner), eq(goals.id, v.parse(id, key)));

  async function activateDue(owner: string) {
    await db
      .update(goals)
      .set({ status: GoalStatus.ACTIVE, updatedAt: new Date() })
      .where(
        and(
          eq(goals.owner, owner),
          eq(goals.status, GoalStatus.SCHEDULED),
          sql`${goals.archivedAt} IS NULL AND ${goals.startDate} <= ${cycleToday()}`,
        ),
      );
  }
  router.get(
    '/',
    route(async (_, owner) => {
      await activateDue(owner);
      return db
        .select()
        .from(goals)
        .where(eq(goals.owner, owner))
        .orderBy(desc(goals.createdAt));
    }),
  );
  router.get(
    '/:id',
    route(async (req, owner) => {
      await activateDue(owner);
      const [result] = await db
        .select()
        .from(goals)
        .where(owned(owner, req.params.id));
      return result;
    }),
  );
  router.post(
    '/',
    route(async (req, owner) => {
      const data = v.parse(goal, req.body);
      const status = data.status ?? GoalStatus.ACTIVE;
      const error = scheduleError(
        status,
        data.startDate,
        data.targetDate?.toISOString(),
      );
      if (error) throw new HttpError(400, error);
      const [created] = await db
        .insert(goals)
        .values({
          ...data,
          status: goalLifecycle({ ...data, status }).status ?? status,
          owner,
        })
        .returning();
      return created;
    }),
  );
  router.patch(
    '/:id',
    route(async (req, owner) => {
      const changes = v.parse(v.partial(goal), req.body);
      if (!Object.keys(changes).length) throw new HttpError(400, 'No changes');
      return db.transaction(async (tx) => {
        await guardSession(tx, owner, req.params, changes);
        await syncBranch(
          tx,
          owner,
          req.params,
          changes.status,
          req.query.decision,
        );
        const where = owned(owner, req.params.id);
        const [current] = await tx
          .select()
          .from(goals)
          .where(where)
          .for('update');
        if (!current) throw new HttpError(404, 'Goal not found');
        const next = { ...current, ...changes };
        const error = scheduleError(
          next.status,
          next.startDate,
          next.targetDate?.toISOString(),
        );
        if (error) throw new HttpError(400, error);
        const status =
          goalLifecycle({ ...next, updatedAt: undefined }).status ??
          next.status;
        const [updated] = await tx
          .update(goals)
          .set({ ...changes, status, updatedAt: new Date() })
          .where(where)
          .returning();
        return updated;
      });
    }),
  );
  router.delete(
    '/:id',
    route(async (req, owner) => {
      try {
        return (
          await db.delete(goals).where(owned(owner, req.params.id)).returning()
        )[0];
      } catch (error) {
        if ((error as { cause?: { code?: string } }).cause?.code === '23503')
          throw new HttpError(
            409,
            'This goal has focus sessions. Archive it instead.',
          );
        throw error;
      }
    }),
  );
  const plan = '/:id/milestones';
  const item = plan + '/:mid';
  const scope = (owner: string, key: string, mid?: string) =>
    and(
      eq(milestones.owner, owner),
      eq(milestones.goalId, v.parse(id, key)),
      mid ? eq(milestones.id, v.parse(id, mid)) : undefined,
    );
  router.get(
    plan,
    route(async (req, owner) => {
      if (
        !(
          await db
            .select({ id: goals.id })
            .from(goals)
            .where(owned(owner, req.params.id))
        )[0]
      )
        return;
      const steps = await db
        .select()
        .from(milestones)
        .where(scope(owner, req.params.id))
        .orderBy(milestones.position, milestones.createdAt);
      const rows = await db
        .select()
        .from(tasks)
        .where(and(eq(tasks.owner, owner), eq(tasks.goalId, req.params.id)))
        .orderBy(tasks.createdAt);
      const work = await db
        .select()
        .from(units)
        .where(and(eq(units.owner, owner), eq(units.goalId, req.params.id)))
        .orderBy(units.createdAt);
      const byTask = new Map<string, typeof work>();
      for (const unit of work) {
        const list = byTask.get(unit.taskId) ?? [];
        list.push(unit);
        byTask.set(unit.taskId, list);
      }
      const grouped = new Map<
        string,
        (typeof tasks.$inferSelect & { workingUnits: typeof work })[]
      >();
      for (const row of rows) {
        const list = grouped.get(row.milestoneId) ?? [];
        list.push({ ...row, workingUnits: byTask.get(row.id) ?? [] });
        grouped.set(row.milestoneId, list);
      }
      return steps.map((step) => ({
        ...step,
        tasks: grouped.get(step.id) ?? [],
      }));
    }),
  );
  router.post(
    plan,
    route(async (req, owner) => {
      const data = v.parse(milestone, req.body);
      return db.transaction(async (tx) => {
        await syncBranch(
          tx,
          owner,
          req.params,
          data.status ?? 'TODO',
          req.query.decision,
          true,
        );
        return (
          await tx
            .insert(milestones)
            .values({
              ...data,
              owner,
              goalId: v.parse(id, req.params.id),
            })
            .returning()
        )[0];
      });
    }),
  );
  router.patch(
    item,
    route(async (req, owner) => {
      const changes = v.parse(v.partial(milestone), req.body);
      if (!Object.keys(changes).length) throw new HttpError(400, 'No changes');
      return db.transaction(async (tx) => {
        await guardSession(tx, owner, req.params, changes);
        await syncBranch(
          tx,
          owner,
          req.params,
          changes.status,
          req.query.decision,
        );
        return (
          await tx
            .update(milestones)
            .set({ ...changes, updatedAt: new Date() })
            .where(scope(owner, req.params.id, req.params.mid))
            .returning()
        )[0];
      });
    }),
  );
  router.delete(
    item,
    route(
      async (req, owner) =>
        (
          await db
            .delete(milestones)
            .where(scope(owner, req.params.id, req.params.mid))
            .returning()
        )[0],
    ),
  );
  const collection = item + '/tasks';
  const taskPath = collection + '/:tid';
  const taskScope = (owner: string, p: Record<string, string>) =>
    and(
      eq(tasks.owner, owner),
      eq(tasks.goalId, v.parse(id, p.id)),
      eq(tasks.milestoneId, v.parse(id, p.mid)),
      eq(tasks.id, v.parse(id, p.tid)),
    );
  router.post(
    collection,
    route(async (req, owner) => {
      const data = v.parse(task, req.body);
      return db.transaction(async (tx) => {
        await syncBranch(
          tx,
          owner,
          req.params,
          data.status ?? 'TODO',
          req.query.decision,
          true,
        );
        return (
          await tx
            .insert(tasks)
            .values({
              ...data,
              owner,
              goalId: v.parse(id, req.params.id),
              milestoneId: v.parse(id, req.params.mid),
            })
            .returning()
        )[0];
      });
    }),
  );
  router.patch(
    taskPath,
    route(async (req, owner) => {
      const patch = v.parse(v.partial(task), req.body);
      if (!Object.keys(patch).length) throw new HttpError(400, 'No changes');
      return db.transaction(async (tx) => {
        await guardSession(tx, owner, req.params, patch);
        await syncBranch(
          tx,
          owner,
          req.params,
          patch.status,
          req.query.decision,
        );
        return (
          await tx
            .update(tasks)
            .set({ ...patch, updatedAt: new Date() })
            .where(taskScope(owner, req.params))
            .returning()
        )[0];
      });
    }),
  );
  router.delete(
    taskPath,
    route(
      async (req, owner) =>
        (
          await db.delete(tasks).where(taskScope(owner, req.params)).returning()
        )[0],
    ),
  );
  const unit = v.strictObject({
    archivedAt: date,
    title,
    description: milestone.entries.description,
    status: milestone.entries.status,
    scheduledAt: date,
    estimatedSessions: v.optional(
      v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(99999)),
    ),
  });
  const path = taskPath + '/working-units';
  const parent = (owner: string, p: Record<string, string>) => ({
    owner,
    goalId: v.parse(id, p.id),
    milestoneId: v.parse(id, p.mid),
    taskId: v.parse(id, p.tid),
  });
  const whereUnit = (owner: string, p: Record<string, string>) => {
    const keys = parent(owner, p);
    return and(
      eq(units.owner, owner),
      eq(units.goalId, keys.goalId),
      eq(units.milestoneId, keys.milestoneId),
      eq(units.taskId, keys.taskId),
      eq(units.id, v.parse(id, p.uid)),
    );
  };
  router.post(
    path,
    route(async (req, owner) => {
      const data = v.parse(unit, req.body);
      return db.transaction(async (tx) => {
        await syncBranch(
          tx,
          owner,
          req.params,
          data.status ?? 'TODO',
          req.query.decision,
          true,
        );
        return (
          await tx
            .insert(units)
            .values({
              ...parent(owner, req.params),
              ...data,
              completedAt: data.status === 'COMPLETED' ? new Date() : null,
            })
            .returning()
        )[0];
      });
    }),
  );
  router.patch(
    path + '/:uid',
    route(async (req, owner) => {
      const patch = v.parse(v.partial(unit), req.body);
      if (!Object.keys(patch).length) throw new HttpError(400, 'No changes');
      const completedAt =
        patch.status === undefined
          ? undefined
          : patch.status === 'COMPLETED'
            ? sql`coalesce(${units.completedAt},now())`
            : null;
      return db.transaction(async (tx) => {
        await guardSession(tx, owner, req.params, patch);
        await syncBranch(
          tx,
          owner,
          req.params,
          patch.status,
          req.query.decision,
        );
        const [saved] = await tx
          .update(units)
          .set({ ...patch, completedAt, updatedAt: new Date() })
          .where(whereUnit(owner, req.params))
          .returning();
        if (saved && ['COMPLETED', 'CANCELLED'].includes(saved.status)) {
          await cancelFutureSlots(tx, owner, [saved.id]);
        }
        return saved;
      });
    }),
  );
  router.delete(
    path + '/:uid',
    route(
      async (req, owner) =>
        (
          await db.delete(units).where(whereUnit(owner, req.params)).returning()
        )[0],
    ),
  );
  return router;
}
