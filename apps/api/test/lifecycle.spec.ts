import { expect, test } from 'vitest';
import {
  goalLifecycle,
  canFocusGoal,
  canFocusWork,
  scheduleError,
} from '@execution-os/contracts';

test('only due, unarchived scheduled goals activate', () => {
  const today = '2026-12-24';
  const scheduled = { status: 'SCHEDULED', startDate: today };
  expect(goalLifecycle(scheduled, today)).toEqual({ status: 'ACTIVE' });
  expect(goalLifecycle(scheduled, '2026-12-23')).toEqual({});
  expect(goalLifecycle({ ...scheduled, archivedAt: today }, today)).toEqual({});
  for (const status of ['DRAFT', 'ON_HOLD', 'COMPLETED', 'CANCELLED']) {
    expect(goalLifecycle({ status, startDate: today }, today)).toEqual({});
    expect(canFocusGoal({ status })).toBe(false);
  }
});
test('archiving blocks focus without changing the underlying status', () => {
  const archived = { status: 'ACTIVE', archivedAt: '2026-12-24' };
  expect(goalLifecycle(archived)).toEqual({});
  expect(canFocusGoal(archived)).toBe(false);
  expect(canFocusGoal({ ...archived, archivedAt: null })).toBe(true);
  expect(
    goalLifecycle({ status: 'ARCHIVED', updatedAt: '2026-12-01' }),
  ).toEqual({ status: 'ON_HOLD', archivedAt: '2026-12-01' });
  for (const status of ['TODO', 'IN_PROGRESS']) {
    expect(canFocusWork({ status })).toBe(true);
    expect(canFocusWork({ status, archivedAt: '2026-12-24' })).toBe(false);
  }
  for (const status of ['ON_HOLD', 'COMPLETED', 'CANCELLED'])
    expect(canFocusWork({ status })).toBe(false);
});
test('scheduled goals require a valid start no later than the target', () => {
  expect(scheduleError('SCHEDULED')).toBeTruthy();
  expect(scheduleError('SCHEDULED', '2026-02-30')).toBeTruthy();
  expect(scheduleError('SCHEDULED', '2026-12-24', '2026-12-23')).toBeTruthy();
  expect(
    scheduleError('SCHEDULED', '2026-12-24', '2026-12-24'),
  ).toBeUndefined();
  expect(scheduleError('DRAFT')).toBeUndefined();
});
