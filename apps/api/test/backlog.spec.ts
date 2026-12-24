import { test, expect } from 'vitest';
import { scheduleResult, type FocusSession } from '@execution-os/contracts';
test('skipping and moving remaining time keep original effort', () => {
  const slot = {
    id: 'a',
    workingUnitId: 'u',
    day: '2026-12-19',
    clock: null,
    minutes: 40,
  };
  const today = '2026-12-22';
  expect(scheduleResult(slot, [], today).state).toBe('Missed');
  expect(scheduleResult({ ...slot, skipped: true }, [], today).state).toBe(
    'Skipped',
  );
  const history = [
    {
      scheduleId: 'a',
      workingUnitId: 'u',
      status: 'COMPLETED',
      elapsedMs: 900000,
      startedAt: '2026-12-19T01:00:00Z',
    } as FocusSession,
  ];
  expect(scheduleResult(slot, history, today)).toMatchObject({
    remaining: 25,
    state: 'In progress',
  });
  expect(
    scheduleResult({ ...slot, minutes: 25, moves: [slot] }, history, today)
      .remaining,
  ).toBe(25);
});
