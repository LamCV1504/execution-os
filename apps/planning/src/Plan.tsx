import { WorkingUnits, type UnitFocus } from './WorkingUnits';
import { useState } from 'react';
import {
  GoalStatus,
  goalPercent,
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
  remove?: boolean;
};
function GoalFields({ goal }: { goal?: Goal }) {
  const m = goal?.measure;
  const [mode, setMode] = useState(m?.mode ?? '');
  return (
    <>
      <Field label="Area">
        <Input
          name="area"
          maxLength={200}
          required
          defaultValue={goal?.area ?? 'Personal'}
        />
      </Field>
      <Field label="Measure progress">
        <select
          name="mode"
          value={mode}
          onChange={(e) => setMode(e.target.value as typeof mode)}
        >
          <option value="">Not set</option>
          <option value="numeric">Numeric outcome</option>
          <option value="weighted">Weighted sub-goals</option>
          <option value="manual">Manual percentage</option>
        </select>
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
type Props = {
  focus: UnitFocus;
  list: Goal[];
  goal?: Goal;
  select: (id: string) => void;
  locked?: boolean;
  loading: boolean;
  failed: boolean;
};
const label = (value: string) => value.toLowerCase().replaceAll('_', ' ');
export function Plan({
  focus,
  list,
  goal,
  select,
  locked,
  loading,
  failed,
}: Props) {
  const [editor, open] = useState<Editor>();
  const [error, setError] = useState('');
  const [write, mutation] = goalsApi.useWriteMutation();
  const query = goalsApi.usePlanQuery(goal?.id ?? '', {
    skip: !goal,
    pollingInterval: 60000,
  });
  const steps = query.currentData?.data ?? [];
  const counted = steps.filter((m) => m.status !== 'CANCELLED');
  const done = counted.filter((m) => m.status === 'COMPLETED').length;
  const item = editor?.record;
  const parent = editor?.parent;
  const mid = editor?.mid;
  const task = mid ? (item as Task | undefined) : undefined;
  const date = parent
    ? (item as Step | undefined)?.dueDate
    : (item as Goal | undefined)?.targetDate;
  const action = editor?.remove ? 'Delete' : item ? 'Edit' : 'Add';
  const noun = mid ? 'task' : parent ? 'sub-goal' : 'goal';
  const busy = mutation.isLoading;
  function close() {
    open(undefined);
    setError('');
  }
  async function save(form: FormData) {
    if (!editor || busy) return;
    setError('');
    const title = String(form.get('title') ?? '').trim();
    if (!editor.remove && !title) {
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
    const body: Draft | undefined = editor.remove
      ? undefined
      : {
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
                  targetDate: deadline,
                  area: String(form.get('area')).trim(),
                  measure,
                }),
        };
    try {
      const result = await write({
        goalId: parent,
        mid,
        id: item?.id,
        body,
      }).unwrap();
      if (!parent && !item) select(result.data.id);
      if (!parent && editor.remove) select('');
      close();
    } catch (e) {
      setError(
        (e as { status?: number }).status === 409
          ? 'This goal has focus sessions. Archive it instead.'
          : 'Could not save. Check your connection and retry.',
      );
    }
  }
  return (
    <Card surface="frost">
      <div className={styles.cardHeader}>
        <Heading as="h2" size="md">
          Goals
        </Heading>
        <Button disabled={locked} onClick={() => open({})}>
          Add goal
        </Button>
      </div>
      {loading ? (
        <Text role="status">Loading goals…</Text>
      ) : failed ? (
        <Alert variant="warning">Could not refresh goals.</Alert>
      ) : !goal ? (
        <Text>Add your first goal to plan sub-goals.</Text>
      ) : null}
      {goal && (
        <div className={styles.form}>
          <Field label="Current goal">
            <Select
              disabled={locked}
              value={goal.id}
              onValueChange={select}
              options={list.map((g) => ({
                value: g.id,
                label: g.title + ' · ' + label(g.status),
              }))}
            />
          </Field>
          <strong>{goal.title}</strong>
          {goal.description && <Text>{goal.description}</Text>}
          {goal.targetDate && (
            <Text tone="secondary">
              Target · {goal.targetDate.slice(0, 10)}
            </Text>
          )}
          <div className={styles.actions}>
            <Button
              variant="secondary"
              disabled={locked}
              onClick={() => open({ record: goal })}
            >
              Edit goal
            </Button>
            <Button
              variant="danger"
              disabled={locked}
              onClick={() => open({ record: goal, remove: true })}
            >
              Delete goal
            </Button>
          </div>
          <div className={styles.cardHeader}>
            <Heading as="h3" size="md">
              Sub-goals{' '}
              {goal?.measure &&
                ' · Goal progress: ' +
                  (goalPercent(goal.measure, counted) === null
                    ? '—'
                    : goalPercent(goal.measure, counted) + '%')}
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
                {done} / {counted.length} completed · cancelled sub-goals
                excluded
              </Text>
              <progress
                aria-label="Sub-goal progress"
                value={done}
                max={counted.length || 1}
                style={{ width: '100%' }}
              />
            </>
          ) : (
            <Text tone="secondary">No sub-goals yet.</Text>
          )}
          {steps.map((m) => (
            <section key={m.id}>
              <div data-fg="row" className={styles.milestone}>
                <div>
                  <strong>{m.title}</strong>
                  {m.description && <p>{m.description}</p>}
                  <br />
                  <Text tone="secondary">
                    {label(m.status)}{' '}
                    {m.dueDate && ' · ' + m.dueDate.slice(0, 10)}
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
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() =>
                      open({ parent: goal.id, record: m, remove: true })
                    }
                  >
                    Delete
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
                  <div key={t.id} className={styles.task} data-fg="row">
                    <strong>{t.title}</strong>
                    {t.description && <Text>{t.description}</Text>}
                    <Text size="sm" tone="secondary">
                      {[
                        label(t.status),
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
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() =>
                          open({
                            parent: goal.id,
                            mid: m.id,
                            record: t,
                            remove: true,
                          })
                        }
                      >
                        Delete task
                      </Button>
                    </div>
                    <WorkingUnits
                      focus={focus}
                      goalId={goal.id}
                      mid={m.id}
                      tid={t.id}
                      units={t.workingUnits ?? []}
                    />
                  </div>
                ))}
              </div>
            </section>
          ))}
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
              {action} {noun}
            </DialogTitle>
            <DialogDescription>
              {editor.remove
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
                  ? 'Plan work for this sub-goal.'
                  : parent
                    ? 'Plan a sub-goal for this goal.'
                    : 'Set the outcome and optional target date.'}
            </DialogDescription>
            <form
              className={styles.form}
              onSubmit={(e) => {
                e.preventDefault();
                void save(new FormData(e.currentTarget));
              }}
            >
              {!editor.remove && (
                <>
                  <Field label="Title">
                    <Input
                      name="title"
                      required
                      maxLength={200}
                      defaultValue={item?.title}
                    />
                  </Field>
                  <Field label="Description">
                    <Input
                      name="description"
                      maxLength={4000}
                      defaultValue={item?.description ?? ''}
                    />
                  </Field>
                  {!parent && <GoalFields goal={item as Goal | undefined} />}
                  {parent && !mid && (
                    <Field label="Relative weight">
                      <Input
                        type="number"
                        required
                        min={1}
                        max={10000}
                        name="weight"
                        defaultValue={(item as Step | undefined)?.weight ?? 1}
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
                  <Field label="Status">
                    <Select
                      name="status"
                      defaultValue={
                        item?.status ?? (parent ? 'TODO' : 'ACTIVE')
                      }
                      options={Object.values(
                        mid
                          ? TaskStatus
                          : parent
                            ? MilestoneStatus
                            : GoalStatus,
                      ).map((value) => ({ value, label: label(value) }))}
                    />
                  </Field>
                  {mid && (
                    <>
                      <Field label="Priority">
                        <Select
                          name="priority"
                          defaultValue={task?.priority ?? TaskPriority.MEDIUM}
                          options={Object.values(TaskPriority).map((value) => ({
                            value,
                            label: label(value),
                          }))}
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
                </>
              )}
              {error && <Alert variant="danger">{error}</Alert>}
              <div className={styles.actions}>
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
              </div>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </Card>
  );
}
