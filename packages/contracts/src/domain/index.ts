export type ID = string;

export type ISODateString = string;

export enum GoalStatus {
  ACTIVE = 'ACTIVE',
  ON_HOLD = 'ON_HOLD',
  COMPLETED = 'COMPLETED',
  DRAFT = 'DRAFT',
  SCHEDULED = 'SCHEDULED',
  CANCELLED = 'CANCELLED',
}

export enum MilestoneStatus {
  TODO = 'TODO',
  IN_PROGRESS = 'IN_PROGRESS',
  ON_HOLD = 'ON_HOLD',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export enum TaskStatus {
  TODO = 'TODO',
  IN_PROGRESS = 'IN_PROGRESS',
  ON_HOLD = 'ON_HOLD',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export enum TaskPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  URGENT = 'URGENT',
}

export enum WorkingUnitStatus {
  TODO = 'TODO',
  IN_PROGRESS = 'IN_PROGRESS',
  ON_HOLD = 'ON_HOLD',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export type GoalMeasure =
  | { mode: 'numeric'; baseline: number; current: number; target: number }
  | { mode: 'manual'; percent: number }
  | { mode: 'weighted' };

export function goalPercent(
  measure: GoalMeasure | null | undefined,
  steps: { status: string; weight?: number }[],
) {
  if (!measure) return null;
  if (measure.mode === 'manual') return measure.percent;
  if (measure.mode === 'numeric') {
    const range = measure.target - measure.baseline;
    return range
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round((100 * (measure.current - measure.baseline)) / range),
          ),
        )
      : null;
  }
  const included = steps.filter((step) => step.status !== 'CANCELLED');
  const sum = (list: typeof included) =>
    list.reduce((n, step) => n + (step.weight ?? 1), 0);
  const total = sum(included);
  return total
    ? Math.round(
        (100 * sum(included.filter((step) => step.status === 'COMPLETED'))) /
          total,
      )
    : null;
}

export interface Goal {
  archivedAt?: ISODateString | null;
  area?: string;
  measure?: GoalMeasure | null;
  id: ID;
  title: string;
  description?: string;

  status: GoalStatus;
  startDate?: string | null;

  targetDate?: ISODateString;

  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface Milestone {
  archivedAt?: ISODateString | null;
  weight?: number;
  id: ID;
  goalId: ID;

  title: string;
  description?: string;

  status: MilestoneStatus;

  dueDate?: ISODateString;

  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface Task {
  archivedAt?: ISODateString | null;
  id: ID;
  milestoneId: ID;

  title: string;
  description?: string;

  status: TaskStatus;
  priority: TaskPriority;

  /**
   * Estimated number of focus sessions needed for the task.
   * This is planning data, not progress.
   */
  estimatedSessions?: number;

  dueDate?: ISODateString;

  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface WorkingUnit {
  archivedAt?: ISODateString | null;
  id: ID;
  taskId: ID;

  title: string;
  description?: string;

  status: WorkingUnitStatus;

  /**
   * Optional calendar scheduling information.
   * Execution happens through FocusSession.
   */
  scheduledAt?: ISODateString;

  /**
   * Rough planning estimate.
   * Usually 1 for a Pomodoro-sized unit.
   */
  estimatedSessions: number;

  completedAt?: ISODateString;

  createdAt: ISODateString;
  updatedAt: ISODateString;
}
