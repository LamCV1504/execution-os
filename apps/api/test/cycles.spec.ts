import { expect, test } from 'vitest';
import {
  changeCycle,
  cycleReview,
  cycleAllowsFocus,
  hydrateCycles,
  type PlanningCycle,
} from '@execution-os/contracts';

const item = {
  unitId: 'a',
  title: 'Grammar',
  estimatedSessions: 4,
  status: 'TODO',
  carryCount: 0,
};
const complete = { ...item, unitId: 'b', status: 'COMPLETED' };
const cycle: PlanningCycle = {
  id: 'old',
  title: 'Foundation',
  startDate: '2026-01-01',
  endDate: '2026-01-31',
  status: 'ACTIVE',
  items: [item, complete],
};
const draft: PlanningCycle = {
  ...cycle,
  id: 'next',
  status: 'DRAFT',
  items: [],
  startDate: '2026-02-01',
  endDate: '2026-02-28',
};
const state = hydrateCycles([cycle, draft], [item, complete], '2026-02-01');
const close = {
  action: 'close',
  id: 'old',
  review: 'Review',
  nextId: 'next',
  reasons: { a: 'Interrupted' },
} as const;
test('review is required even when the next cycle has already started by date', () => {
  expect(state.cycles[0].status).toBe('PENDING_REVIEW');
  expect(() =>
    changeCycle(state, { action: 'activate', id: 'next' }, false, 'new'),
  ).toThrow(/Review/);
  expect(() =>
    changeCycle(state, { ...close, reasons: {} }, false, 'new'),
  ).toThrow(/reason/);
  expect(() => changeCycle(state, close, true, 'new')).toThrow(/timer/);
});
test('close snapshots results, carries unfinished units once and gates focus until activation', () => {
  const [closed, next] = changeCycle(state, close, false, 'new');
  expect(next.items).toEqual([
    {
      ...item,
      plannedMs: 6000000,
      actualMs: 0,
      carryCount: 1,
      sourceCycleId: 'old',
      reason: 'Interrupted',
    },
  ]);
  expect(cycleAllowsFocus([closed, next], 'a')).toBe(false);
  const after = hydrateCycles(
    [closed, next],
    [{ ...item, status: 'COMPLETED' }, complete],
    state.today,
  );
  expect(after.cycles[0].items[0].status).toBe('TODO');
  expect(changeCycle(after, close, false, 'new')).toEqual([]);
  expect(
    cycleAllowsFocus(
      changeCycle(after, { action: 'activate', id: 'next' }, false, 'new'),
      'a',
    ),
  ).toBe(true);
});
test('creates a destination if none is prepared; rejects foreign or duplicate units', () => {
  const active = hydrateCycles([cycle], [item, complete], '2026-01-05');
  const [, next] = changeCycle(
    active,
    { ...close, nextId: undefined },
    false,
    'new',
  );
  expect(next.id).toEqual('new');
  for (const unitId of ['unknown', 'a', 'b'])
    expect(() =>
      changeCycle(
        active,
        { action: 'assign', id: 'old', unitId },
        false,
        'new',
      ),
    ).toThrow();
});

