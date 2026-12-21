import { test, expect } from 'vitest';
import { goalPercent } from '@execution-os/contracts';

test('outcomes measure the gap, including decreasing targets', () => {
  expect(
    goalPercent({ mode: 'numeric', baseline: 5, current: 6.5, target: 8 }, []),
  ).toBe(50);
  expect(
    goalPercent({ mode: 'numeric', baseline: 90, current: 85, target: 70 }, []),
  ).toBe(25);
  expect(
    goalPercent({ mode: 'numeric', baseline: 90, current: 65, target: 70 }, []),
  ).toBe(100);
});
test('weighted progress ignores cancelled sub-goals and distinguishes missing data from zero', () => {
  const m = { mode: 'weighted' } as const;
  expect(goalPercent(m, [])).toBeNull();
  expect(goalPercent(m, [{ status: 'TODO' }])).toBe(0);
  expect(
    goalPercent(m, [
      { status: 'COMPLETED', weight: 3 },
      { status: 'TODO', weight: 1 },
      { status: 'CANCELLED', weight: 6 },
    ]),
  ).toBe(75);
});
