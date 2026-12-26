import { GoalOverview, label, completion } from './GoalOverview';
import { GoalSummary } from './GoalSummary';
import { finished, readyToComplete } from '@execution-os/contracts';
import { useWorkTransition } from './useTransition';
import { Form, FormActions } from '@execution-os/design-system';
import { focusApi } from './services/apis/focus.api';
import { WorkingUnits, type UnitFocus } from './WorkingUnits';
import { useEffect, useState } from 'react';
import {
  GoalStatus,
  canFocusGoal,
  canFocusWork,
  cycleToday,
  scheduleError,
  MilestoneStatus,
  type Goal,
  type Task,
  TaskPriority,
  TaskStatus,
} from '@execution-os/contracts';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Field,
  Heading,
  Input,
  Select,
  Text,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@execution-os/design-system';
import {
  goalsApi,
  type Step,
  type Draft,
} from './services/apis/goals/goals.api';
import styles from './App.module.scss';

type Editor = {
  parent?: string;
  mid?: string;
  record?: Goal | Step | Task;
  outcome?: boolean;
  remove?: boolean;
};
function GoalFields({ goal }: { goal?: Goal }) {
  const m = goal?.measure;
  const [mode, setMode] = useState(m?.mode ?? 'none');
  return (
    <>
      <Field label="Measure progress">
        <Select
          name="mode"
          value={mode}
          onValueChange={(value) => setMode(value as typeof mode)}
          options={[
            { value: 'none', label: 'Not set' },
            { value: 'numeric', label: 'Numeric outcome' },
            { value: 'weighted', label: 'Weighted sub-goals' },
            { value: 'manual', label: 'Manual percentage' },
          ]}
        />
      </Field>
      {mode === 'manual' && (
        <Field label="Progress (%)">
          <Input
            type="number"
            required
            name="percent"
            min={0}
            max={100}
            defaultValue={m?.mode === 'manual' ? m.percent : 0}
          />
        </Field>
      )}
      {mode === 'numeric' &&
        (['baseline', 'current', 'target'] as const).map((k) => (
          <Field key={k} label={k}>
            <Input
              required
              type="number"
              name={k}
              step="any"
              defaultValue={m?.mode === 'numeric' ? m[k] : undefined}
            />
          </Field>
        ))}
    </>
  );
}

