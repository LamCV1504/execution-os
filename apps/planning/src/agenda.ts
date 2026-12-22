import { baseApi } from '@execution-os/api-client';
import type { FocusSession, WorkingUnit } from '@execution-os/contracts';

export type Entry = Pick<
  WorkingUnit,
  'id' | 'title' | 'status' | 'scheduledAt' | 'completedAt' | 'dueDate'
> & { goalId: string; taskTitle: string; eligible: boolean };
export type Slot = {
  skipped?: boolean;
  originalClock?: string | null;
  confirmed?: boolean;
  active?: boolean;
  seriesId?: string;
  originalDay?: string;
  moves?: {
    day: string;
    clock: string | null;
    minutes: number;
    reason: string;
    at: string;
  }[];
  id: string;
  workingUnitId: string;
  day: string;
  clock: string | null;
  minutes: number;
};
export type Target = {
  area: string;
  weekday: number;
  values: number[];
  rest: boolean;
  primary: number;
};
export type Rule = { effective: string; config: Target };
export interface Agenda {
  targets: Rule[];
  steps: { goalId: string; status: string; weight?: number }[];
  units: Entry[];
  slots: Slot[];
  history: FocusSession[];
}
export const agendaApi = baseApi
  .enhanceEndpoints({ addTagTypes: ['Plan', 'Focus', 'Agenda'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      skipSlot: builder.mutation<unknown, { id: string; skipped: boolean }>({
        query: ({ id, skipped }) => ({
          url: '/agenda/slots/' + id + '/skip',
          method: 'PATCH',
          body: { skipped },
        }),
        invalidatesTags: ['Agenda'],
      }),
      agenda: builder.query<Agenda, void>({
        query: () => '/agenda',
        transformResponse: ({ data }: { data: Agenda }) => data,
        providesTags: ['Plan', 'Focus', 'Agenda'],
      }),
      saveTarget: builder.mutation<unknown, Target>({
        query: (body) => ({ url: '/agenda/targets', method: 'PUT', body }),
        invalidatesTags: ['Agenda'],
      }),
      editHistory: builder.mutation<
        unknown,
        { id: string; body: { note: string } | { invalidate: true } }
      >({
        query: ({ id, body }) => ({
          url: '/agenda/history/' + id,
          method: 'PATCH',
          body,
        }),
        invalidatesTags: ['Focus', 'Agenda', 'Plan'],
      }),
      confirmSlot: builder.mutation<
        unknown,
        { id: string; confirmed: boolean }
      >({
        query: ({ id, confirmed }) => ({
          url: '/agenda/slots/' + id + '/confirmation',
          method: 'PATCH',
          body: { confirmed },
        }),
        invalidatesTags: ['Agenda'],
      }),
      writeSlot: builder.mutation<
        unknown,
        {
          id?: string;
          body?: Omit<Slot, 'id'> & { dates?: string[]; reason?: string };
        }
      >({
        query: ({ id, body }) => ({
          url: '/agenda' + (id ? '/' + id : ''),
          method: !body ? 'DELETE' : id ? 'PATCH' : 'POST',
          body,
        }),
        invalidatesTags: ['Agenda'],
      }),
    }),
  });

const calendar = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
export const dayOf = (instant: string | number) =>
  calendar.format(new Date(instant));
export const offset = (day: string, n: number) =>
  new Date(Date.parse(day) + 86400000 * n).toISOString().slice(0, 10);
export const minutes = (ms: number) => Math.round(ms / 60000) + ' min';

export function activity(
  history: FocusSession[],
  today: string,
  units: Entry[],
  rules: Rule[],
) {
  const days = focusByDay(history);
  return activityStats(days, history, today, units, rules);
}
export function focusByDay(history: FocusSession[]) {
  const days = new Map<string, number>();
  for (const session of history) {
    if (!session.endedAt || session.status !== 'COMPLETED') continue;
    const end = Date.parse(session.endedAt);
    const start = Date.parse(session.startedAt);
    // Split real work at local midnight, never counting pauses.
    let left = session.elapsedMs;
    let cursor = start;
    for (const pause of [
      ...(session.pauses ?? []),
      { startedAt: session.endedAt, endedAt: null },
    ]) {
      const stop = Math.min(end, Date.parse(pause.startedAt));
      while (cursor < stop && left > 0) {
        const day = dayOf(cursor);
        const midnight = Date.parse(offset(day, 1) + 'T00:00:00+07:00');
        const duration = Math.min(stop - cursor, midnight - cursor, left);
        days.set(day, (days.get(day) ?? 0) + duration);
        left -= duration;
        cursor += duration;
      }
      cursor = pause.endedAt ? Date.parse(pause.endedAt) : end;
    }
  }
  return days;
}
function activityStats(
  days: Map<string, number>,
  history: FocusSession[],
  today: string,
  units: Entry[],
  rules: Rule[],
) {
  const full = new Map<string, number>(),
    done = new Map<string, number>();
  for (const s of history)
    if (
      s.endedAt &&
      s.status === 'COMPLETED' &&
      (s.mode ?? 'pomodoro') === 'pomodoro' &&
      s.elapsedMs >= s.plannedSeconds * 1000
    ) {
      const d = dayOf(s.endedAt);
      full.set(d, (full.get(d) ?? 0) + 1);
    }
  for (const u of units)
    if (u.completedAt && u.status === 'COMPLETED') {
      const d = dayOf(u.completedAt);
      done.set(d, (done.get(d) ?? 0) + 1);
    }
  function stats(day: string) {
    const weekday = new Date(day).getUTCDay();
    const rule = rules.find(
      (r) => r.config.weekday === weekday && r.effective <= day,
    )?.config;
    const ms = days.get(day) ?? 0;
    const values = [ms / 60000, full.get(day) ?? 0, done.get(day) ?? 0];
    return { day, ms, rule, values };
  }
  let streak = 0,
    best = 0,
    targetRun = 0,
    targetBest = 0;
  const first = [
    ...days.keys(),
    ...done.keys(),
    ...full.keys(),
    today,
  ].sort()[0];
  for (let date = first; date <= today; date = offset(date, 1)) {
    const { ms, rule, values } = stats(date);
    if (rule?.rest) continue;
    if (ms > 0) streak++;
    else if (date !== today) streak = 0;
    const goal = rule?.values[rule.primary];
    if (rule && goal && values[rule.primary] >= goal) targetRun++;
    else if (date !== today) targetRun = 0;
    best = Math.max(best, streak);
    targetBest = Math.max(targetBest, targetRun);
  }
  const monday = offset(today, -49 - ((new Date(today).getUTCDay() + 6) % 7));
  const grid = Array.from({ length: 56 }, (_, i) => {
    const day = offset(monday, i);
    return stats(day);
  });
  return { grid, streak, best, targetRun, targetBest };
}
