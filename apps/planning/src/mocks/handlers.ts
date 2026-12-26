import { transition, prompts, type Decision } from '@execution-os/contracts';
import { cycleHandlers } from '../cycles.mock';
import {
  emptyWeek,
  goalLifecycle,
  GoalStatus,
  WorkingUnitStatus,
  canFocusWork,
  scheduleError,
  weekEnd,
  weekReport,
  updateWeek,
  type WeekCommand,
  type WeekPlan,
} from '@execution-os/contracts';
import { focusHandlers } from './focus';
import { http, HttpResponse } from 'msw';
import { planningGoal } from '../data/planning-data';
import type { Goal, Task, WorkingUnit } from '@execution-os/contracts';
import type { Step } from '../services/apis/goals/goals.api';
const key = 'execution-os.demo.planning.v1';
const { milestones, ...initial } = planningGoal;
export function read(): { goals: Goal[]; steps: Step[] } {
  const saved = localStorage.getItem(key);
  if (saved) {
    const db = JSON.parse(saved) as { goals: Goal[]; steps: Step[] };
    let changed = false;
    for (const g of db.goals) {
      const patch = goalLifecycle(g);
      if (patch.status) {
        Object.assign(g, patch);
        changed = true;
      }
    }
    if (changed) localStorage.setItem(key, JSON.stringify(db));
    return db;
  }
  return {
    goals: [initial],
    steps: milestones.map(({ tasks, ...m }, position) => ({
      ...m,
      tasks,
      position,
    })),
  };
}
const planningHandlers = [
  '/api/goals/:id/milestones/:mid/tasks/:tid/working-units',
  '/api/goals/:id/milestones/:mid/tasks/:tid/working-units/:uid',
  '/api/goals/:id/milestones/:mid/tasks',
  '/api/goals/:id/milestones/:mid/tasks/:tid',
  '/api/goals',
  '/api/goals/:id',
  '/api/goals/:id/milestones',
  '/api/goals/:id/milestones/:mid',
].map((path) =>
  http.all(path, async ({ request, params }) => {
    const body = ['POST', 'PATCH'].includes(request.method)
      ? await request.json()
      : null;
    const db = read(),
      plan = path.includes('/milestones'),
      id = plan ? params.mid : params.id;
    if (body && typeof body === 'object') {
      const value = body as Partial<Goal>;
      if (
        value.status &&
        !Object.values(plan ? WorkingUnitStatus : GoalStatus).some(
          (s) => s === value.status,
        )
      )
        return new HttpResponse(null, { status: 400 });
      if (!plan) {
        const goal = {
          status: GoalStatus.ACTIVE,
          ...db.goals.find((g) => g.id === id),
          ...value,
        };
        if (scheduleError(goal.status, goal.startDate, goal.targetDate))
          return new HttpResponse(null, { status: 400 });
        Object.assign(body, { status: goal.status }, goalLifecycle(goal));
      }
    }
    if (request.method === 'PATCH' && body && typeof body === 'object') {
      const patch = body as { archivedAt?: string; status?: string };
      const active = focusState().active;
      if (
        active &&
        active.goalId === params.id &&
        (patch.archivedAt ||
          (patch.status && !['ACTIVE', 'IN_PROGRESS'].includes(patch.status)))
      ) {
        const affected =
          !plan ||
          db.steps.some(
            (m) =>
              m.id === params.mid &&
              m.tasks?.some(
                (t) =>
                  (!params.tid || t.id === params.tid) &&
                  t.workingUnits?.some(
                    (u) =>
                      u.id === active.workingUnitId &&
                      (!params.uid || params.uid === u.id),
                  ),
              ),
          );
        if (affected)
          return HttpResponse.json(
            {
              message: 'Finish the active session before changing this status.',
            },
            { status: 409 },
          );
      }
    }

    const goal = db.goals.find((g) => g.id === params.id);
    if (
      goal &&
      body &&
      typeof body === 'object' &&
      ('status' in body || request.method === 'POST')
    ) {
      const steps = db.steps.filter((m) => m.goalId === goal.id);
      const tasks = steps.flatMap((m) => m.tasks ?? []);
      const units = tasks.flatMap((t) =>
        (t.workingUnits ?? []).map((u) => ({
          ...u,
          milestoneId: t.milestoneId,
        })),
      );
      const pending =
        !!params.uid &&
        JSON.parse(
          localStorage.getItem('execution-os.demo.checklist.v1') ?? '[]',
        ).some(
          (i: { workingUnitId: string; completed: boolean }) =>
            i.workingUnitId === params.uid && !i.completed,
        );
      const changes = transition(
        { goal, steps, tasks, units },
        params as Record<string, string>,
        String((body as { status?: string }).status ?? 'TODO'),
        (new URL(request.url).searchParams.get(
          'decision',
        ) as Decision | null) ?? undefined,
        pending,
        request.method === 'POST',
      );
      if (changes.prompt)
        return HttpResponse.json(
          { prompt: changes.prompt, message: prompts[changes.prompt] },
          { status: 409 },
        );
      if (changes.reactivate) goal.status = GoalStatus.ACTIVE;
      const patch = {
        status: changes.status,
        updatedAt: new Date().toISOString(),
      };
      for (const m of steps)
        if (changes.steps.includes(m.id)) Object.assign(m, patch);
      for (const t of tasks) {
        if (changes.tasks.includes(t.id)) Object.assign(t, patch);
        for (const u of t.workingUnits ?? [])
          if (changes.units.includes(u.id)) Object.assign(u, patch);
      }
      if (changes.units.length) clearFutureSlots(changes.units);
    }
    if (request.method === 'DELETE') {
      const saved = JSON.parse(
        localStorage.getItem('execution-os.demo.focus.v1') ?? '{}',
      );
      const affected = new Set(
        db.steps
          .filter(
            (m) =>
              m.goalId === params.id && (!params.mid || params.mid === m.id),
          )
          .flatMap((m) => m.tasks ?? [])
          .filter((t) => !params.tid || params.tid === t.id)
          .flatMap((t) => t.workingUnits ?? [])
          .filter((u) => !params.uid || params.uid === u.id)
          .map((u) => u.id),
      );
      if (
        [saved.active, ...(saved.history ?? [])].some(
          (s) =>
            s &&
            (affected.has(s.workingUnitId) ||
              (!plan && s.goalId === params.id)),
        )
      )
        return new HttpResponse(null, { status: 409 });
    }
    if (path.includes('/tasks')) {
      const m = db.steps.find(
        (x) => x.id === params.mid && x.goalId === params.id,
      );
      if (!m) return new HttpResponse(null, { status: 404 });
      const items = (m.tasks ??= []);
      const now = new Date().toISOString();
      let result = items.find((x) => x.id === params.tid);
      if (path.includes('/working-units')) {
        if (!result) return new HttpResponse(null, { status: 404 });
        const units = (result.workingUnits ??= []);
        let unit = units.find((u) => u.id === params.uid);
        if (request.method === 'POST') {
          unit = {
            ...(body as WorkingUnit),
            id: crypto.randomUUID(),
            taskId: result.id,
            createdAt: now,
            updatedAt: now,
          };
          units.push(unit);
        } else if (!unit) return new HttpResponse(null, { status: 404 });
        else if (request.method === 'DELETE')
          units.splice(units.indexOf(unit), 1);
        else if (request.method === 'PATCH')
          Object.assign(unit, body, { updatedAt: now });
        else return new HttpResponse(null, { status: 405 });
        unit.completedAt =
          unit.status === 'COMPLETED' ? (unit.completedAt ?? now) : undefined;
        if (unit.status === 'COMPLETED' || unit.status === 'CANCELLED') {
          clearFutureSlots([unit.id]);
        }
        localStorage.setItem(key, JSON.stringify(db));
        return HttpResponse.json({ data: unit });
      }
      if (request.method === 'POST') {
        result = {
          ...(body as Task),
          id: crypto.randomUUID(),
          milestoneId: m.id,
          createdAt: now,
          updatedAt: now,
        };
        items.push(result);
      } else if (!result) return new HttpResponse(null, { status: 404 });
      else if (request.method === 'DELETE')
        items.splice(items.indexOf(result), 1);
      else if (request.method === 'PATCH')
        Object.assign(result, body, { updatedAt: now });
      else return HttpResponse.json({ data: result });
      localStorage.setItem(key, JSON.stringify(db));
      return HttpResponse.json({ data: result });
    }
    const rows = plan ? db.steps : db.goals;
    const data = plan
      ? db.steps
          .filter((m) => m.goalId === params.id)
          .sort((a, b) => a.position - b.position)
      : db.goals;
    const row = data.find((x) => x.id === id);
    if ((id && !row) || (plan && !db.goals.some((g) => g.id === params.id)))
      return HttpResponse.json({}, { status: 404 });
    if (request.method === 'GET')
      return HttpResponse.json({ data: row ?? data });
    const now = new Date().toISOString();
    let result = row;
    if (request.method === 'DELETE' && row) {
      rows.splice(
        rows.findIndex((x) => x.id === id),
        1,
      );
      if (!plan) db.steps = db.steps.filter((x) => x.goalId !== id);
    } else if (body && typeof body === 'object') {
      if (row) Object.assign(row, body, { updatedAt: now });
      else {
        const record = {
          ...body,
          id: crypto.randomUUID(),
          createdAt: now,
          updatedAt: now,
        };
        if (plan) {
          result = { ...record, goalId: params.id } as Step;
          db.steps.push(result);
        } else {
          result = record as Goal;
          db.goals.unshift(result);
        }
      }
    } else return new HttpResponse(null, { status: 400 });
    localStorage.setItem(key, JSON.stringify(db));
    return HttpResponse.json({ data: result });
  }),
);
export const handlers = [
  ...planningHandlers,
  ...focusHandlers,
  ...cycleHandlers,
];

