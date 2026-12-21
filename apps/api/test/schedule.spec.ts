import { expect, test } from 'vitest';
import { repeatDays, overlaps } from '@execution-os/contracts';
test('calendar repeats and review offsets', () => {
  expect(repeatDays('2026-01-31', 'Monthly', 3, '')).toEqual([
    '2026-01-31',
    '2026-02-28',
    '2026-03-31',
  ]);
  expect(repeatDays('2026-12-19', 'Weekdays', 2, '')).toEqual([
    '2026-12-21',
    '2026-12-22',
  ]);
  expect(repeatDays('2026-12-19', 'Spaced repetition', 0, '1,3,7,14')).toEqual([
    '2026-12-19',
    '2026-12-21',
    '2026-12-25',
    '2027-01-01',
  ]);
  expect(repeatDays('2026-12-19', 'Spaced repetition', 0, '1,1')).toEqual([]);
});
test('midnight and adjacent slots', () => {
  const a = { day: '2026-12-19', clock: '23:50', minutes: 20 };
  const b = { day: '2026-12-20', clock: '00:09', minutes: 25 };
  expect(overlaps(a, b)).toBe(true);
  expect(overlaps(a, { ...b, clock: '00:10' })).toBe(false);
  expect(overlaps(a, { ...b, clock: null })).toBe(false);
});
