import { expect, test } from 'vitest';
import { transition, readyToComplete } from '@execution-os/contracts';
const path = { mid: 'm', tid: 't', uid: 'u' };
const unit = { milestoneId: 'm', taskId: 't', status: 'TODO', id: 'u' };
const tree = {
  goal: { id: 'g', status: 'ACTIVE' },
  steps: [{ id: 'm', status: 'TODO' }],
  tasks: [{ id: 't', milestoneId: 'm', status: 'TODO' }],
  units: [
    unit,
    { ...unit, id: 'done', status: 'COMPLETED' },
    { ...unit, id: 'other', taskId: 'other' },
  ],
};
test('completion suggestions require completed work and no open work', () => {
  expect(readyToComplete([])).toBe(false);
  expect(readyToComplete([{ status: 'CANCELLED' }])).toBe(false);
  expect(readyToComplete(tree.units)).toBe(false);
  expect(readyToComplete([tree.units[1], { status: 'CANCELLED' }])).toBe(true);
});
test('cancel only open descendants in this task after confirmation', () => {
  const task = { mid: 'm', tid: 't' };
  expect(transition(tree, task, 'CANCELLED').prompt).toBe('cancel');
  expect(transition(tree, task, 'CANCELLED', 'confirm')).toMatchObject({
    units: ['u'],
    status: 'CANCELLED',
    tasks: [],
    steps: [],
  });
});
test('early goal completion requires choosing how to handle open work', () => {
  expect(transition(tree, {}, 'COMPLETED').prompt).toBe('early');
  expect(transition(tree, {}, 'COMPLETED', 'keep').units).toEqual([]);
  expect(transition(tree, {}, 'COMPLETED', 'cancelRemaining')).toMatchObject({
    units: ['u', 'other'],
    steps: ['m'],
    tasks: ['t'],
    status: 'CANCELLED',
  });
});
test('unfinished checklist requires confirmation', () => {
  expect(transition(tree, path, 'COMPLETED', undefined, true).prompt).toBe(
    'checklist',
  );
  expect(
    transition(tree, path, 'COMPLETED', 'confirm', true).prompt,
  ).toBeUndefined();
});
test('reopen completed ancestors only after goal confirmation', () => {
  const completed = { status: 'COMPLETED' };
  const closed = {
    goal: { id: 'g', ...completed },
    steps: [{ id: 'm', ...completed }],
    tasks: [{ id: 't', milestoneId: 'm', ...completed }],
    units: [{ ...unit, ...completed }],
  };
  expect(transition(closed, path, 'TODO').prompt).toBe('reopen');
  expect(transition(closed, path, 'TODO', 'reopenGoal')).toMatchObject({
    reactivate: true,
    status: 'IN_PROGRESS',
    steps: ['m'],
    tasks: ['t'],
  });
  expect(
    transition(
      { ...closed, goal: tree.goal },
      { mid: 'm', tid: 't' },
      'TODO',
      undefined,
      false,
      true,
    ).tasks,
  ).toEqual(['t']);
});