const scheduleKey = 'execution-os.demo.slots.v1';
const focusState = (): Partial<
  import('@execution-os/contracts').FocusSnapshot
> => JSON.parse(localStorage.getItem('execution-os.demo.focus.v1') ?? '{}');
const protectedSlot = (s: import('../agenda').Slot) =>
  s.confirmed ||
  focusState().active?.scheduleId === s.id ||
  focusState().history?.some((f) => f.scheduleId === s.id);
function slots(): import('../agenda').Slot[] {
  return JSON.parse(localStorage.getItem(scheduleKey) ?? '[]');
}
handlers.push(
  http.all('/api/weeks/:start', async ({ params, request }) => {
    const start = String(params.start);
    const key = 'execution-os.demo.week.' + start;
    const command =
      request.method === 'POST'
        ? ((await request.json()) as WeekCommand)
        : null;
    const plan: WeekPlan =
      JSON.parse(localStorage.getItem(key) ?? 'null') ?? emptyWeek();
    const units = read().steps.flatMap(
      (m) => m.tasks?.flatMap((t) => t.workingUnits ?? []) ?? [],
    );
    const source = {
      units,
      slots: slots().filter(
        (s) =>
          s.day >= start &&
          s.day < weekEnd(start) &&
          units.some((u) => u.id === s.workingUnitId),
      ),
      history:
        JSON.parse(localStorage.getItem('execution-os.demo.focus.v1') ?? '{}')
          .history ?? [],
    };
    if (!command)
      return HttpResponse.json({
        data: { plan, report: weekReport(start, plan, source) },
      });
    try {
      const next = updateWeek(
        start,
        plan,
        source,
        command,
        new Date().toISOString(),
      );
      localStorage.setItem(key, JSON.stringify(next));
      return HttpResponse.json({ data: { revision: next.revision } });
    } catch (error) {
      return HttpResponse.json(
        { message: (error as Error).message },
        { status: 409 },
      );
    }
  }),
  http.put('/api/agenda/targets', async ({ request }) => {
    const config = await request.json();
    const effective = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(new Date());
    const rows = JSON.parse(localStorage.getItem('demo.targets') ?? '[]');
    localStorage.setItem(
      'demo.targets',
      JSON.stringify([{ effective, config }, ...rows]),
    );
    return HttpResponse.json({ data: { config } });
  }),
  http.get('/api/agenda', () => {
    const units = read().steps.flatMap((m) =>
      (m.tasks ?? []).flatMap((t) =>
        (t.workingUnits ?? []).map((u) => ({
          ...u,
          goalId: m.goalId,
          mid: m.id,
          taskTitle: t.title,
          eligible: [m, t, u].every(canFocusWork),
        })),
      ),
    );
    const history =
      JSON.parse(localStorage.getItem('execution-os.demo.focus.v1') ?? '{}')
        .history ?? [];
    return HttpResponse.json({
      data: {
        steps: read().steps,
        units,
        slots: slots().map((s) => ({
          ...s,
          active: focusState().active?.scheduleId === s.id,
        })),
        history: [
          ...history,
          ...(JSON.parse(
            localStorage.getItem('execution-os.demo.focus.v1') ?? '{}',
          ).archive ?? []),
        ],
        targets: JSON.parse(localStorage.getItem('demo.targets') ?? '[]'),
      },
    });
  }),
  http.patch(
    '/api/agenda/slots/:id/confirmation',
    async ({ request, params }) => {
      const list = slots(),
        slot = list.find((s) => s.id === params.id);
      const { confirmed } = (await request.json()) as { confirmed: boolean };
      const state = focusState();
      if (
        !slot ||
        state.active?.scheduleId === slot.id ||
        (confirmed &&
          !state.history?.some(
            (s) => s.scheduleId === slot.id && s.status === 'COMPLETED',
          ))
      )
        return new HttpResponse(null, { status: 409 });
      slot.confirmed = confirmed;
      localStorage.setItem(scheduleKey, JSON.stringify(list));
      return HttpResponse.json({ data: { id: slot.id } });
    },
  ),
  http.delete('/api/agenda/series/:id', ({ params }) => {
    const list = slots(),
      anchor = list.find((s) => s.id === params.id);
    if (!anchor?.seriesId) return new HttpResponse(null, { status: 404 });
    const today = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(new Date());
    localStorage.setItem(
      scheduleKey,
      JSON.stringify(
        list.filter(
          (s) =>
            protectedSlot(s) ||
            s.seriesId !== anchor.seriesId ||
            s.day < today ||
            (s.originalDay ?? s.day) <= (anchor.originalDay ?? anchor.day),
        ),
      ),
    );
    return HttpResponse.json({ data: [] });
  }),
  ...['/api/agenda', '/api/agenda/:id'].map((path) =>
    http.all(path, async ({ request, params }) => {
      let list = slots();
      const id = params.id ?? crypto.randomUUID();
      if (
        list.some(
          (s) =>
            s.id === id &&
            (s.confirmed || (request.method === 'DELETE' && protectedSlot(s))),
        )
      )
        return new HttpResponse(null, { status: 409 });
      if (request.method === 'DELETE') list = list.filter((s) => s.id !== id);
      else {
        const body = (await request.json()) as import('../agenda').Slot & {
          dates?: string[];
          reason?: string;
        };
        const old = list.find((s) => s.id === id);
        if (old) {
          const { day, clock, minutes } = old;
          old.moves = [
            ...(old.moves ?? []),
            {
              day,
              clock,
              minutes,
              reason: body.reason ?? '',
              at: new Date().toISOString(),
            },
          ];
          Object.assign(old, body);
        } else {
          const dates = body.dates ?? [body.day];
          const seriesId = dates.length > 1 ? crypto.randomUUID() : undefined;
          dates.forEach((day, i) =>
            list.push({
              ...body,
              day,
              originalDay: day,
              originalClock: body.clock,
              seriesId,
              id: i ? crypto.randomUUID() : String(id),
            }),
          );
        }
      }
      localStorage.setItem(scheduleKey, JSON.stringify(list));
      return HttpResponse.json({ data: { id } });
    }),
  ),
);

function clearFutureSlots(ids: string[]) {
  localStorage.setItem(
    scheduleKey,
    JSON.stringify(
      slots().filter(
        (s) =>
          protectedSlot(s) ||
          !ids.includes(s.workingUnitId) ||
          Date.parse(s.day + 'T' + (s.clock ?? '23:59:59') + '+07:00') <
            Date.now(),
      ),
    ),
  );
}