import { budgetTotals, checkpointDate } from '@execution-os/contracts';
const target = {
  id: 'grammar',
  title: 'Grammar',
  goal: 'IELTS',
  status: 'TODO',
};
const first = { ...item, subGoalId: target.id };
const today = '2026-01-01';
const initial = hydrateCycles(
  [{ ...cycle, status: 'DRAFT', items: [] }],
  [first],
  today,
  [target],
);
const [configured] = changeCycle(
  initial,
  {
    action: 'budget',
    id: 'old',
    minutes: 6000,
    buffer: 20,
    checkpoints: [25, 50, 75],
  },
  false,
  '',
);
const [allocated] = changeCycle(
  { ...initial, cycles: [configured] },
  { action: 'allocate', id: 'old', subGoalId: target.id, minutes: 2400 },
  false,
  '',
);
const [started] = changeCycle(
  { ...initial, cycles: [allocated] },
  { action: 'activate', id: 'old' },
  false,
  '',
);
test('keeps activation baseline when new work is added and avoids duplicate assignment', () => {
  expect(budgetTotals(started.budget!)).toEqual({
    allocated: 2400,
    reserved: 1200,
    remaining: 2400,
  });
  const state = hydrateCycles(
    [started, draft],
    [first, { ...first, unitId: 'second' }],
    today,
    [target],
  );
  expect(state.cycles[0].items).toHaveLength(2);
  expect(state.cycles[0].budget?.original?.unitIds).toEqual(['a']);
  expect(() =>
    changeCycle(
      state,
      { action: 'allocate', id: 'next', subGoalId: target.id, minutes: 60 },
      false,
      '',
    ),
  ).toThrow();
  expect(() =>
    changeCycle(
      state,
      { action: 'allocate', id: 'old', subGoalId: 'foreign', minutes: 60 },
      false,
      '',
    ),
  ).toThrow();
});
test('checkpoint uses inclusive calendar days and preserves review notes', () => {
  expect(checkpointDate({ ...started, endDate: '2026-04-10' }, 25)).toBe(
    '2026-01-25',
  );
  const [revised] = changeCycle(
    { ...initial, cycles: [started] },
    { action: 'checkpoint', id: 'old', percent: 25, note: 'Read' },
    false,
    '',
  );
  expect(revised.budget?.checkpoints[0].note).toBe('Read');
  expect(() =>
    changeCycle(
      { ...initial, cycles: [revised] },
      {
        action: 'budget',
        id: 'old',
        minutes: 100,
        buffer: 15,
        checkpoints: [50],
      },
      false,
      '',
    ),
  ).toThrow();
});
test('closed allocations stay frozen; carry-forward resets time and preserves identity', () => {
  const [closed, next] = changeCycle(
    { ...initial, cycles: [started, draft] },
    close,
    false,
    '',
  );
  expect(next.budget?.targets[0]).toMatchObject({
    id: 'grammar',
    minutes: 0,
    carryCount: 1,
  });
  expect(next.items).toHaveLength(1);
  expect(
    hydrateCycles([closed], [], today, []).cycles[0].budget?.targets[0].minutes,
  ).toBe(2400);
});

test('cycle review freezes late work separately and carries only the unused estimate', () => {
  const session = {
    id: 'session',
    goalId: 'g',
    workingUnitId: 'a',
    status: 'COMPLETED' as const,
    task: 'Grammar',
    startedAt: '2026-01-02T08:00:00Z',
    endedAt: '2026-01-02T08:30:00Z',
    resumedAt: null,
    plannedSeconds: 1800,
    elapsedMs: 1500000,
    revision: 1,
    pauses: [
      {
        startedAt: '2026-01-02T08:10:00Z',
        endedAt: '2026-01-02T08:15:00Z',
        reason: 'Meeting',
      },
    ],
  };
  const active = {
    ...started,
    budget: { ...started.budget!, activatedAt: '2026-01-01T00:00:00Z' },
  };
  const input = hydrateCycles(
    [active, draft],
    [first, { ...first, unitId: 'later', estimatedSessions: 0 }],
    today,
    [target],
    [session],
  );
  const [closed, next] = changeCycle(
    input,
    { ...close, reasons: { a: 'Busy', later: 'Interrupted' } },
    false,
    'new',
  );
  expect(cycleReview(closed)).toMatchObject([
    { count: 1, actual: 1500000, unitRate: 100, timeRate: 75 },
    { count: 1, timeRate: null },
  ]);
  expect(next.items[0]).toMatchObject({ plannedMs: 4500000, actualMs: 0 });
  expect(closed.budget?.targets[0].actualMs).toBe(1500000);
  expect(cycleReview(hydrateCycles([closed], [], today).cycles[0])).toEqual(
    cycleReview(closed),
  );
});
