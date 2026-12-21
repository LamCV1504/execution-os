import { test, expect } from 'vitest';
import { scheduleResult, type FocusSession } from '@execution-os/contracts';
test('original clock, manual completion and invalidation', () => {
  const slot = {
    id: 'a',
    workingUnitId: 'u',
    day: '2026-12-19',
    originalClock: '09:00',
    clock: '13:00',
    minutes: 25,
  };
  const s = {
    workingUnitId: 'u',
    scheduleId: 'a',
    status: 'COMPLETED',
    startedAt: '2026-12-19T02:30:00Z',
  } as FocusSession;
  const today = '2026-12-20';
  expect(scheduleResult(slot, [s], today)).toMatchObject({
    state: 'In progress',
    punctual: true,
    done: false,
  });
  expect(
    scheduleResult({ ...slot, confirmed: true }, [s, s], today, 29),
  ).toMatchObject({ done: true, count: 2, punctual: false });
  expect(
    scheduleResult(
      { ...slot, confirmed: true },
      [
        { ...s, status: 'INVALIDATED' },
        { ...s, scheduleId: null },
      ],
      today,
    ).state,
  ).toBe('Missed');
  expect(
    scheduleResult({ ...slot, originalClock: null }, [s], today).punctual,
  ).toBe(true);
});
