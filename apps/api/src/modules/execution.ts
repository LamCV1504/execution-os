import { canFocusGoal, canFocusWork } from '@execution-os/contracts';
import { Router } from 'express';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import * as v from 'valibot';
import { assertCycleAllowsFocus } from './cycles';
import {
  checklistItems,
  goals,
  sessions,
  units,
  milestones,
  tasks,
  type Database,
} from '../db';
import { HttpError, id, route, title } from '../http';

const start = v.strictObject({
  mode: v.optional(v.picklist(['pomodoro', 'countdown', 'stopwatch'])),
  goalId: id,
  workingUnitId: id,
  checklistItemId: v.optional(id),
  scheduleId: v.optional(id),
  task: title,
  plannedSeconds: v.pipe(
    v.number(),
    v.integer(),
    v.minValue(60),
    v.maxValue(14400),
  ),
});
const update = v.variant('action', [
  v.strictObject({
    action: v.literal('extend'),
    minutes: v.picklist([5, 10, 15]),
    revision: v.pipe(v.number(), v.integer(), v.minValue(0)),
  }),
  v.strictObject({
    action: v.literal('pause'),
    reason: title,
    pausedAt: v.optional(v.pipe(v.string(), v.isoTimestamp(), v.toDate())),
    revision: v.pipe(v.number(), v.integer(), v.minValue(0)),
  }),
  v.strictObject({
    action: v.picklist(['resume', 'complete', 'cancel']),
    revision: v.pipe(v.number(), v.integer(), v.minValue(0)),
  }),
]);

