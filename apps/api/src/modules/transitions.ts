import { and, eq, inArray, sql } from 'drizzle-orm';
import {
  GoalStatus,
  transition,
  prompts,
  type Decision,
} from '@execution-os/contracts';
import {
  goals,
  milestones,
  tasks,
  units,
  checklistItems,
  type Database,
} from '../db';
import { HttpError, id } from '../http';
import * as v from 'valibot';

export class Confirmation extends HttpError {
  constructor(public prompt: keyof typeof prompts) {
    super(409, prompts[prompt]);
  }
}

export async function syncBranch(
  tx: Database,
  owner: string,
  params: Record<string, string>,
  next: string | undefined,
  decision: unknown,
  creating = false,
) {
  if (!next) return;
  const goalId = v.parse(id, params.id);
  const choice: Decision | undefined = v.parse(
    v.optional(
      v.picklist(['confirm', 'keep', 'cancelRemaining', 'reopenGoal']),
    ),
    decision,
  );
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${owner}))`);
  const [goal] = await tx
    .select({ id: goals.id, status: goals.status })
    .from(goals)
    .where(and(eq(goals.owner, owner), eq(goals.id, goalId)))
    .for('update');
  if (!goal) throw new HttpError(404, 'Goal not found');
  const steps = await tx
    .select({ id: milestones.id, status: milestones.status })
    .from(milestones)
    .where(and(eq(milestones.owner, owner), eq(milestones.goalId, goalId)));
  const work = await tx
    .select({
      id: tasks.id,
      status: tasks.status,
      milestoneId: tasks.milestoneId,
    })
    .from(tasks)
    .where(and(eq(tasks.owner, owner), eq(tasks.goalId, goalId)));
  const leaves = await tx
    .select({
      id: units.id,
      status: units.status,
      milestoneId: units.milestoneId,
      taskId: units.taskId,
    })
    .from(units)
    .where(and(eq(units.owner, owner), eq(units.goalId, goalId)));
  const pending =
    params.uid && next === 'COMPLETED'
      ? await tx
          .select({ id: checklistItems.id })
          .from(checklistItems)
          .where(
            and(
              eq(checklistItems.owner, owner),
              eq(checklistItems.workingUnitId, v.parse(id, params.uid)),
              eq(checklistItems.completed, false),
            ),
          )
          .limit(1)
      : [];
  const changes = transition(
    { goal, steps, tasks: work, units: leaves },
    params,
    next,
    choice,
    pending.length > 0,
    creating,
  );
  if (changes.prompt) throw new Confirmation(changes.prompt);
  const updatedAt = new Date();
  if (changes.reactivate)
    await tx
      .update(goals)
      .set({ status: GoalStatus.ACTIVE, updatedAt })
      .where(and(eq(goals.id, goalId), eq(goals.owner, owner)));
  const patch = { status: changes.status, updatedAt };
  if (changes.steps.length)
    await tx
      .update(milestones)
      .set(patch)
      .where(
        and(eq(milestones.owner, owner), inArray(milestones.id, changes.steps)),
      );
  if (changes.tasks.length)
    await tx
      .update(tasks)
      .set(patch)
      .where(and(eq(tasks.owner, owner), inArray(tasks.id, changes.tasks)));
  if (changes.units.length) {
    await tx
      .update(units)
      .set({ ...patch, completedAt: null })
      .where(and(eq(units.owner, owner), inArray(units.id, changes.units)));
    await cancelFutureSlots(tx, owner, changes.units);
  }
}

export async function cancelFutureSlots(
  tx: Database,
  owner: string,
  ids: string[],
) {
  await tx.execute(sql`UPDATE execution_os.schedule_slots SET cancelled=true
 WHERE owner=${owner} AND working_unit_id IN (${sql.join(
   ids.map((id) => sql`${id}::uuid`),
   sql`, `,
 )})
 AND NOT confirmed AND NOT EXISTS(SELECT 1 FROM execution_os.focus_sessions f WHERE f.schedule_id=schedule_slots.id AND f.status IN ('RUNNING','PAUSED','COMPLETED'))
 AND (day + coalesce(clock::time, time '23:59:59')) >= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')`);
}
