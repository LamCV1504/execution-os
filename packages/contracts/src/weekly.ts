import type { FocusSession } from './focus.js';

export function scheduleResult(
  slot: WeekSlot & {
    originalDay?: string;
    originalClock?: string | null;
    confirmed?: boolean;
    skipped?: boolean;
    moves?: { minutes: number }[];
    active?: boolean;
  },
  history: FocusSession[],
  today: string,
  tolerance = 30,
) {
  const valid = history.filter(
    (s) =>
      s.scheduleId === slot.id &&
      s.workingUnitId === slot.workingUnitId &&
      s.status === 'COMPLETED',
  );
  const first = Math.min(...valid.map((s) => Date.parse(s.startedAt)));
  const day = slot.originalDay ?? slot.day;
  const clock =
    slot.originalClock === undefined ? slot.clock : slot.originalClock;
  const start = Date.parse(day + 'T' + (clock ?? '00:00') + ':00+07:00');
  const punctual = clock
    ? Math.abs(first - start) <= tolerance * 60000
    : first >= start && first < start + 86400000;
  const done = !!slot.confirmed && valid.length > 0;
  const state = slot.skipped
    ? 'Skipped'
    : done
      ? 'Completed'
      : slot.active || valid.length
        ? 'In progress'
        : slot.day < today
          ? 'Missed'
          : 'Scheduled';
  const remaining = Math.max(
    0,
    Math.ceil(
      ((slot.moves?.[0]?.minutes ?? slot.minutes) * 60000 -
        valid.reduce((sum, s) => sum + s.elapsedMs, 0)) /
        60000,
    ),
  );
  return { state, done, punctual, count: valid.length, remaining };
}
export interface WeekSlot {
  id: string;
  workingUnitId: string;
  day: string;
  clock: string | null;
  minutes: number;
}
export function repeatDays(
  start: string,
  pattern: string,
  count: number,
  custom: string,
) {
  const shift = (n: number) =>
    new Date(Date.parse(start) + n * 86400000).toISOString().slice(0, 10);
  if (pattern === 'Once') return [start];
  if (pattern === 'Spaced repetition') {
    const days = custom.split(',').map(Number);
    if (
      days[0] !== 1 ||
      days.length > 100 ||
      days.some(
        (n, i) =>
          !Number.isInteger(n) || n > 3650 || (i > 0 && n <= days[i - 1]),
      )
    )
      return [];
    return days.map((n) => shift(n - 1));
  }
  if (!Number.isInteger(count) || count < 2 || count > 100) return [];
  const result: string[] = [];
  for (let i = 0; result.length < count; i++) {
    let day = shift(pattern === 'Weekly' ? 7 * i : i);
    if (pattern === 'Weekdays' && [0, 6].includes(new Date(day).getUTCDay()))
      continue;
    if (pattern === 'Monthly') {
      const end = new Date(start);
      end.setUTCMonth(end.getUTCMonth() + i + 1, 0);
      end.setUTCDate(Math.min(end.getUTCDate(), new Date(start).getUTCDate()));
      day = end.toISOString().slice(0, 10);
    }
    result.push(day);
  }
  return result;
}
type Timed = Pick<WeekSlot, 'day' | 'clock' | 'minutes'>;
export function overlaps(a: Timed, b: Timed) {
  if (!a.clock || !b.clock) return false;
  const begin = (s: Timed) =>
    Date.parse(s.day + 'T' + s.clock + ':00Z') / 60000;
  return begin(a) < begin(b) + b.minutes && begin(b) < begin(a) + a.minutes;
}
export interface WeekUnit {
  id: string;
  title: string;
  status: string;
  completedAt?: string | null;
}
export interface WeekInput {
  slots: WeekSlot[];
  units: WeekUnit[];
  history: FocusSession[];
}
export interface WeekSnapshot {
  at: string;
  capacity: number[];
  slots: WeekSlot[];
  allocations: Record<string, number>;
  titles: Record<string, string>;
}
export interface WeekPlan {
  revision: number;
  capacity: number[];
  allocations: Record<string, number>;
  commitment?: WeekSnapshot;
  review?: { at: string; notes: string; report: WeekReport };
}
export type WeekCommand = { revision: number } & (
  | { action: 'capacity'; minutes: number[] }
  | { action: 'allocate' | 'continue'; unitId: string; minutes: number }
  | { action: 'commit' }
  | { action: 'review'; notes: string }
);
export const emptyWeek = (): WeekPlan => ({
  revision: 0,
  capacity: [120, 120, 120, 120, 120, 120, 120],
  allocations: {},
});
export function isMonday(day: string) {
  const date = new Date(day);
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    date.getUTCDay() === 1 &&
    date.toISOString().slice(0, 10) === day
  );
}
export const weekEnd = (start: string) =>
  new Date(Date.parse(start) + 7 * 86400000).toISOString().slice(0, 10);

