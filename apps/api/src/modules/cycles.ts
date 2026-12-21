import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { and, eq, inArray, sql, gte } from 'drizzle-orm';
import { date, jsonb, pgSchema, text, uuid } from 'drizzle-orm/pg-core';
import * as v from 'valibot';
import {
  changeCycle,
  hydrateCycles,
  cycleAllowsFocus,
  cycleToday,
  CycleConflict,
  type PlanningCycle,
  type CycleItem,
} from '@execution-os/contracts';
import { sessions, units, milestones, goals, type Database } from '../db';
import { HttpError, route, id, title } from '../http';

const table = pgSchema('execution_os').table('cycles', {
  id: uuid().primaryKey(),
  owner: uuid().notNull(),
  title: text().notNull(),
  startDate: date('start_date').notNull(),
  endDate: date('end_date').notNull(),
  status: text().$type<PlanningCycle['status']>().notNull(),
  items: jsonb().$type<CycleItem[]>().notNull(),
  budget: jsonb().$type<NonNullable<PlanningCycle['budget']>>(),
  review: text(),
  nextId: uuid('next_id'),
});
const day = v.pipe(
  v.string(),
  v.isoDate(),
  v.check(
    (s) =>
      Number.isFinite(Date.parse(s)) &&
      new Date(s).toISOString().slice(0, 10) === s,
  ),
);
const command = v.variant('action', [
  v.strictObject({
    action: v.literal('budget'),
    id,
    minutes: v.number(),
    buffer: v.number(),
    checkpoints: v.array(v.number()),
  }),
  v.strictObject({
    action: v.literal('allocate'),
    id,
    subGoalId: id,
    minutes: v.number(),
  }),
  v.strictObject({
    action: v.literal('checkpoint'),
    id,
    percent: v.number(),
    note: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(2000)),
  }),
  v.strictObject({
    action: v.literal('create'),
    title,
    startDate: day,
    endDate: day,
  }),
  v.strictObject({
    action: v.literal('edit'),
    id,
    title,
    startDate: day,
    endDate: day,
  }),
  v.strictObject({ action: v.literal('activate'), id }),
  v.strictObject({ action: v.literal('assign'), id, unitId: id }),
  v.strictObject({
    action: v.literal('close'),
    id,
    review: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(2000)),
    reasons: v.record(id, title),
    nextId: v.optional(id),
  }),
]);
async function read(db: Database, owner: string) {
  const rows = await db
    .select()
    .from(table)
    .where(eq(table.owner, owner))
    .orderBy(table.startDate);
  const available = await db
    .select({
      unitId: units.id,
      subGoalId: units.milestoneId,
      completedAt: units.completedAt,
      title: units.title,
      status: units.status,
      estimatedSessions: units.estimatedSessions,
    })
    .from(units)
    .where(eq(units.owner, owner));
  const targets = await db
    .select({
      id: milestones.id,
      title: milestones.title,
      goal: goals.title,
      status: milestones.status,
    })
    .from(milestones)
    .innerJoin(
      goals,
      and(eq(goals.id, milestones.goalId), eq(goals.owner, owner)),
    )
    .where(eq(milestones.owner, owner));
  const active = rows.find(
    (c) => c.status === 'ACTIVE' || c.status === 'PENDING_REVIEW',
  );
  const history = active
    ? await db
        .select()
        .from(sessions)
        .where(
          and(
            eq(sessions.owner, owner),
            eq(sessions.status, 'COMPLETED'),
            gte(
              sessions.endedAt,
              new Date(active.startDate + 'T00:00:00+07:00'),
            ),
          ),
        )
    : [];
  return hydrateCycles(
    rows.map(({ review, nextId, owner: _, ...c }) => ({
      ...c,
      budget: c.budget ?? undefined,
      review: review ?? undefined,
      nextId: nextId ?? undefined,
    })),
    available.map((u) => ({ ...u, completedAt: u.completedAt?.toISOString() })),
    cycleToday(),
    targets,
    history.map((s) => ({
      ...s,
      startedAt: s.startedAt.toISOString(),
      endedAt: s.endedAt?.toISOString() ?? null,
      resumedAt: null,
    })),
  );
}
export async function assertCycleAllowsFocus(
  db: Database,
  owner: string,
  unitId: string,
) {
  const rows = await db
    .select({
      budget: table.budget,
      status: table.status,
      items: table.items,
      endDate: table.endDate,
    })
    .from(table)
    .where(
      and(
        eq(table.owner, owner),
        inArray(table.status, ['ACTIVE', 'PENDING_REVIEW', 'DRAFT']),
      ),
    );
  const [unit] = await db
    .select({ subGoalId: units.milestoneId })
    .from(units)
    .where(and(eq(units.owner, owner), eq(units.id, unitId)));
  if (
    rows.some((c) =>
      c.status !== 'ACTIVE' || c.endDate < cycleToday()
        ? c.budget?.targets.some((t) => t.id === unit?.subGoalId)
        : false,
    )
  )
    throw new HttpError(409, 'Activate this cycle before starting focus.');
  const today = cycleToday();
  if (
    !cycleAllowsFocus(
      rows.map((c) => ({
        ...c,
        status:
          c.status === 'ACTIVE' && c.endDate < today
            ? 'PENDING_REVIEW'
            : c.status,
      })),
      unitId,
    )
  )
    throw new HttpError(409, 'Activate this cycle before starting focus.');
}
export function cycles(db: Database): Router {
  const router = Router();
  router.get(
    '/',
    route((_, owner) => read(db, owner)),
  );
  router.post(
    '/',
    route(async (req, owner) => {
      const input = v.parse(command, req.body);
      return db.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${owner}))`);
        const state = await read(tx, owner);
        const [active] = await tx
          .select({ id: sessions.id })
          .from(sessions)
          .where(
            and(
              eq(sessions.owner, owner),
              inArray(sessions.status, ['RUNNING', 'PAUSED']),
            ),
          )
          .limit(1);
        try {
          const updates = changeCycle(state, input, !!active, randomUUID());
          for (const row of updates) {
            if (state.cycles.some((c) => c.id === row.id))
              await tx
                .update(table)
                .set(row)
                .where(and(eq(table.id, row.id), eq(table.owner, owner)));
            else await tx.insert(table).values({ ...row, owner });
          }
          return { ok: true };
        } catch (e) {
          if (e instanceof CycleConflict) throw new HttpError(409, e.message);
          throw e;
        }
      });
    }),
  );
  return router;
}
