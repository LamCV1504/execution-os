import { http, HttpResponse } from 'msw';
import {
  changeCycle,
  cycleAllowsFocus,
  hydrateCycles,
  type PlanningCycle,
  type CycleCommand,
} from '@execution-os/contracts';
import { read as readPlanning } from './mocks/handlers';

const key = 'execution-os.demo.cycles.v1';
function read() {
  const cycles: PlanningCycle[] = JSON.parse(localStorage.getItem(key) ?? '[]');
  const { steps, goals } = readPlanning();
  return hydrateCycles(
    cycles,
    steps.flatMap(
      (m) =>
        m.tasks?.flatMap(
          (t) =>
            t.workingUnits?.map((u) => ({
              unitId: u.id,
              completedAt: u.completedAt,
              subGoalId: m.id,
              title: u.title,
              status: u.status,
              estimatedSessions: u.estimatedSessions ?? 1,
            })) ?? [],
        ) ?? [],
    ),
    undefined,
    steps.map((m) => ({
      id: m.id,
      title: m.title,
      status: m.status,
      goal: goals.find((g) => g.id === m.goalId)?.title ?? '',
    })),
    JSON.parse(localStorage.getItem('execution-os.demo.focus.v1') ?? '{}')
      .history ?? [],
  );
}
export const demoAllowsFocus = (id?: string | null) =>
  !!id && cycleAllowsFocus(read().cycles, id);
export const cycleHandlers = [
  http.get('/api/cycles', () => HttpResponse.json({ data: read() })),
  http.post('/api/cycles', async ({ request }) => {
    const command = (await request.json()) as CycleCommand;
    const state = read();
    try {
      const updates = changeCycle(
        state,
        command,
        !!JSON.parse(
          localStorage.getItem('execution-os.demo.focus.v1') ?? 'null',
        )?.active,
        crypto.randomUUID(),
      );
      localStorage.setItem(
        key,
        JSON.stringify([
          ...updates,
          ...state.cycles.filter(
            (c) => !updates.some((row) => row.id === c.id),
          ),
        ]),
      );
      return HttpResponse.json({ data: { ok: true } });
    } catch (error) {
      return HttpResponse.json(
        { message: (error as Error).message },
        { status: 409 },
      );
    }
  }),
];