export function execution(db: Database): Router {
  const router = Router();
  // Serialize commands across devices, including when there is no active row yet.
  function command<T>(
    owner: string,
    run: (tx: Database, now: Date) => Promise<T>,
  ) {
    return db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${owner}))`);
      const now = new Date();
      const active = and(
        eq(sessions.owner, owner),
        inArray(sessions.status, ['RUNNING', 'PAUSED']),
      );
      // Settle expired timers even when the browser was closed during the countdown.
      const deadline = sql`${sessions.resumedAt} + (${sessions.plannedSeconds} * 1000 - ${sessions.elapsedMs}) * interval '1 millisecond'`;
      await tx
        .update(sessions)
        .set({
          status: 'COMPLETED',
          endedAt: deadline,
          resumedAt: null,
          elapsedMs: sql`${sessions.plannedSeconds} * 1000`,
          revision: sql`${sessions.revision} + 1`,
        })
        .where(
          and(
            active,
            sql`${sessions.mode} <> 'stopwatch'`,
            sql`${deadline} <= ${now}::timestamptz`,
          ),
        );
      return run(tx, now);
    });
  }

  router.get(
    '/',
    route(async (_, owner) =>
      command(owner, async (tx, now) => {
        const mine = eq(sessions.owner, owner);
        const [active] = await tx
          .select()
          .from(sessions)
          .where(and(mine, inArray(sessions.status, ['RUNNING', 'PAUSED'])));
        const history = await tx
          .select()
          .from(sessions)
          .where(and(mine, eq(sessions.status, 'COMPLETED')))
          .orderBy(desc(sessions.endedAt))
          .limit(50);
        const totals = await tx
          .select({
            unit: sessions.workingUnitId,
            count: sql<number>`count(*)`.mapWith(Number),
            elapsedMs: sql<number>`sum(${sessions.elapsedMs})`.mapWith(Number),
          })
          .from(sessions)
          .where(
            and(
              mine,
              eq(sessions.status, 'COMPLETED'),
              sql`${sessions.workingUnitId} is not null`,
            ),
          )
          .groupBy(sessions.workingUnitId);
        const unitTotals = Object.fromEntries(
          totals.map(({ unit, ...total }) => [unit, total]),
        );
        const fullCount = await countFull(tx, owner);
        return { fullCount, active: active ?? null, history, now, unitTotals };
      }),
    ),
  );

  async function countFull(tx: Database, owner: string) {
    const [result] = await tx
      .select({ count: sql<number>`count(*)`.mapWith(Number) })
      .from(sessions)
      .where(
        and(
          eq(sessions.owner, owner),
          eq(sessions.status, 'COMPLETED'),
          eq(sessions.mode, 'pomodoro'),
          sql`${sessions.elapsedMs} >= ${sessions.plannedSeconds} * 1000`,
        ),
      );
    return result.count;
  }
  router.post(
    '/:id/rest',
    route(async (req, owner) => {
      const key = v.parse(id, req.params.id);
      const { stop } = v.parse(v.strictObject({ stop: v.boolean() }), req.body);
      return command(owner, async (tx, now) => {
        const [last] = await tx
          .select()
          .from(sessions)
          .where(
            and(
              eq(sessions.owner, owner),
              inArray(sessions.status, ['COMPLETED', 'RUNNING', 'PAUSED']),
            ),
          )
          .orderBy(desc(sessions.startedAt))
          .limit(1);
        if (
          !last ||
          last.id !== key ||
          last.status !== 'COMPLETED' ||
          last.mode !== 'pomodoro' ||
          last.elapsedMs < last.plannedSeconds * 1000 ||
          !!last.rest !== stop ||
          (last.rest && Date.parse(last.rest.endedAt) <= now.getTime())
        )
          throw new HttpError(409, 'Break unavailable');
        const rest = last.rest
          ? { ...last.rest, endedAt: now.toISOString() }
          : {
              startedAt: now.toISOString(),
              endedAt: new Date(
                now.getTime() +
                  ((await countFull(tx, owner)) % 4 === 0 ? 15 : 5) * 60000,
              ).toISOString(),
            };
        await tx.update(sessions).set({ rest }).where(eq(sessions.id, key));
        return rest;
      });
    }),
  );

  router.post(
    '/',
    route(async (req, owner) => {
      const input = v.parse(start, req.body);
      return command(owner, async (tx, now) => {
        const [latest] = await tx
          .select({ rest: sessions.rest })
          .from(sessions)
          .where(
            and(eq(sessions.owner, owner), eq(sessions.status, 'COMPLETED')),
          )
          .orderBy(desc(sessions.endedAt))
          .limit(1);
        if (latest?.rest && Date.parse(latest.rest.endedAt) > now.getTime())
          throw new HttpError(409, 'Finish the break first');
        const [goal] = await tx
          .select()
          .from(goals)
          .where(and(eq(goals.owner, owner), eq(goals.id, input.goalId)))
          .for('share');
        if (!goal) throw new HttpError(404, 'Goal not found');
        if (!canFocusGoal(goal))
          throw new HttpError(409, 'Choose an active goal');
        await assertCycleAllowsFocus(tx, owner, input.workingUnitId);
        const [unit] = await tx
          .select()
          .from(units)
          .where(
            and(
              eq(units.owner, owner),
              eq(units.goalId, input.goalId),
              eq(units.id, input.workingUnitId),
            ),
          )
          .for('share');
        if (!unit) throw new HttpError(404, 'Working unit not found');
        if (!canFocusWork(unit))
          throw new HttpError(409, 'Reopen this unit before starting focus');
        let checklistTitle: string | null = null;
        if (input.checklistItemId) {
          const [item] = await tx
            .select()
            .from(checklistItems)
            .where(
              and(
                eq(checklistItems.owner, owner),
                eq(checklistItems.workingUnitId, unit.id),
                eq(checklistItems.id, input.checklistItemId),
              ),
            )
            .for('share');
          if (!item) throw new HttpError(404, 'Checklist item not found');
          checklistTitle = item.title;
        }
        if (input.scheduleId) {
          const slot =
            await tx.execute(sql`SELECT id FROM execution_os.schedule_slots
            WHERE owner=${owner} AND working_unit_id=${unit.id} AND id=${input.scheduleId}
            AND NOT cancelled AND NOT confirmed FOR UPDATE`);
          if (!slot.rows.length)
            throw new HttpError(409, 'Schedule unavailable for this unit');
        }
        const [parent] = await tx
          .select({
            task: tasks.status,
            subGoal: milestones.status,
            taskArchived: tasks.archivedAt,
            subArchived: milestones.archivedAt,
          })
          .from(tasks)
          .innerJoin(milestones, eq(milestones.id, tasks.milestoneId))
          .where(and(eq(tasks.owner, owner), eq(tasks.id, unit.taskId)))
          .for('update');
        if (
          !parent ||
          parent.taskArchived ||
          parent.subArchived ||
          ![parent.task, parent.subGoal].every(
            (status) => status === 'TODO' || status === 'IN_PROGRESS',
          )
        )
          throw new HttpError(409, 'Reopen the parent before starting focus');
        const progress = { status: 'IN_PROGRESS', updatedAt: now };
        if (parent.subGoal === 'TODO')
          await tx
            .update(milestones)
            .set(progress)
            .where(eq(milestones.id, unit.milestoneId));
        if (parent.task === 'TODO')
          await tx.update(tasks).set(progress).where(eq(tasks.id, unit.taskId));
        if (unit.status === 'TODO')
          await tx.update(units).set(progress).where(eq(units.id, unit.id));
        const [created] = await tx
          .insert(sessions)
          .values({
            ...input,
            task: unit.title,
            checklistTitle,
            owner,
            status: 'RUNNING',
            startedAt: now,
            resumedAt: now,
          })
          .returning();
        return created;
      });
    }),
  );

  router.patch(
    '/:id',
    route(async (req, owner) => {
      const changes = v.parse(update, req.body);
      const { action, revision } = changes;
      const key = v.parse(id, req.params.id);
      return command(owner, async (tx, now) => {
        const mine = and(eq(sessions.owner, owner), eq(sessions.id, key));
        const [row] = await tx.select().from(sessions).where(mine);
        if (!row) throw new HttpError(404, 'Session not found');
        const running = row.status === 'RUNNING';
        if (
          row.revision !== revision ||
          (!running && row.status !== 'PAUSED') ||
          (action === 'resume' && running) ||
          (action === 'pause' && !running)
        ) {
          throw new HttpError(409, 'Session changed. Refresh and try again.');
        }
        if (action === 'extend') {
          const plannedSeconds = row.plannedSeconds + changes.minutes * 60;
          if (!running || row.mode === 'stopwatch' || plannedSeconds > 14400)
            throw new HttpError(409, 'Cannot extend this session');
          const [extended] = await tx
            .update(sessions)
            .set({ plannedSeconds, revision: revision + 1 })
            .where(mine)
            .returning();
          return extended;
        }
        // Exclude time spent choosing the mandatory reason, within this run only.
        const stoppedAt =
          action === 'pause' && changes.pausedAt && row.resumedAt
            ? new Date(
                Math.max(
                  row.resumedAt.getTime(),
                  Math.min(now.getTime(), changes.pausedAt.getTime()),
                ),
              )
            : now;
        const pauses = [...row.pauses];
        if (action === 'pause') {
          pauses.push({
            startedAt: stoppedAt.toISOString(),
            endedAt: null,
            reason: changes.reason,
          });
        } else if (!running) {
          const last = pauses.at(-1);
          if (last && !last.endedAt) last.endedAt = now.toISOString();
        }
        const elapsed = row.resumedAt
          ? Math.max(0, stoppedAt.getTime() - row.resumedAt.getTime())
          : 0;
        const statuses = {
          pause: 'PAUSED',
          resume: 'RUNNING',
          complete: 'COMPLETED',
          cancel: 'CANCELLED',
        } as const;
        const [updated] = await tx
          .update(sessions)
          .set({
            status: statuses[action],
            pauses,
            elapsedMs: row.elapsedMs + elapsed,
            revision: revision + 1,
            resumedAt: action === 'resume' ? now : null,
            endedAt: action === 'complete' || action === 'cancel' ? now : null,
          })
          .where(mine)
          .returning();
        return updated;
      });
    }),
  );
  return router;
}
