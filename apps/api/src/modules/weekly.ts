import { Router } from 'express';
import * as v from 'valibot';
import { and, eq, gte, lt, sql } from 'drizzle-orm';
import {
  emptyWeek,
  isMonday,
  weekEnd,
  weekReport,
  updateWeek,
  WeekConflict,
  type WeekPlan,
  type WeekSlot,
} from '@execution-os/contracts';
import { sessions, units, type Database } from '../db';
import { HttpError, id, route } from '../http';

const monday = v.pipe(v.string(), v.check(isMonday));
const revision = v.pipe(v.number(), v.integer(), v.minValue(0));
const command = v.variant('action', [
  v.strictObject({
    action: v.literal('capacity'),
    revision,
    minutes: v.pipe(v.array(v.number()), v.length(7)),
  }),
  v.strictObject({
    action: v.picklist(['allocate', 'continue']),
    revision,
    unitId: id,
    minutes: v.number(),
  }),
  v.strictObject({ action: v.literal('commit'), revision }),
  v.strictObject({
    action: v.literal('review'),
    revision,
    notes: v.pipe(v.string(), v.maxLength(4000)),
  }),
]);

async function load(db: Database, owner: string, start: string) {
  const end = weekEnd(start);
  const [row] = (
    await db.execute<{ plan: WeekPlan }>(
      sql`SELECT plan FROM execution_os.weekly_plans WHERE owner=${owner} AND week_start=${start}::date`,
    )
  ).rows;
  const plan = row?.plan ?? emptyWeek();
  const slots = (
    await db.execute<WeekSlot & Record<string, unknown>>(sql`
 SELECT id,working_unit_id AS "workingUnitId",day::text,clock,minutes
 FROM execution_os.schedule_slots WHERE owner=${owner} AND NOT cancelled AND NOT skipped
 AND day>=${start}::date AND day<${end}::date ORDER BY day,clock,id`)
  ).rows;
  const work = await db
    .select({
      id: units.id,
      status: units.status,
      title: units.title,
      completedAt: units.completedAt,
    })
    .from(units)
    .where(eq(units.owner, owner));
  const history = await db
    .select()
    .from(sessions)
    .where(
      and(
        eq(sessions.owner, owner),
        eq(sessions.status, 'COMPLETED'),
        gte(sessions.endedAt, new Date(start + 'T00:00:00+07:00')),
        lt(sessions.startedAt, new Date(end + 'T00:00:00+07:00')),
      ),
    );
  const source = {
    slots,
    units: work.map((u) => ({
      ...u,
      completedAt: u.completedAt?.toISOString(),
    })),
    history: history.map((s) => ({
      ...s,
      startedAt: s.startedAt.toISOString(),
      endedAt: s.endedAt?.toISOString() ?? null,
      resumedAt: null,
    })),
  };
  return { plan, source };
}
export function weekly(db: Database): Router {
  const router = Router();
  router.get(
    '/:start',
    route(async (req, owner) => {
      const start = v.parse(monday, req.params.start);
      return db.transaction(
        async (tx) => {
          const { plan, source } = await load(tx, owner, start);
          return { plan, report: weekReport(start, plan, source) };
        },
        { isolationLevel: 'repeatable read', accessMode: 'read only' },
      );
    }),
  );
  router.post(
    '/:start',
    route(async (req, owner) => {
      const start = v.parse(monday, req.params.start);
      const input = v.parse(command, req.body);
      return db.transaction(async (tx) => {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${owner}))`);
        const { plan, source } = await load(tx, owner, start);
        try {
          const next = updateWeek(
            start,
            plan,
            source,
            input,
            new Date().toISOString(),
          );
          await tx.execute(sql`INSERT INTO execution_os.weekly_plans(owner,week_start,plan)
 VALUES(${owner},${start}::date,${JSON.stringify(next)}::jsonb)
 ON CONFLICT(owner,week_start) DO UPDATE SET plan=excluded.plan`);
          return { revision: next.revision };
        } catch (e) {
          if (e instanceof WeekConflict) throw new HttpError(409, e.message);
          throw e;
        }
      });
    }),
  );
  return router;
}