function snapshot(plan: WeekPlan, source: WeekInput, at: string): WeekSnapshot {
  const titles = Object.fromEntries(source.units.map((u) => [u.id, u.title]));
  const slots = source.slots.filter((s) =>
    Object.hasOwn(titles, s.workingUnitId),
  );
  const allocations: Record<string, number> = {};
  for (const s of slots)
    allocations[s.workingUnitId] =
      (allocations[s.workingUnitId] ?? 0) + s.minutes;
  // A manual allocation is a total budget, not extra time on top of slots.
  for (const [id, n] of Object.entries(plan.allocations))
    if (Object.hasOwn(titles, id)) allocations[id] = n;
  return {
    at,
    slots,
    capacity: plan.capacity,
    allocations,
    titles: Object.fromEntries(
      Object.keys(allocations).map((id) => [id, titles[id]]),
    ),
  };
}

export function focusDuring(s: FocusSession, from: number, to: number) {
  if (s.status !== 'COMPLETED' || !s.endedAt) return 0;
  let cursor = Date.parse(s.startedAt);
  let total = 0;
  for (const p of [
    ...(s.pauses ?? []),
    { startedAt: s.endedAt, endedAt: null },
  ]) {
    total += Math.max(
      0,
      Math.min(to, Date.parse(p.startedAt)) - Math.max(from, cursor),
    );
    cursor = Date.parse(p.endedAt ?? s.endedAt);
  }
  return Math.min(total, s.elapsedMs);
}

export function weekReport(start: string, plan: WeekPlan, source: WeekInput) {
  const from = Date.parse(start + 'T00:00:00+07:00'),
    to = from + 7 * 86400000;
  const current = snapshot(plan, source, '');
  const base = plan.commitment;
  const actual = new Map<string, number>();
  for (const s of source.history) {
    const id = s.workingUnitId;
    const ms = focusDuring(s, from, to);
    if (id && ms > 0) actual.set(id, (actual.get(id) ?? 0) + ms);
  }
  const ids = new Set([
    ...Object.keys(base?.allocations ?? {}),
    ...Object.keys(current.allocations),
    ...actual.keys(),
  ]);
  const rows = [...ids].map((id) => {
    const u = source.units.find((u) => u.id === id);
    const done = u?.completedAt ? Date.parse(u.completedAt) : NaN;
    return {
      id,
      title:
        u?.title ??
        base?.titles[id] ??
        source.history.find((s) => s.workingUnitId === id)?.task ??
        'Unavailable',
      committed: base?.allocations[id] ?? 0,
      planned: current.allocations[id] ?? 0,
      scheduled: current.slots
        .filter((s) => s.workingUnitId === id)
        .reduce((n, s) => n + s.minutes, 0),
      actualMs: actual.get(id) ?? 0,
      completed: done >= from && done < to,
    };
  });
  return { rows, slots: current.slots, capacity: current.capacity };
}
export type WeekReport = ReturnType<typeof weekReport>;

export class WeekConflict extends Error {}
export function updateWeek(
  start: string,
  plan: WeekPlan,
  source: WeekInput,
  command: WeekCommand,
  at: string,
): WeekPlan {
  if (command.revision !== plan.revision)
    throw new WeekConflict('Week changed. Reload the latest plan.');
  const next = { ...plan, revision: plan.revision + 1 };
  switch (command.action) {
    case 'capacity':
      if (
        command.minutes.length !== 7 ||
        command.minutes.some((n) => !Number.isInteger(n) || n < 0 || n > 1440)
      )
        throw new WeekConflict('Invalid daily capacity.');
      return { ...next, capacity: command.minutes };
    case 'continue':
    case 'allocate': {
      if (
        command.action === 'continue' &&
        (plan.review ||
          !command.minutes ||
          Object.hasOwn(plan.allocations, command.unitId) ||
          source.slots.some((s) => s.workingUnitId === command.unitId))
      ) {
        throw new WeekConflict('Target week reviewed or already allocated.');
      }
      const allocations = { ...plan.allocations };
      if (
        !Number.isInteger(command.minutes) ||
        command.minutes < 0 ||
        command.minutes > 10080
      )
        throw new WeekConflict('Invalid allocation.');
      if (!command.minutes) delete allocations[command.unitId];
      else {
        if (
          !source.units.some(
            (u) =>
              u.id === command.unitId &&
              ['TODO', 'IN_PROGRESS'].includes(u.status),
          )
        )
          throw new WeekConflict('Choose an open working unit.');
        allocations[command.unitId] = command.minutes;
      }
      return { ...next, allocations };
    }
    case 'commit': {
      if (plan.commitment) throw new WeekConflict('Already committed.');
      const commitment = snapshot(plan, source, at);
      if (!Object.keys(commitment.allocations).length)
        throw new WeekConflict('Add a unit or slot first.');
      return { ...next, commitment };
    }
    case 'review':
      if (!plan.commitment || plan.review)
        throw new WeekConflict('Commit first. Only one final review per week.');
      return {
        ...next,
        review: {
          at,
          notes: command.notes.trim(),
          report: weekReport(start, plan, source),
        },
      };
  }
}
