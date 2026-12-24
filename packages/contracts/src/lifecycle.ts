import { GoalStatus } from './domain/index.js';
import { cycleToday } from './cycles.js';

export function goalLifecycle(
  goal: {
    status: string;
    startDate?: string | null;
    archivedAt?: unknown;
    updatedAt?: string;
  },
  today = cycleToday(),
) {
  if (goal.status === 'ARCHIVED')
    return {
      status: GoalStatus.ON_HOLD,
      archivedAt: goal.updatedAt || new Date().toISOString(),
    };
  if (
    goal.status === GoalStatus.SCHEDULED &&
    !goal.archivedAt &&
    goal.startDate &&
    goal.startDate <= today
  )
    return { status: GoalStatus.ACTIVE };
  return {};
}

export function canFocusGoal(goal: {
  status: string;
  archivedAt?: unknown;
  startDate?: string | null;
}) {
  return (
    !goal.archivedAt &&
    (goalLifecycle(goal).status ?? goal.status) === GoalStatus.ACTIVE
  );
}

export function canFocusWork(work: { status: string; archivedAt?: unknown }) {
  return (
    !work.archivedAt &&
    (work.status === 'TODO' || work.status === 'IN_PROGRESS')
  );
}

export function scheduleError(
  status: string,
  start?: string | null,
  target?: string | null,
) {
  if (status !== GoalStatus.SCHEDULED) return undefined;
  if (
    !start ||
    !/^\d{4}-\d{2}-\d{2}$/.test(start) ||
    !Number.isFinite(Date.parse(start)) ||
    new Date(start).toISOString().slice(0, 10) !== start
  )
    return 'Choose a start date for a scheduled goal.';
  if (target && target.slice(0, 10) < start)
    return 'Target date must be on or after the start date.';
  return undefined;
}
