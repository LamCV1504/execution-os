export type WorkNode = { id: string; status: string };
export type WorkTree = {
  goal: WorkNode;
  steps: WorkNode[];
  tasks: (WorkNode & { milestoneId: string })[];
  units: (WorkNode & { milestoneId: string; taskId: string })[];
};
export type WorkPath = { mid?: string; tid?: string; uid?: string };
export type Decision = 'confirm' | 'keep' | 'cancelRemaining' | 'reopenGoal';
export const prompts = {
  cancel:
    'Cancel this branch and all unfinished work under it? Completed work and focus history will be kept.',
  checklist:
    'Some checklist steps are unfinished. Complete this working unit anyway?',
  reopen:
    'The goal is complete. Reactivate it and reopen the completed parents of this work?',
  early:
    'This goal still has unfinished work. What should happen to it when you complete the goal?',
};
export type Prompt = keyof typeof prompts;
export const finished = (s: string) => s === 'COMPLETED' || s === 'CANCELLED';
export function readyToComplete(rows: { status: string }[]) {
  return (
    rows.some((r) => r.status === 'COMPLETED') &&
    rows.every((r) => finished(r.status))
  );
}

// Only related records are returned. The caller writes the requested record itself.
export function transition(
  tree: WorkTree,
  path: WorkPath,
  next: string,
  choice?: Decision,
  unfinishedChecklist = false,
  creating = false,
) {
  const { mid, tid, uid } = path;
  const step = tree.steps.find((m) => m.id === mid);
  const task = tree.tasks.find((t) => t.id === tid && t.milestoneId === mid);
  const unit = tree.units.find(
    (u) => u.id === uid && u.taskId === tid && u.milestoneId === mid,
  );
  const current = uid ? unit : tid ? task : mid ? step : tree.goal;
  const changes: {
    prompt?: Prompt;
    reactivate?: boolean;
    status?: 'CANCELLED' | 'IN_PROGRESS';
    steps: string[];
    tasks: string[];
    units: string[];
  } = { steps: [], tasks: [], units: [] };
  if (!creating && (!current || current.status === next)) return changes;
  if (creating && finished(next)) return changes;
  if (
    next === 'COMPLETED' &&
    uid &&
    unfinishedChecklist &&
    choice !== 'confirm'
  )
    return { ...changes, prompt: 'checklist' as const };
  if (next === 'CANCELLED' && choice !== 'confirm')
    return { ...changes, prompt: 'cancel' as const };
  if (next === 'CANCELLED' || (!mid && next === 'COMPLETED')) {
    const open = (r: WorkNode) => !finished(r.status);
    const steps = mid ? [] : tree.steps.filter(open).map((m) => m.id);
    const tasks = tid
      ? []
      : tree.tasks
          .filter((t) => open(t) && (!mid || t.milestoneId === mid))
          .map((t) => t.id);
    const units = uid
      ? []
      : tree.units
          .filter(
            (u) =>
              open(u) &&
              (!mid || u.milestoneId === mid) &&
              (!tid || u.taskId === tid),
          )
          .map((u) => u.id);
    if (next === 'COMPLETED') {
      if (choice === 'keep' || !(steps.length + tasks.length + units.length))
        return changes;
      if (choice !== 'cancelRemaining')
        return { ...changes, prompt: 'early' as const };
    }
    return { ...changes, status: 'CANCELLED' as const, steps, tasks, units };
  }
  if (!finished(next) && (creating || finished(current!.status))) {
    if ((mid || creating) && tree.goal.status === 'COMPLETED') {
      if (choice !== 'reopenGoal')
        return { ...changes, prompt: 'reopen' as const };
      changes.reactivate = true;
    }
    changes.status = 'IN_PROGRESS';
    if ((tid || creating) && step?.status === 'COMPLETED')
      changes.steps.push(step.id);
    if ((uid || creating) && task?.status === 'COMPLETED')
      changes.tasks.push(task.id);
  }
  return changes;
}