function GoalStatusField({ goal }: { goal?: Goal }) {
  const [status, setStatus] = useState<string>(
    goal?.status ?? GoalStatus.ACTIVE,
  );
  return (
    <>
      <Field label="Status">
        <Select
          name="status"
          value={status}
          onValueChange={setStatus}
          options={Object.values(GoalStatus).map((value) => ({
            value,
            label: label(value),
          }))}
        />
      </Field>
      {status === GoalStatus.SCHEDULED && (
        <Field label="Start date">
          <Input
            type="date"
            name="startDate"
            required
            defaultValue={goal?.startDate ?? ''}
          />
        </Field>
      )}
    </>
  );
}
export function Plan({
  selected,
  subGoal,
}: {
  selected?: string;
  subGoal?: string;
}) {
  const { run, confirmation } = useWorkTransition();
  const {
    data,
    isLoading: loading,
    isError: failed,
  } = goalsApi.useListGoalsQuery();
  const archive =
    selected === 'archive' ||
    !!data?.data.find((g) => g.id === selected)?.archivedAt;
  const list = (data?.data ?? []).filter(
    (g) => Boolean(g.archivedAt) === archive,
  );
  const goal = list.find((g) => g.id === selected);
  const tabs = ['overview', 'sub-goals', 'outcomes', 'insights'];
  const tab = !subGoal
    ? 'overview'
    : tabs.includes(subGoal)
      ? subGoal
      : 'sub-goals';
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  function expandAll(value: boolean) {
    const next: Record<string, boolean> = {};
    for (const step of steps) {
      next[step.id] = value;
      for (const task of step.tasks ?? []) next[task.id] = value;
    }
    setExpanded(next);
  }
  function branch(id: string, defaultOpen: boolean) {
    return {
      open: expanded[id] ?? defaultOpen,
      onToggle: (e: React.SyntheticEvent<HTMLDetailsElement>) => {
        const open = e.currentTarget.open;
        if (open !== (expanded[id] ?? defaultOpen))
          setExpanded((prev) => ({ ...prev, [id]: open }));
      },
    };
  }
  const [search, find] = useState('');
  useEffect(() => {
    find('');
    setExpanded({});
  }, [selected, subGoal]);

  const select = (id: string) => {
    location.hash = id ? '/goals/' + id : '/goals';
  };
  const snapshot = focusApi.useSnapshotQuery(undefined);
  const active = snapshot.data?.active;
  const locked = !!active && active.goalId === goal?.id;
  const focus: UnitFocus = {
    totals: snapshot.data?.unitTotals,
    activeId: active?.workingUnitId,
    start:
      goal &&
      canFocusGoal(goal) &&
      snapshot.data &&
      !active &&
      !snapshot.isError
        ? (unit) =>
            window.dispatchEvent(
              new CustomEvent('focus-unit', {
                detail: { goalId: goal.id, id: unit.id, title: unit.title },
              }),
            )
        : undefined,
  };
  const [editor, open] = useState<Editor>();
  const [advanced, showAdvanced] = useState(false);
  const [error, setError] = useState('');
  const [write, mutation] = goalsApi.useWriteMutation();
  const query = goalsApi.usePlanQuery(goal?.id ?? '', {
    skip: !goal,
    pollingInterval: 60000,
  });
  const steps = query.currentData?.data ?? [];
  const loaded = steps.some((m) => m.id === subGoal);
  useEffect(() => {
    if (loaded && subGoal) {
      const node = document.getElementById('subgoal-' + subGoal);
      node?.scrollIntoView({ block: 'center' });
      node?.querySelector('summary')?.focus({ preventScroll: true });
    }
  }, [loaded, subGoal]);
  const counted = steps.filter((m) => m.status !== 'CANCELLED');
  const done = counted.filter((m) => m.status === 'COMPLETED').length;
  const needle = search.trim().toLocaleLowerCase();
  const matches = (title: string) => title.toLocaleLowerCase().includes(needle);
  const filtered = steps
    .map((m) =>
      matches(m.title)
        ? m
        : {
            ...m,
            tasks: m.tasks?.filter(
              (t) =>
                matches(t.title) ||
                t.workingUnits?.some((matchesUnit) =>
                  matches(matchesUnit.title),
                ),
            ),
          },
    )
    .filter((m) => matches(m.title) || m.tasks?.length);
  const item = editor?.record;
  const parent = editor?.parent;
  const mid = editor?.mid;
  const task = mid ? (item as Task | undefined) : undefined;
  const date = parent
    ? (item as Step | undefined)?.dueDate
    : (item as Goal | undefined)?.targetDate;
  const action = editor?.remove ? 'Delete' : item ? 'Edit' : 'Add';
  const noun = mid ? 'task' : parent ? 'sub-goal' : 'goal';
  const [updateGoal, update] = goalsApi.useUpdateGoalMutation();
  const busy = mutation.isLoading || update.isLoading;
  function close() {
    showAdvanced(false);
    open(undefined);
    setError('');
  }
  async function save(form: FormData) {
    if (!editor || busy) return;
    setError('');
    const title = String(form.get('title') ?? '').trim();
    if (!editor.remove && !editor.outcome && !title) {
      setError('Enter a title.');
      return;
    }
    const value = form.get('date');
    const deadline = value ? new Date(String(value)).toISOString() : null;
    const mode = form.get('mode');
    const measure: Goal['measure'] =
      mode === 'numeric'
        ? {
            mode,
            baseline: Number(form.get('baseline')),
            target: Number(form.get('target')),
            current: Number(form.get('current')),
          }
        : mode === 'manual'
          ? { mode, percent: Number(form.get('percent')) }
          : mode === 'weighted'
            ? { mode }
            : null;
    if (measure?.mode === 'numeric' && measure.baseline === measure.target) {
      setError('Target must differ from baseline.');
      return;
    }
    if (editor.outcome && item) {
      const result = await updateGoal({ id: item.id, measure });
      if (result.error) setError('Could not save the outcome. Please retry.');
      else close();
      return;
    }
    const body: Draft | undefined = editor.remove
      ? undefined
      : {
          ...(item
            ? {
                archivedAt: form.has('archive')
                  ? (item.archivedAt ?? new Date().toISOString())
                  : null,
              }
            : {}),
          title,
          description: String(form.get('description')).trim(),
          status: form.get('status') as Draft['status'],
          ...(mid
            ? {
                dueDate: deadline,
                priority: form.get('priority') as TaskPriority,
                estimatedSessions: form.get('estimate')
                  ? Number(form.get('estimate'))
                  : null,
              }
            : parent
              ? {
                  dueDate: deadline,
                  position: Number(form.get('position')),
                  weight: Number(form.get('weight')),
                }
              : {
                  startDate: form.has('startDate')
                    ? String(form.get('startDate'))
                    : ((item as Goal | undefined)?.startDate ?? null),
                  targetDate: deadline,
                  area: String(form.get('area')).trim(),
                  measure,
                }),
        };
    try {
      const result = await run((decision) =>
        write({ decision, goalId: parent, mid, id: item?.id, body }).unwrap(),
      );
      if (!result) return;
      if (!parent && !editor.remove && !item) select(result.data.id);
      if (parent && !editor.remove && !item) {
        find('');

        if (mid) {
          setExpanded((prev) => ({
            ...prev,
            [mid]: true,
            [result.data.id]: true,
          }));
        } else {
          location.hash = '/goals/' + parent + '/' + result.data.id;
        }
      }
      if (!parent && editor.remove) select('');
      close();
    } catch (e) {
      setError(
        (e as { status?: number }).status === 409
          ? editor.remove
            ? 'This item has focus sessions. Archive it instead.'
            : 'Finish the active session before changing this status.'
          : 'Could not save. Check your connection and retry.',
      );
    }
  }
  return (
    <div className={styles.goalLayout}>
      {loading ? (
        <Text role="status">Loading goals…</Text>
      ) : failed ? (
        <Alert variant="warning">Could not refresh goals.</Alert>
      ) : (
        !goal && (
          <>
            {selected && !archive && (
              <Alert variant="warning">
                Goal not found. Choose another goal.
              </Alert>
            )}
            <GoalOverview
              key={String(archive)}
              list={list}
              archive={archive}
              add={() => open({})}
              change={() => select(archive ? '' : 'archive')}
            />
          </>
        )
      )}
      {goal && (
        <div className={styles.goalDetail} key={goal.id}>
          <div className={styles.cardHeader}>
            <Button variant="secondary" onClick={() => select('')}>
              Back to goals
            </Button>
            {archive && (
              <Button variant="secondary" onClick={() => select('archive')}>
                Archived goals
              </Button>
            )}
          </div>
          <Card surface="frost">
            <div className={styles.cardHeader}>
              <div>
                <Text tone="secondary">
                  {[
                    goal.area,
                    label(goal.status),
                    goal.archivedAt ? 'Archived' : null,
                    goal.status === 'SCHEDULED' ? goal.startDate : null,
                    canFocusGoal(goal) &&
                    goal.targetDate &&
                    goal.targetDate.slice(0, 10) < cycleToday()
                      ? 'Overdue'
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
                <Heading as="h2" size="lg">
                  {goal.title}
                </Heading>
              </div>
              <div className={styles.actions}>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={locked}
                  onClick={() => open({ record: goal })}
                >
                  Edit goal
                </Button>
              </div>
            </div>
            {tab === 'overview' && goal.description && (
              <Text>{goal.description}</Text>
            )}
            {tab === 'overview' && goal.targetDate && (
              <Text tone="secondary">
                Target · {goal.targetDate.slice(0, 10)}
              </Text>
            )}
            <div
              className={styles.goalTabs}
              role="group"
              aria-label="Goal sections"
            >
              {tabs.map((t) => (
                <a
                  key={t}
                  className={styles.goalTab}
                  aria-label={t === 'insights' ? 'Goal insights' : undefined}
                  aria-current={tab === t ? 'page' : undefined}
                  href={
                    '#/goals/' + goal.id + (t === 'overview' ? '' : '/' + t)
                  }
                >
                  {t[0].toUpperCase() + t.slice(1)}
                </a>
              ))}
            </div>
          </Card>
          {tab !== 'sub-goals' ? (
            query.isError ? (
              <Alert variant="warning">Could not load this plan.</Alert>
            ) : query.currentData ? (
              <GoalSummary
                tab={tab}
                goal={goal}
                steps={steps}
                totals={focus.totals}
                locked={locked}
                edit={() => open({ record: goal, outcome: true })}
                add={() => open({ parent: goal.id })}
              />
            ) : (
              <Text role="status">Loading plan…</Text>
            )
          ) : (
            <Card surface="frost">
              <div className={styles.cardHeader}>
                <Heading as="h3" size="md">
                  Sub-goals
                </Heading>
                <Button size="sm" onClick={() => open({ parent: goal.id })}>
                  Add sub-goal
                </Button>
              </div>
              {query.isError ? (
                <Alert variant="warning">Could not load sub-goals.</Alert>
              ) : !query.currentData ? (
                <Text role="status">Loading plan…</Text>
              ) : steps.length ? (
                <>
                  <Text>
                    {counted.length
                      ? done + ' / ' + counted.length + ' completed'
                      : 'No active sub-goals'}
                  </Text>
                  {!finished(goal.status) && readyToComplete(steps) && (
                    <Text size="sm">
                      Ready for review. Edit the goal to confirm completion.
                    </Text>
                  )}
                  {!!counted.length && (
                    <progress
                      aria-label="Sub-goal progress"
                      value={done}
                      max={counted.length || 1}
                      style={{ width: '100%' }}
                    />
                  )}
                </>
              ) : (
                <Text tone="secondary">No sub-goals yet.</Text>
              )}
              {!!steps.length && (
                <div className={styles.treeTools}>
                  <Input
                    type="search"
                    aria-label="Search work"
                    placeholder="Find a sub-goal, task or unit"
                    value={search}
                    onChange={(e) => {
                      find(e.target.value);
                      if (e.target.value) expandAll(true);
                      else setExpanded({});
                    }}
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => expandAll(true)}
                  >
                    Expand all
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => expandAll(false)}
                  >
                    Collapse all
                  </Button>
                </div>
              )}
              {steps.length > 0 && !filtered.length && (
                <Text>No matching work.</Text>
              )}
              {filtered.map((m) => (
                <details
                  id={'subgoal-' + m.id}
                  key={m.id}
                  {...branch(
                    m.id,
                    !!needle ||
                      m.id === subGoal ||
                      (subGoal === 'sub-goals' && steps.length === 1),
                  )}
                  className={styles.branch}
                >
                  <summary>
                    <strong>{m.title}</strong> · {label(m.status)}
                    {m.archivedAt && ' · Archived'} · {m.tasks?.length ?? 0}{' '}
                    tasks
                  </summary>
                  {!finished(m.status) && readyToComplete(m.tasks ?? []) && (
                    <Text size="sm">
                      Ready for review. Edit the sub-goal to confirm completion.
                    </Text>
                  )}
                  <div data-fg="row" className={styles.milestone}>
                    <div>
                      {m.description && <p>{m.description}</p>}
                      <Text tone="secondary">
                        {m.dueDate
                          ? 'Due · ' + m.dueDate.slice(0, 10)
                          : 'No due date'}
                      </Text>
                    </div>
                    <div className={styles.actions}>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => open({ parent: goal.id, record: m })}
                      >
                        Edit
                      </Button>
                    </div>
                  </div>
                  <div className={styles.tasks}>
                    <div className={styles.cardHeader}>
                      <Text size="sm">Tasks · {m.tasks?.length ?? 0}</Text>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => open({ parent: goal.id, mid: m.id })}
                      >
                        Add task
                      </Button>
                    </div>
                    {m.tasks?.map((t) => (
                      <details
                        key={t.id}
                        className={styles.taskBranch}
                        {...branch(t.id, !!needle || m.tasks?.length === 1)}
                      >
                        <summary>
                          <strong>{t.title}</strong> · {label(t.status)}
                          {t.archivedAt && ' · Archived'} ·{' '}
                          {completion(t.workingUnits ?? []).display} units
                        </summary>
                        {!finished(t.status) &&
                          readyToComplete(t.workingUnits ?? []) && (
                            <Text size="sm">
                              Ready for review. Edit the task to confirm
                              completion.
                            </Text>
                          )}
                        <div className={styles.task}>
                          {t.description && <Text>{t.description}</Text>}
                          <Text size="sm" tone="secondary">
                            {[
                              label(t.priority) + ' priority',
                              t.estimatedSessions
                                ? t.estimatedSessions + ' focus sessions'
                                : null,
                              t.dueDate?.slice(0, 10),
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </Text>
                          <div className={styles.actions}>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() =>
                                open({ parent: goal.id, mid: m.id, record: t })
                              }
                            >
                              Edit task
                            </Button>
                          </div>
                          <WorkingUnits
                            focus={
                              canFocusWork(m) && canFocusWork(t)
                                ? focus
                                : { ...focus, start: undefined }
                            }
                            goalId={goal.id}
                            mid={m.id}
                            tid={t.id}
                            units={t.workingUnits ?? []}
                          />
                        </div>
                      </details>
                    ))}
                  </div>
                </details>
              ))}
            </Card>
          )}
        </div>
      )}
      <Dialog
        open={!!editor}
        onOpenChange={(v) => {
          if (!v && !busy) close();
        }}
      >
        {editor && (
          <DialogContent>
            <DialogTitle>
              {editor.outcome ? 'Update outcome' : action + ' ' + noun}
            </DialogTitle>
            <DialogDescription>
              {editor.outcome
                ? item?.title
                : editor.remove
                  ? 'Delete “' +
                    item?.title +
                    '”' +
                    (mid
                      ? ' and its working units?'
                      : parent
                        ? ' and all its tasks and working units?'
                        : ' and all its sub-goals, tasks and working units?') +
                    ' This cannot be undone.'
                  : mid
                    ? 'Add work to ' +
                      steps.find((s) => s.id === mid)?.title +
                      '.'
                    : parent
                      ? 'Part of ' + goal?.title + '.'
                      : item
                        ? 'Update the goal and its outcome.'
                        : 'Start with a title, area and optional target date.'}
            </DialogDescription>
            <Form
              check={checkMeasure}
              className={styles.form}
              onSubmit={(e) => {
                e.preventDefault();
                void save(new FormData(e.currentTarget));
              }}
            >
              {editor.outcome && <GoalFields goal={item as Goal} />}
              {!editor.outcome && !editor.remove && (
                <>
                  <Field label="Title">
                    <Input
                      name="title"
                      required
                      maxLength={200}
                      defaultValue={item?.title}
                    />
                  </Field>
                  {!parent && (
                    <Field label="Area">
                      <Input
                        name="area"
                        maxLength={200}
                        required
                        defaultValue={
                          (item as Goal | undefined)?.area ?? 'Personal'
                        }
                      />
                    </Field>
                  )}
                  <Field label={parent ? 'Due date' : 'Target date'}>
                    <Input
                      name="date"
                      type="date"
                      defaultValue={date?.slice(0, 10)}
                    />
                  </Field>

                  {!advanced && !item && !parent && (
                    <Button
                      type="button"
                      variant="secondary"
                      aria-expanded={advanced}
                      onClick={() => showAdvanced(true)}
                    >
                      More options
                    </Button>
                  )}
                  <div hidden={!parent && !item && !advanced}>
                    <div className={styles.optionalFields}>
                      {!parent && (
                        <GoalFields goal={item as Goal | undefined} />
                      )}
                      <Field label="Description">
                        <Input
                          name="description"
                          maxLength={4000}
                          defaultValue={item?.description ?? ''}
                        />
                      </Field>
                      {parent && !mid && (
                        <Field label="Relative weight">
                          <Input
                            type="number"
                            required
                            min={1}
                            max={10000}
                            name="weight"
                            defaultValue={
                              (item as Step | undefined)?.weight ?? 1
                            }
                          />
                        </Field>
                      )}
                      {parent ? (
                        <Field label="Status">
                          <Select
                            name="status"
                            defaultValue={item?.status ?? 'TODO'}
                            options={Object.values(
                              mid ? TaskStatus : MilestoneStatus,
                            ).map((value) => ({ value, label: label(value) }))}
                          />
                        </Field>
                      ) : (
                        <GoalStatusField goal={item as Goal | undefined} />
                      )}
                      {item && (
                        <label>
                          <Checkbox
                            name="archive"
                            defaultChecked={!!item.archivedAt}
                          />{' '}
                          Archived
                        </label>
                      )}
                      {mid && (
                        <>
                          <Field label="Priority">
                            <Select
                              name="priority"
                              defaultValue={
                                task?.priority ?? TaskPriority.MEDIUM
                              }
                              options={Object.values(TaskPriority).map(
                                (value) => ({
                                  value,
                                  label: label(value),
                                }),
                              )}
                            />
                          </Field>
                          <Field label="Estimated focus sessions">
                            <Input
                              type="number"
                              min={1}
                              max={99999}
                              name="estimate"
                              defaultValue={task?.estimatedSessions ?? ''}
                            />
                          </Field>
                        </>
                      )}
                      {parent && !mid && (
                        <Field label="Order">
                          <Input
                            name="position"
                            type="number"
                            min={0}
                            max={99999}
                            required
                            defaultValue={
                              (item as Step)?.position ??
                              (steps.at(-1)?.position ?? 0) + 1
                            }
                          />
                        </Field>
                      )}
                    </div>
                  </div>
                </>
              )}
              {error && <Alert variant="danger">{error}</Alert>}
              <FormActions>
                {item && !editor.outcome && !editor.remove && (
                  <Button
                    variant="danger"
                    disabled={locked || busy}
                    type="button"
                    onClick={() => open({ ...editor, remove: true })}
                  >
                    Delete {noun}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="secondary"
                  disabled={busy}
                  onClick={close}
                >
                  Cancel
                </Button>
                <Button
                  disabled={busy}
                  variant={editor.remove ? 'danger' : 'primary'}
                >
                  {editor.remove ? 'Confirm deletion' : 'Save'}
                </Button>
              </FormActions>
            </Form>
          </DialogContent>
        )}
      </Dialog>
      {confirmation}
    </div>
  );
}

function checkMeasure(input: HTMLInputElement, form: HTMLFormElement) {
  if (input.name === 'startDate') {
    const target = form.elements.namedItem('date');
    return scheduleError(
      'SCHEDULED',
      input.value,
      target instanceof HTMLInputElement ? target.value : null,
    );
  }
  const base = form.elements.namedItem('baseline');
  if (
    input.name === 'target' &&
    base instanceof HTMLInputElement &&
    base.valueAsNumber === input.valueAsNumber
  )
    return 'Target must differ from the baseline.';
}
