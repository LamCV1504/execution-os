import { expect, test } from 'vitest';
import {
  emptyWeek,
  updateWeek,
  weekReport,
  isMonday,
  type WeekInput,
  type FocusSession,
} from '@execution-os/contracts';
const start = '2026-12-14';
const at = '2026-12-14T02:00:00Z';
const source: WeekInput = {
  units: ['a', 'b'].map((id) => ({ id, title: id, status: 'TODO' })),
  slots: [
    { id: 's', workingUnitId: 'a', minutes: 25, day: start, clock: null },
  ],
  history: [],
};
const commit = updateWeek(
  start,
  emptyWeek(),
  source,
  { action: 'commit', revision: 0 },
  at,
);
test('valid Monday only; overbooking is allowed while invalid capacity is rejected', () => {
  expect(isMonday(start)).toBe(true);
  expect(isMonday('2026-12-15')).toBe(false);
  expect(isMonday('2026-02-30')).toBe(false);
  const set = (n: number) =>
    updateWeek(
      start,
      emptyWeek(),
      source,
      { action: 'capacity', minutes: Array(7).fill(n), revision: 0 },
      at,
    );
  expect(set(0).capacity[0]).toBe(0);
  expect(() => set(-1)).toThrow();
});
test('a WU budget includes its slots and cannot rewrite original commitment', () => {
  const plan = updateWeek(
    start,
    commit,
    source,
    { revision: 1, action: 'allocate', unitId: 'a', minutes: 60 },
    at,
  );
  expect(weekReport(start, plan, source).rows[0]).toMatchObject({
    planned: 60,
    scheduled: 25,
    committed: 25,
  });
  expect(() =>
    updateWeek(
      start,
      plan,
      source,
      { revision: 1, action: 'review', notes: '' },
      at,
    ),
  ).toThrow();
  expect(() =>
    updateWeek(start, plan, source, { revision: 2, action: 'commit' }, at),
  ).toThrow();
});
test('moved slots preserve original; interrupted work across the week boundary is split and separated', () => {
  const changed = {
    ...source,
    slots: [],
    history: [
      {
        workingUnitId: 'b',
        status: 'COMPLETED',
        startedAt: '2026-12-13T16:50:00Z',
        endedAt: '2026-12-13T17:20:00Z',
        elapsedMs: 1500000,
        pauses: [
          {
            startedAt: '2026-12-13T17:01:00Z',
            endedAt: '2026-12-13T17:06:00Z',
            reason: 'Call',
          },
        ],
      } as FocusSession,
    ],
  };
  const reviewed = updateWeek(
    start,
    commit,
    changed,
    { action: 'review', notes: 'Check', revision: 1 },
    at,
  );
  expect(reviewed.review?.report.rows).toMatchObject([
    { id: 'a', committed: 25, scheduled: 0 },
    { id: 'b', committed: 0, actualMs: 900000 },
  ]);
  expect(reviewed.commitment?.slots).toHaveLength(1);
  expect(() =>
    updateWeek(
      start,
      reviewed,
      source,
      { action: 'review', revision: 2, notes: '' },
      at,
    ),
  ).toThrow();
});

test('continuation cannot overwrite existing slots or allocations', () => {
  const cmd = {action:'continue',unitId:'a',revision:0,minutes:60} as const;
  expect(() => updateWeek(start,emptyWeek(),source,cmd,at)).toThrow();
  const empty = {...source,slots:[]};
  const plan = updateWeek(start,emptyWeek(),empty,cmd,at);
  expect(plan.allocations.a).toBe(60);
  expect(() => updateWeek(start,plan,empty,{...cmd,revision:1,minutes:100},at)).toThrow();
});
