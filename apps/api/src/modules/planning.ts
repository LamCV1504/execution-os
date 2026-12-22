import { units } from '../db';
import { sql } from 'drizzle-orm';
import { tasks } from '../db';
import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import * as v from 'valibot';
import type { GoalStatus } from '@execution-os/contracts';
import { milestones, goals, type Database } from '../db';
import { HttpError, id, route, title } from '../http';

const date = v.optional(
  v.nullable(v.pipe(v.string(), v.isoTimestamp(), v.toDate())),
);
const milestone = v.strictObject({
  weight: v.optional(
    v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(10000)),
  ),
  title,
  description: v.optional(v.pipe(v.string(), v.maxLength(4000))),
  dueDate: date,
  status: v.optional(
    v.picklist(['TODO', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']),
  ),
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
  status: v.optional(
    v.pipe(
      v.picklist(['ACTIVE', 'COMPLETED', 'ARCHIVED']),
      v.transform((x) => x as GoalStatus),
    ),
  ),
});

export function planning(db: Database): Router {
  const router = Router();
  const owned = (owner: string, key: string) =>
    and(eq(goals.owner, owner), eq(goals.id, v.parse(id, key)));

  router.get(
    '/',
    route(async (_, owner) =>
      db
        .select()
        .from(goals)
        .where(eq(goals.owner, owner))
        .orderBy(desc(goals.createdAt)),
    ),
  );
  router.get(
    '/:id',
    route(async (req, owner) => {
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
      const [created] = await db
        .insert(goals)
        .values({ ...v.parse(goal, req.body), owner })
        .returning();
      return created;
    }),
  );
  router.patch(
    '/:id',
    route(async (req, owner) => {
      const changes = v.parse(v.partial(goal), req.body);
      if (!Object.keys(changes).length) throw new HttpError(400, 'No changes');
      const [updated] = await db
        .update(goals)
        .set({ ...changes, updatedAt: new Date() })
        .where(owned(owner, req.params.id))
        .returning();
      return updated;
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
    route(
      async (req, owner) =>
        (
          await db
            .insert(milestones)
            .values({
              ...v.parse(milestone, req.body),
              owner,
              goalId: v.parse(id, req.params.id),
            })
            .returning()
        )[0],
    ),
  );
  router.patch(
    item,
    route(async (req, owner) => {
      const changes = v.parse(v.partial(milestone), req.body);
      if (!Object.keys(changes).length) throw new HttpError(400, 'No changes');
      return (
        await db
          .update(milestones)
          .set({ ...changes, updatedAt: new Date() })
          .where(scope(owner, req.params.id, req.params.mid))
          .returning()
      )[0];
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
    route(
      async (req, owner) =>
        (
          await db
            .insert(tasks)
            .values({
              ...v.parse(task, req.body),
              owner,
              goalId: v.parse(id, req.params.id),
              milestoneId: v.parse(id, req.params.mid),
            })
            .returning()
        )[0],
    ),
  );
  router.patch(
    taskPath,
    route(async (req, owner) => {
      const patch = v.parse(v.partial(task), req.body);
      if (!Object.keys(patch).length) throw new HttpError(400, 'No changes');
      return (
        await db
          .update(tasks)
          .set({ ...patch, updatedAt: new Date() })
          .where(taskScope(owner, req.params))
          .returning()
      )[0];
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
    title,
    description: milestone.entries.description,
    status: milestone.entries.status,
    scheduledAt: date,
    dueDate: date,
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
      return (
        await db
          .insert(units)
          .values({
            ...parent(owner, req.params),
            ...data,
            completedAt: data.status === 'COMPLETED' ? new Date() : null,
          })
          .returning()
      )[0];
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
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${owner}))`);
        const [before] = await tx
          .select({ status: units.status })
          .from(units)
          .where(whereUnit(owner, req.params))
          .for('update');
        if (!before) throw new HttpError(404, 'Working unit not found');
        if (patch.status === 'COMPLETED' || patch.status === 'CANCELLED') {
          const busy = await tx.execute(
            sql`SELECT id FROM execution_os.focus_sessions WHERE owner=${owner} AND working_unit_id=${req.params.uid} AND status IN ('RUNNING','PAUSED')`,
          );
          if (busy.rows.length)
            throw new HttpError(
              409,
              'Finish or cancel the current session first',
            );
        }
        const [saved] = await tx
          .update(units)
          .set({ ...patch, completedAt, updatedAt: new Date() })
          .where(whereUnit(owner, req.params))
          .returning();
        if (
          saved &&
          ['COMPLETED', 'CANCELLED'].includes(before.status) &&
          ['TODO', 'IN_PROGRESS'].includes(saved.status)
        ) {
          const [goal] = await tx
            .select({ status: goals.status })
            .from(goals)
            .where(owned(owner, saved.goalId));
          if (goal?.status !== 'ACTIVE')
            throw new HttpError(409, 'Reopen the goal first');
          const progress = { status: 'IN_PROGRESS', updatedAt: new Date() };
          await tx
            .update(tasks)
            .set(progress)
            .where(
              and(
                eq(tasks.owner, owner),
                eq(tasks.id, saved.taskId),
                eq(tasks.status, 'COMPLETED'),
              ),
            );
          await tx
            .update(milestones)
            .set(progress)
            .where(
              and(
                eq(milestones.owner, owner),
                eq(milestones.id, saved.milestoneId),
                eq(milestones.status, 'COMPLETED'),
              ),
            );
        }
        if (saved && ['COMPLETED', 'CANCELLED'].includes(saved.status)) {
          await tx.execute(sql`UPDATE execution_os.schedule_slots SET cancelled=true
            WHERE owner=${owner} AND working_unit_id=${saved.id}
              AND NOT confirmed AND NOT EXISTS(SELECT 1 FROM execution_os.focus_sessions f WHERE f.schedule_id=schedule_slots.id AND f.status IN ('RUNNING','PAUSED','COMPLETED'))
              AND (day + coalesce(clock::time, time '23:59:59')) >= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')`);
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
