import { canFocusGoal, canFocusWork } from '@execution-os/contracts';
import { demoAllowsFocus } from '../cycles.mock';
import { read } from './handlers';
import type { ChecklistItem } from '@execution-os/contracts';
import { http, HttpResponse } from 'msw';
import type {
  FocusSession,
  FocusSnapshot,
  FocusAction,
} from '@execution-os/contracts';
const checklistPath = '/api/working-units/:unitId/checklist';
const checklistKey = 'execution-os.demo.checklist.v1';
function items(): ChecklistItem[] {
  return JSON.parse(localStorage.getItem(checklistKey) ?? '[]');
}
function findUnit(unitId: string) {
  const db = read();
  const { goals, steps } = db;
  for (const step of steps) {
    for (const task of step.tasks ?? []) {
      const unit = task.workingUnits?.find((u) => u.id === unitId);
      if (unit)
        return {
          db,
          goal: goals.find((g) => g.id === step.goalId),
          unit,
          step,
          task,
        };
    }
  }
}
const key = 'execution-os.demo.focus.v1';
type DemoState = FocusSnapshot & { archive?: FocusSession[] };
const path = '/api/focus-sessions';
function load() {
  const state: FocusSnapshot = JSON.parse(
    localStorage.getItem(key) ?? 'null',
  ) ?? { active: null, history: [], unitTotals: {} };
  state.now = new Date().toISOString();
  const a = state.active;
  if (
    a?.resumedAt &&
    a.mode !== 'stopwatch' &&
    a.elapsedMs + Date.parse(state.now) - Date.parse(a.resumedAt) >=
      a.plannedSeconds * 1000
  ) {
    state.now = new Date(
      Date.parse(a.resumedAt) + a.plannedSeconds * 1000 - a.elapsedMs,
    ).toISOString();
    change(state, a, 'complete');
    state.now = new Date().toISOString();
  }
  return state;
}
function change(state: DemoState, a: FocusSession, action: FocusAction) {
  if (a.resumedAt)
    a.elapsedMs += Math.max(0, Date.parse(state.now) - Date.parse(a.resumedAt));
  const pause = a.pauses?.at(-1);
  if (pause && !pause.endedAt && action !== 'pause') pause.endedAt = state.now;
  a.revision++;
  a.resumedAt = action === 'resume' ? state.now : null;
  a.status = (
    {
      pause: 'PAUSED',
      resume: 'RUNNING',
      complete: 'COMPLETED',
      cancel: 'CANCELLED',
    } as const
  )[action];
  if (action === 'complete' || action === 'cancel') {
    state.active = null;
    a.endedAt = state.now;
    if (action === 'cancel') (state.archive ??= []).unshift(a);
    if (action === 'complete') {
      state.history.unshift(a);

      if (a.workingUnitId) {
        state.unitTotals[a.workingUnitId] ??= {
          count: 0,
          elapsedMs: 0,
        };
        const total = state.unitTotals[a.workingUnitId];
        total.count++;
        total.elapsedMs += a.elapsedMs;
      }
    }
  }
  localStorage.setItem(key, JSON.stringify(state));
}
const conflict = () => new HttpResponse(null, { status: 409 });
const invalid = () => new HttpResponse(null, { status: 400 });
const missing = () => new HttpResponse(null, { status: 404 });
export const focusHandlers = [
  http.patch('/api/agenda/history/:id', async ({ request, params }) => {
    const edit = (await request.json()) as {
      note?: string;
      invalidate?: boolean;
    };
    const state: DemoState = load();
    const s = [...state.history, ...(state.archive ?? [])].find(
      (x) => x.id === params.id,
    );
    if (!s) return missing();
    if (edit.invalidate === true && s.status === 'COMPLETED') {
      state.history = state.history.filter((x) => x.id !== s.id);
      s.status = 'INVALIDATED';
      (state.archive ??= []).unshift(s);
      const total = s.workingUnitId && state.unitTotals[s.workingUnitId];
      if (total) {
        total.count--;
        total.elapsedMs -= s.elapsedMs;
      }
    } else if (typeof edit.note === 'string' && edit.note.length <= 2000)
      s.note = edit.note.trim();
    else return invalid();
    localStorage.setItem(key, JSON.stringify(state));
    return HttpResponse.json({ data: { id: s.id } });
  }),
  http.get(checklistPath, ({ params }) => {
    if (!findUnit(String(params.unitId))) return missing();
    return HttpResponse.json({
      data: items().filter((item) => item.workingUnitId === params.unitId),
    });
  }),
  http.post(checklistPath, async ({ request, params }) => {
    const unitId = String(params.unitId);
    if (!findUnit(unitId)) return missing();
    const { title } = (await request.json()) as { title: string };
    if (typeof title !== 'string' || !title.trim() || title.trim().length > 200)
      return invalid();
    const item: ChecklistItem = {
      id: crypto.randomUUID(),
      workingUnitId: unitId,
      title: title.trim(),
      completed: false,
    };
    localStorage.setItem(checklistKey, JSON.stringify([...items(), item]));
    return HttpResponse.json({ data: item });
  }),
  http.all(checklistPath + '/:id', async ({ request, params }) => {
    const all = items();
    const item = all.find(
      (i) => i.id === params.id && i.workingUnitId === params.unitId,
    );
    if (!item || !findUnit(item.workingUnitId)) return missing();
    if (request.method === 'PATCH') {
      const { title, completed } =
        (await request.json()) as Partial<ChecklistItem>;
      if (title !== undefined) {
        if (
          typeof title !== 'string' ||
          !title.trim() ||
          title.trim().length > 200
        )
          return invalid();
        item.title = title.trim();
      }
      if (typeof completed === 'boolean') item.completed = completed;
    } else if (request.method === 'DELETE') {
      const state = load();
      if (
        state.active?.checklistItemId === item.id ||
        state.history.some((s) => s.checklistItemId === item.id)
      )
        return conflict();
      all.splice(all.indexOf(item), 1);
    } else return invalid();
    localStorage.setItem(checklistKey, JSON.stringify(all));
    return HttpResponse.json({ data: item });
  }),
  http.post(path + '/:id/rest', async ({ request, params }) => {
    const { stop } = (await request.json()) as { stop: boolean };
    const state = load(),
      last = state.history[0];
    if (
      state.active ||
      !last ||
      last.id !== params.id ||
      (last.mode ?? 'pomodoro') !== 'pomodoro' ||
      last.elapsedMs < last.plannedSeconds * 1000 ||
      !!last.rest !== stop ||
      (last.rest && Date.parse(last.rest.endedAt) <= Date.now())
    )
      return conflict();
    const count = state.history.filter(
      (x) =>
        (x.mode ?? 'pomodoro') === 'pomodoro' &&
        x.elapsedMs >= x.plannedSeconds * 1000,
    ).length;
    last.rest = last.rest
      ? { ...last.rest, endedAt: state.now }
      : {
          startedAt: state.now,
          endedAt: new Date(
            Date.now() + (count % 4 === 0 ? 15 : 5) * 60000,
          ).toISOString(),
        };
    localStorage.setItem(key, JSON.stringify(state));
    return HttpResponse.json({ data: last.rest });
  }),
  http.get(path, () => HttpResponse.json({ data: load() })),
  http.post(path, async ({ request }) => {
    const input = (await request.json()) as Pick<
      FocusSession,
      | 'goalId'
      | 'task'
      | 'workingUnitId'
      | 'plannedSeconds'
      | 'checklistItemId'
      | 'scheduleId'
    >;
    const state = load();
    if (
      state.active ||
      Date.parse(state.history[0]?.rest?.endedAt ?? '') > Date.now()
    )
      return conflict();
    if (
      !input.workingUnitId ||
      !Number.isInteger(input.plannedSeconds) ||
      input.plannedSeconds < 60 ||
      input.plannedSeconds > 14400
    )
      return invalid();
    const entry = findUnit(input.workingUnitId);
    if (
      input.scheduleId &&
      !JSON.parse(
        localStorage.getItem('execution-os.demo.slots.v1') ?? '[]',
      ).some(
        (s: import('../agenda').Slot) =>
          s.id === input.scheduleId &&
          s.workingUnitId === input.workingUnitId &&
          !s.confirmed,
      )
    )
      return conflict();
    const item = items().find(
      (i) =>
        i.id === input.checklistItemId &&
        i.workingUnitId === input.workingUnitId,
    );
    if (
      !entry ||
      entry.goal?.id !== input.goalId ||
      (input.checklistItemId !== undefined && !item)
    )
      return missing();
    if (
      !entry.goal ||
      !canFocusGoal(entry.goal) ||
      ![entry.step, entry.task, entry.unit].every(canFocusWork) ||
      !demoAllowsFocus(input.workingUnitId)
    )
      return conflict();
    for (const row of [entry.unit, entry.task, entry.step]) {
      if (String(row.status) === 'TODO')
        Object.assign(row, { status: 'IN_PROGRESS', updatedAt: state.now });
    }
    localStorage.setItem(
      'execution-os.demo.planning.v1',
      JSON.stringify(entry.db),
    );
    state.active = {
      ...input,
      task: entry.unit.title,
      checklistTitle: item?.title ?? null,
      pauses: [],
      id: crypto.randomUUID(),
      startedAt: state.now,
      resumedAt: state.now,
      endedAt: null,
      elapsedMs: 0,
      revision: 0,
      status: 'RUNNING',
    };
    localStorage.setItem(key, JSON.stringify(state));
    return HttpResponse.json({ data: state.active });
  }),
  http.patch(path + '/:id', async ({ request, params }) => {
    const { action, revision, reason, pausedAt, minutes } =
      (await request.json()) as {
        action: FocusAction | 'extend';
        minutes?: number;
        reason?: string;
        pausedAt?: string;
        revision: number;
      };
    const state = load(),
      a = state.active;
    if (!a || a.id !== params.id || a.revision !== revision) return conflict();
    if (action === 'extend') {
      if (!minutes || ![5, 10, 15].includes(minutes)) return invalid();
      if (
        !a.resumedAt ||
        a.mode === 'stopwatch' ||
        a.plannedSeconds + minutes * 60 > 14400
      )
        return conflict();
      a.plannedSeconds += minutes * 60;
      a.revision++;
      localStorage.setItem(key, JSON.stringify(state));
      return HttpResponse.json({ data: a });
    }
    if (!['pause', 'resume', 'complete', 'cancel'].includes(action))
      return invalid();
    if (action === 'resume' && a.status !== 'PAUSED') return conflict();
    if (action === 'pause') {
      if (!a.resumedAt || a.status !== 'RUNNING') return conflict();
      if (
        typeof reason !== 'string' ||
        !reason.trim() ||
        reason.trim().length > 200
      )
        return invalid();
      if (pausedAt) {
        if (!Number.isFinite(Date.parse(pausedAt))) return invalid();
        state.now = new Date(
          Math.max(
            Date.parse(a.resumedAt),
            Math.min(Date.parse(pausedAt), Date.parse(state.now)),
          ),
        ).toISOString();
      }
      a.pauses ??= [];
      a.pauses.push({
        startedAt: state.now,
        endedAt: null,
        reason: reason.trim(),
      });
    }
    change(state, a, action);
    return HttpResponse.json({ data: a });
  }),
];
