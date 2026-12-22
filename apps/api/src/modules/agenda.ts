import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { and, eq, sql, desc, inArray } from 'drizzle-orm';
import * as v from 'valibot';
import { milestones, sessions, type Database } from '../db';
import { id, route } from '../http';

const slot = v.object({
  workingUnitId: id,
  day: v.pipe(
    v.string(),
    v.isoDate(),
    v.check(
      (value) =>
        Number.isFinite(Date.parse(value)) &&
        new Date(value).toISOString().slice(0, 10) === value,
    ),
  ),
  clock: v.nullable(v.pipe(v.string(), v.regex(/^([01]\d|2[0-3]):[0-5]\d$/))),
  minutes: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(1440)),
});

export function agenda(db: Database): Router {
  const router = Router();
  router.get(
    '/',
    route(async (_, owner) => {
      const units = await db.execute(sql`
      SELECT u.id,u.goal_id AS "goalId",u.title,u.status,u.scheduled_at AS "scheduledAt",u.due_date AS "dueDate",
        u.completed_at AS "completedAt",t.title AS "taskTitle",
        (t.status IN ('TODO','IN_PROGRESS') AND m.status IN ('TODO','IN_PROGRESS')) AS eligible
      FROM execution_os.working_units u
      JOIN execution_os.tasks t ON t.id=u.task_id AND t.owner=u.owner
      JOIN execution_os.milestones m ON m.id=u.milestone_id AND m.owner=u.owner
      WHERE u.owner=${owner} ORDER BY u.created_at`);
      const slots =
        await db.execute(sql`SELECT id,working_unit_id AS "workingUnitId",
      day::text,clock,minutes,series_id AS "seriesId",original_day::text AS "originalDay",original_clock AS "originalClock",moves,confirmed,skipped,
      EXISTS(SELECT 1 FROM execution_os.focus_sessions f WHERE f.schedule_id=schedule_slots.id AND f.owner=schedule_slots.owner AND f.status IN ('RUNNING','PAUSED')) AS active FROM execution_os.schedule_slots
      WHERE owner=${owner} AND NOT cancelled ORDER BY day,clock`);
      const history = await db
        .select()
        .from(sessions)
        .where(
          and(
            eq(sessions.owner, owner),
            inArray(sessions.status, ['COMPLETED', 'CANCELLED', 'INVALIDATED']),
          ),
        )
        .orderBy(desc(sessions.endedAt));
      const steps = await db
        .select({
          goalId: milestones.goalId,
          status: milestones.status,
          weight: milestones.weight,
        })
        .from(milestones)
        .where(eq(milestones.owner, owner));
      const targets =
        await db.execute(sql`SELECT config, effective::text FROM execution_os.daily_targets
        WHERE owner=${owner} ORDER BY effective DESC`);
      return {
        steps,
        units: units.rows,
        slots: slots.rows,
        history,
        targets: targets.rows,
      };
    }),
  );
  router.put(
    '/targets',
    route(async (req, owner) => {
      const count = v.pipe(
        v.number(),
        v.integer(),
        v.minValue(0),
        v.maxValue(1440),
      );
      const config = v.parse(
        v.strictObject({
          area: v.pipe(v.string(), v.maxLength(256)),
          weekday: v.pipe(count, v.maxValue(6)),
          rest: v.boolean(),
          values: v.tuple([count, count, count]),
          primary: v.picklist([0, 1, 2]),
        }),
        req.body,
      );
      v.parse(
        v.literal(true),
        config.rest ||
          !config.values.some(Boolean) ||
          !!config.values[config.primary],
      );
      return (
        await db.execute(sql`INSERT INTO execution_os.daily_targets(owner,area,weekday,effective,config)
      VALUES (${owner},${config.area},${config.weekday},(now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,${JSON.stringify(config)}::jsonb)
      ON CONFLICT(owner,area,weekday,effective) DO UPDATE SET config=excluded.config RETURNING config`)
      ).rows[0];
    }),
  );
  router.patch(
    '/history/:id',
    route(async (req, owner) => {
      const edit = v.parse(
        v.union([
          v.strictObject({
            note: v.pipe(v.string(), v.trim(), v.maxLength(2000)),
          }),
          v.strictObject({ invalidate: v.literal(true) }),
        ]),
        req.body,
      );
      const invalidate = 'invalidate' in edit;
      const [updated] = await db
        .update(sessions)
        .set(invalidate ? { status: 'INVALIDATED' } : { note: edit.note })
        .where(
          and(
            eq(sessions.owner, owner),
            eq(sessions.id, v.parse(id, req.params.id)),
            invalidate
              ? eq(sessions.status, 'COMPLETED')
              : inArray(sessions.status, [
                  'COMPLETED',
                  'CANCELLED',
                  'INVALIDATED',
                ]),
          ),
        )
        .returning({ id: sessions.id });
      return updated;
    }),
  );
  router.patch(
    '/slots/:id/skip',
    route(async (req, owner) => {
      const { skipped } = v.parse(
        v.strictObject({ skipped: v.boolean() }),
        req.body,
      );
      return db.transaction(async (tx) => {
        const slotId = v.parse(id, req.params.id);
        await tx.execute(
          sql`SELECT id FROM execution_os.schedule_slots WHERE owner=${owner} AND id=${slotId} FOR UPDATE`,
        );
        return (
          await tx.execute(sql`UPDATE execution_os.schedule_slots s SET skipped=${skipped}
       WHERE s.owner=${owner} AND s.id=${slotId} AND NOT s.cancelled AND NOT s.confirmed
       AND NOT EXISTS(SELECT 1 FROM execution_os.focus_sessions f WHERE f.schedule_id=s.id AND f.status IN ('RUNNING','PAUSED','COMPLETED')) RETURNING id`)
        ).rows[0];
      });
    }),
  );
  router.patch(
    '/slots/:id/confirmation',
    route(async (req, owner) => {
      const { confirmed } = v.parse(
        v.object({ confirmed: v.boolean() }),
        req.body,
      );
      return (
        await db.execute(sql`UPDATE execution_os.schedule_slots s SET confirmed=${confirmed}
      WHERE s.owner=${owner} AND s.id=${v.parse(id, req.params.id)} AND NOT s.cancelled AND NOT s.skipped
      AND (NOT ${confirmed} OR EXISTS(SELECT 1 FROM execution_os.focus_sessions f WHERE f.owner=s.owner AND f.schedule_id=s.id AND f.status='COMPLETED'))
      AND NOT EXISTS(SELECT 1 FROM execution_os.focus_sessions f WHERE f.owner=s.owner AND f.schedule_id=s.id AND f.status IN ('RUNNING','PAUSED'))
      RETURNING s.id`)
      ).rows[0];
    }),
  );
  router.post(
    '/',
    route(async (req, owner) => {
      const s = v.parse(slot, req.body);
      const dates = v.parse(
        v.pipe(
          v.array(slot.entries.day),
          v.minLength(1),
          v.maxLength(100),
          v.check(
            (ds) => ds[0] === s.day && ds.every((d, i) => !i || d > ds[i - 1]),
          ),
        ),
        req.body.dates ?? [s.day],
      );
      return (
        await db.execute(sql`INSERT INTO execution_os.schedule_slots
      (owner,working_unit_id,day,clock,minutes,original_day,original_clock,series_id)
      SELECT owner,id,d::date,${s.clock},${s.minutes},d::date,${s.clock},${dates.length > 1 ? randomUUID() : null}::uuid
      FROM execution_os.working_units CROSS JOIN jsonb_array_elements_text(${JSON.stringify(dates)}::jsonb) AS dates(d)
      WHERE owner=${owner} AND id=${s.workingUnitId}
      AND status IN ('TODO','IN_PROGRESS') RETURNING id`)
      ).rows[0];
    }),
  );
  router.patch(
    '/:id',
    route(async (req, owner) => {
      const s = v.parse(slot, req.body);
      return (
        await db.execute(sql`UPDATE execution_os.schedule_slots SET
      moves=moves||jsonb_build_array(jsonb_build_object('day',day,'clock',clock,'minutes',minutes,'at',now(),'reason',${v.parse(v.optional(v.pipe(v.string(), v.maxLength(250)), ''), req.body.reason)}::text)),
      day=${s.day}::date,
      clock=${s.clock},minutes=${s.minutes} WHERE owner=${owner} AND id=${v.parse(id, req.params.id)}
      AND working_unit_id=${s.workingUnitId} AND NOT cancelled AND NOT confirmed AND NOT skipped RETURNING id`)
      ).rows[0];
    }),
  );
  router.delete(
    '/series/:id',
    route(
      async (req, owner) =>
        (
          await db.execute(sql`UPDATE execution_os.schedule_slots s SET cancelled=true
    FROM execution_os.schedule_slots anchor WHERE anchor.owner=${owner} AND anchor.id=${v.parse(id, req.params.id)}
    AND NOT anchor.cancelled AND s.owner=anchor.owner AND s.series_id=anchor.series_id
    AND s.original_day>anchor.original_day AND s.day >= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
    AND NOT s.cancelled AND NOT s.confirmed AND NOT EXISTS(SELECT 1 FROM execution_os.focus_sessions f WHERE f.schedule_id=s.id AND f.status IN ('RUNNING','PAUSED','COMPLETED')) RETURNING s.id`)
        ).rows,
    ),
  );
  router.delete(
    '/:id',
    route(
      async (req, owner) =>
        (
          await db.execute(sql`UPDATE execution_os.schedule_slots SET cancelled=true
      WHERE owner=${owner} AND id=${v.parse(id, req.params.id)} AND NOT confirmed
      AND NOT EXISTS(SELECT 1 FROM execution_os.focus_sessions f WHERE f.schedule_id=schedule_slots.id AND f.status IN ('RUNNING','PAUSED','COMPLETED')) RETURNING id`)
        ).rows[0],
    ),
  );
  return router;
}
