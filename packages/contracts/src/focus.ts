export type FocusAction = 'pause' | 'resume' | 'complete' | 'cancel';

export interface ChecklistItem {
  id: string;
  workingUnitId: string;
  title: string;
  completed: boolean;
}

export interface FocusSession {
  scheduleId?: string | null;
  mode?: 'pomodoro' | 'countdown' | 'stopwatch';
  rest?: { startedAt: string; endedAt: string } | null;
  checklistItemId?: string | null;
  checklistTitle?: string | null;
  pauses?: { startedAt: string; endedAt: string | null; reason: string }[];
  id: string;
  goalId: string;
  workingUnitId?: string | null;
  task: string;
  status: 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'CANCELLED' | 'INVALIDATED';
  note?: string;
  plannedSeconds: number;
  startedAt: string;
  resumedAt: string | null;
  endedAt: string | null;
  elapsedMs: number;
  revision: number;
}

export interface FocusSnapshot {
  fullCount?: number;
  now: string;
  active: FocusSession | null;
  unitTotals: Record<string, { count: number; elapsedMs: number }>;
  history: FocusSession[];
}
