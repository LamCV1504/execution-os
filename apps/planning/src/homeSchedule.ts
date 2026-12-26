import { scheduleResult } from '@execution-os/contracts';
import { dayOf, type Agenda, type Slot, type Entry } from './agenda';

export function slotStart(s: Slot) {
  return Date.parse(
    s.day + 'T' + (s.clock ?? '00:00').slice(0, 5) + ':00+07:00',
  );
}
export function dayPlan(
  day: string,
  now: number,
  units: Entry[],
  slots: Slot[],
  history: Agenda['history'],
) {
  const today = dayOf(now);
  const byId = new Map(units.map((u) => [u.id, u]));
  const rows = slots
    .flatMap((slot) => {
      const unit = byId.get(slot.workingUnitId);
      if (!unit || slot.day !== day || unit.status === 'CANCELLED') return [];
      const { done, count } = scheduleResult(slot, history, today);
      const start = slotStart(slot);
      const end = start + slot.minutes * 60000;
      const rank = !slot.clock ? 3 : start > now ? 2 : end > now ? 0 : 1;
      return [{ unit, slot, start, end, done, count, rank }];
    })
    .sort(
      (a, b) =>
        Number(!a.slot.clock) - Number(!b.slot.clock) || a.start - b.start,
    );
  const ready = rows.filter(
    (r) =>
      !r.done &&
      !r.slot.active &&
      r.unit.eligible &&
      r.unit.status !== 'COMPLETED',
  );
  const pick = ready.sort(
    (a, b) =>
      a.rank - b.rank || (a.rank < 2 ? b.start - a.start : a.start - b.start),
  )[0];
  const scheduled = new Set(rows.map((r) => r.unit.id));
  const extra = units.filter(
    (u) =>
      u.eligible &&
      u.status !== 'COMPLETED' &&
      !scheduled.has(u.id) &&
      u.scheduledAt &&
      dayOf(u.scheduledAt) === day,
  );
  return {
    rows,
    extra,
    pick,
    done: rows.filter((r) => r.done),
    missed: rows.filter(
      (r) => !r.done && !r.count && !r.slot.active && r.rank === 1,
    ),
  };
}
