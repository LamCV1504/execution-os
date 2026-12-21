import { UnitChecklist } from './UnitChecklist';
import { Plan } from './Plan';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Alert,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  Button,
  Field,
  Card,
  Heading,
  Input,
  Text,
} from '@execution-os/design-system';
import {
  WorkingUnitStatus,
  type FocusSession,
  type FocusAction,
} from '@execution-os/contracts';
import { goalsApi } from './services/apis/goals/goals.api';
import { focusApi } from './services/apis/focus.api';
import styles from './App.module.scss';

function clock(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

export function FocusPanel({ children }: { children?: ReactNode }) {
  const [step, selectStep] = useState('');
  const [pause, setPause] = useState<{
    id: string;
    revision: number;
    at: number;
  }>();
  const [target, choose] = useState<{
    scheduleId?: string;
    id: string;
    title: string;
    goalId: string;
  }>();
  const [expanded, setExpanded] = useState(false);

  const goals = goalsApi.useListGoalsQuery(undefined, {
    pollingInterval: 60000,
  });
  const snapshot = focusApi.useSnapshotQuery(undefined, {
    pollingInterval: 15000,
  });
  const [start] = focusApi.useStartMutation();
  const [change] = focusApi.useChangeMutation();
  const [selected, setSelected] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(Date.now);
  const list = goals.data?.data ?? [];
  const state = snapshot.data;
  const active = state?.active;
  const goal =
    list.find((item) => item.id === (active?.goalId ?? selected)) ?? list[0];
  const now = state
    ? Date.parse(state.now) + Math.max(0, tick - state.received)
    : tick;
  const last = state?.history[0];
  const [dismissed, dismiss] = useState(() =>
    localStorage.getItem('focus.reviewed'),
  );
  const [rest] = focusApi.useRestMutation();
  const [writeUnit] = goalsApi.useWriteUnitMutation();
  const reviewing = !!last && !active && !target && last.id !== dismissed;
  const plan = goalsApi.usePlanQuery(last?.goalId ?? '', { skip: !reviewing });
  const parent = plan.currentData?.data
    .flatMap(
      (m) =>
        m.tasks?.map((t) => ({
          mid: m.id,
          tid: t.id,
          unit: t.workingUnits?.find((u) => u.id === last?.workingUnitId),
        })) ?? [],
    )
    .find((p) => p.unit);
  const restLeft =
    Math.max(
      0,
      Math.ceil((Date.parse(last?.rest?.endedAt ?? '') - now) / 1000),
    ) || 0;
  const full = (s: FocusSession) =>
    (s.mode ?? 'pomodoro') === 'pomodoro' &&
    s.elapsedMs >= s.plannedSeconds * 1000;
  const longBreak =
    (state?.fullCount ?? state?.history.filter(full).length ?? 0) % 4 === 0;
  function closeReview() {
    if (!last || restLeft) return;
    localStorage.setItem('focus.reviewed', last.id);
    dismiss(last.id);
    setError('');
  }
  const pausing =
    pause && pause.id === active?.id && pause.revision === active.revision
      ? pause
      : undefined;
  const runningMs = active?.resumedAt
    ? Math.max(0, (pausing?.at ?? now) - Date.parse(active.resumedAt))
    : 0;
  const stopwatch = active?.mode === 'stopwatch';
  const remaining = stopwatch
    ? Math.floor(((active?.elapsedMs ?? 0) + runningMs) / 1000)
    : active
      ? Math.max(
          0,
          active.plannedSeconds -
            Math.floor((active.elapsedMs + runningMs) / 1000),
        )
      : 0;
  const { refetch } = snapshot;
  useEffect(() => {
    if (!active) setExpanded(false);
  }, [active?.id]);
  useEffect(() => {
    if (!active) return;
    const previous = document.title;
    document.title =
      clock(remaining) +
      (active.status === 'PAUSED' ? ' ? Paused' : ' ? Focus');
    return () => {
      document.title = previous;
    };
  }, [remaining, active?.status]);
  const refreshGoals = goals.refetch;
  useEffect(() => {
    function refresh() {
      if (document.hidden) return;
      setTick(Date.now());
      void refetch();
      void refreshGoals();
    }
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('online', refresh);
    };
  }, [refetch, refreshGoals]);
  useEffect(() => {
    if (!active && !restLeft) return;
    const timer = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active?.id, !!restLeft]);

  useEffect(() => {
    if (!stopwatch && active?.resumedAt && !remaining) void refetch();
  }, [remaining, active?.resumedAt, refetch]);

  useEffect(() => {
    function open(event: Event) {
      const unit = (event as CustomEvent<typeof target>).detail;
      if (!unit?.id || !unit.goalId) return;
      if (active) {
        setExpanded(true);
        return;
      }
      setError('');
      selectStep('');
      choose(unit);
    }
    window.addEventListener('focus-unit', open);
    return () => window.removeEventListener('focus-unit', open);
  }, [active]);
  async function save(operation: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await operation();
    } catch {
      setError('Could not save. Check the latest session and try again.');
    } finally {
      setBusy(false);
    }
  }
  function transition(action: FocusAction) {
    if (!active || !state) return;
    if (action === 'pause') {
      setError('');
      setPause({
        id: active.id,
        revision: active.revision,
        at: Date.parse(state.now) + Math.max(0, Date.now() - state.received),
      });
      return;
    }
    if (
      action === 'cancel' &&
      !window.confirm('Cancel this session? Focus time will not be logged.')
    )
      return;
    void save(() =>
      change({ id: active.id, revision: active.revision, action }).unwrap(),
    );
  }

  const controls = active && (
    <div className={styles.form}>
      <Text>
        {active.task}
        {active.checklistTitle && ' / ' + active.checklistTitle} ·{' '}
        {active.status === 'PAUSED' ? 'Paused' : 'In progress'}
      </Text>
      {active.status === 'PAUSED' && (
        <Text>{active.pauses?.at(-1)?.reason}</Text>
      )}
      <strong className={styles.clock} role="timer">
        {clock(remaining)}
      </strong>
      {!stopwatch && (
        <progress
          aria-label="Session progress"
          max={active.plannedSeconds}
          value={active.plannedSeconds - remaining}
          style={{ width: '100%' }}
        />
      )}
      {!stopwatch && active.status === 'RUNNING' && (
        <div className={styles.actions}>
          {([5, 10, 15] as const).map((minutes) => (
            <Button
              key={minutes}
              variant="secondary"
              disabled={
                busy ||
                !remaining ||
                active.plannedSeconds + minutes * 60 > 14400
              }
              onClick={() =>
                void save(() =>
                  change({
                    id: active.id,
                    revision: active.revision,
                    action: 'extend',
                    minutes,
                  }).unwrap(),
                )
              }
            >
              +{minutes} min
            </Button>
          ))}
        </div>
      )}
      {active.status === 'PAUSED' &&
        now - Date.parse(active.pauses?.at(-1)?.startedAt ?? '') >= 900000 && (
          <Alert variant="warning">
            Paused for 15 minutes or more. Resume when ready.
          </Alert>
        )}
      <div className={styles.actions}>
        <Button
          disabled={busy}
          onClick={() =>
            transition(active.status === 'RUNNING' ? 'pause' : 'resume')
          }
        >
          {active.status === 'RUNNING' ? 'Pause' : 'Resume'}
        </Button>
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => transition('complete')}
        >
          Finish
        </Button>
        <Button
          variant="danger"
          disabled={busy}
          onClick={() => transition('cancel')}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
  return (
    <>
      {reviewing && last && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !busy) closeReview();
          }}
        >
          <DialogContent>
            <DialogTitle>
              {restLeft
                ? 'Break'
                : last.rest
                  ? 'Break finished'
                  : full(last)
                    ? 'Pomodoro complete'
                    : 'Session saved'}
            </DialogTitle>
            <DialogDescription>
              {last.task} ? {last.checklistTitle} ?{' '}
              {clock(Math.floor(last.elapsedMs / 1000))} focused
            </DialogDescription>
            {error && <Alert variant="danger">{error}</Alert>}
            {restLeft ? (
              <>
                <strong className={styles.clock} role="timer">
                  {clock(restLeft)}
                </strong>
                <Button
                  disabled={busy}
                  onClick={() =>
                    void save(async () => {
                      await rest({ id: last.id, stop: true }).unwrap();
                      await refetch();
                    })
                  }
                >
                  End break
                </Button>
              </>
            ) : (
              <>
                {full(last) && !last.rest && (
                  <Button
                    disabled={busy}
                    onClick={() =>
                      void save(async () => {
                        await rest({ id: last.id, stop: false }).unwrap();
                        await refetch();
                      })
                    }
                  >
                    Start {longBreak ? 15 : 5} min break
                  </Button>
                )}
                {parent?.unit &&
                  !['COMPLETED', 'CANCELLED'].includes(parent.unit.status) && (
                    <>
                      <UnitChecklist unitId={parent.unit.id} locked={busy} />
                      <div className={styles.actions}>
                        <Button
                          disabled={busy}
                          onClick={() => {
                            closeReview();
                            selectStep(last.checklistItemId ?? '');
                            choose({
                              id: parent.unit!.id,
                              title: parent.unit!.title,
                              goalId: last.goalId,
                              scheduleId: last.scheduleId ?? undefined,
                            });
                          }}
                        >
                          Continue focus
                        </Button>
                        <Button
                          variant="secondary"
                          disabled={busy}
                          onClick={() => {
                            if (
                              window.confirm('Mark this working unit complete?')
                            )
                              void save(async () => {
                                await writeUnit({
                                  goalId: last.goalId,
                                  mid: parent.mid,
                                  tid: parent.tid,
                                  id: parent.unit!.id,
                                  body: { status: WorkingUnitStatus.COMPLETED },
                                }).unwrap();
                                closeReview();
                              });
                          }}
                        >
                          Complete unit
                        </Button>
                      </div>
                    </>
                  )}
                <Button
                  disabled={busy}
                  variant="secondary"
                  onClick={closeReview}
                >
                  Done for now
                </Button>
              </>
            )}
          </DialogContent>
        </Dialog>
      )}
      {active && expanded && !pausing && (
        <Dialog open onOpenChange={setExpanded}>
          <DialogContent>
            <DialogTitle>Focus mode</DialogTitle>
            <DialogDescription>{goal?.title}</DialogDescription>
            {controls}
            {error && <Alert variant="danger">{error}</Alert>}
            <Button variant="secondary" onClick={() => setExpanded(false)}>
              Minimize
            </Button>
          </DialogContent>
        </Dialog>
      )}
      {(goals.isError || snapshot.isError) && (
        <Alert variant="warning">Could not sync. Retrying automatically…</Alert>
      )}
      {!target && !pausing && error && <Alert variant="danger">{error}</Alert>}
      <Dialog
        open={!!pausing}
        onOpenChange={(open) => {
          if (!open && !busy) {
            setPause(undefined);
            setError('');
          }
        }}
      >
        {pausing && (
          <DialogContent>
            <DialogTitle>Why are you pausing?</DialogTitle>
            <DialogDescription>
              Choose a reason to save this pause. Time spent choosing is
              excluded.
            </DialogDescription>
            <div className={styles.form}>
              {[
                'Unexpected meeting',
                'Colleague request',
                'Urgent work',
                'Phone call',
                'Personal break',
                'Lost focus',
                'Other',
              ].map((reason) => (
                <Button
                  key={reason}
                  variant="secondary"
                  disabled={busy}
                  onClick={() =>
                    void save(async () => {
                      await change({
                        id: pausing.id,
                        revision: pausing.revision,
                        action: 'pause',
                        reason,
                        pausedAt: new Date(pausing.at).toISOString(),
                      }).unwrap();
                      setPause(undefined);
                    })
                  }
                >
                  {reason}
                </Button>
              ))}
              {error && <Alert variant="danger">{error}</Alert>}
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  setPause(undefined);
                  setError('');
                }}
              >
                Keep running
              </Button>
            </div>
          </DialogContent>
        )}
      </Dialog>
      <Dialog
        open={!!target}
        onOpenChange={(open) => {
          if (!open && !busy) {
            choose(undefined);
            setError('');
          }
        }}
      >
        {target && (
          <DialogContent>
            <DialogTitle>Focus on working unit</DialogTitle>
            <DialogDescription>{target.title}</DialogDescription>
            <UnitChecklist
              key={target.id}
              unitId={target.id}
              selected={step}
              select={selectStep}
              locked={busy}
            />
            <form
              className={styles.form}
              onSubmit={(event) => {
                event.preventDefault();
                if (!step || active || !state) return;
                const mode = new FormData(event.currentTarget).get(
                  'mode',
                ) as FocusSession['mode'];
                const plannedSeconds =
                  Number(new FormData(event.currentTarget).get('minutes')) * 60;
                void save(async () => {
                  await start({
                    goalId: target.goalId,
                    workingUnitId: target.id,
                    scheduleId: target.scheduleId,
                    checklistItemId: step,
                    task: target.title,
                    mode,
                    plannedSeconds,
                  }).unwrap();
                  choose(undefined);
                  setExpanded(true);
                });
              }}
            >
              <Field label="Timer">
                <select
                  name="mode"
                  defaultValue={
                    state?.history.find((h) => h.workingUnitId === target.id)
                      ?.mode ?? 'pomodoro'
                  }
                >
                  <option value="pomodoro">Pomodoro</option>
                  <option value="countdown">Countdown</option>
                  <option value="stopwatch">Stopwatch</option>
                </select>
              </Field>
              <Field label="Minutes (estimate for Stopwatch)">
                <Input
                  name="minutes"
                  type="number"
                  min={1}
                  max={240}
                  defaultValue={
                    (state?.history.find((h) => h.workingUnitId === target.id)
                      ?.plannedSeconds ?? 1500) / 60
                  }
                  required
                />
              </Field>
              {error && <Alert variant="danger">{error}</Alert>}
              {active && <Text>Another session is active.</Text>}
              <Button
                disabled={
                  busy || !!active || !step || !state || snapshot.isError
                }
              >
                Start focus
              </Button>
            </form>
          </DialogContent>
        )}
      </Dialog>
      {active && !expanded && !pausing && (
        <aside className={styles.mini} aria-label="Current focus">
          <Button variant="secondary" onClick={() => setExpanded(true)}>
            {clock(remaining)} · Open timer
          </Button>
          <Button
            disabled={busy}
            onClick={() =>
              transition(active.status === 'RUNNING' ? 'pause' : 'resume')
            }
          >
            {active.status === 'RUNNING' ? 'Pause' : 'Resume'}
          </Button>
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => transition('complete')}
          >
            Finish
          </Button>
        </aside>
      )}
      <div className={children ? styles.form : styles.grid}>
        {children ?? (
          <Plan
            focus={{
              totals: state?.unitTotals,
              activeId: active?.workingUnitId,
              start:
                goal?.status === 'ACTIVE' &&
                state &&
                !active &&
                !busy &&
                !snapshot.isError
                  ? (unit) => {
                      setError('');
                      selectStep('');
                      choose({
                        goalId: goal.id,
                        id: unit.id,
                        title: unit.title,
                      });
                    }
                  : undefined,
            }}
            list={list}
            goal={goal}
            select={setSelected}
            locked={!!active}
            loading={goals.isLoading}
            failed={goals.isError}
          />
        )}
        {!children && !active && (
          <Card surface="frost">
            <Heading as="h2" size="md">
              Focus session
            </Heading>
            {!state ? (
              <Text role="status">
                {snapshot.isError
                  ? 'Sessions unavailable.'
                  : 'Syncing sessions…'}
              </Text>
            ) : !goals.data ? (
              <Text role="status">
                {goals.isError ? 'Goals unavailable.' : 'Syncing goals…'}
              </Text>
            ) : goal && goal.status !== 'ACTIVE' ? (
              <Text>Choose an active goal to start a timer.</Text>
            ) : !goal ? (
              <Text tone="secondary">Add a goal to start a timer.</Text>
            ) : (
              <Text tone="secondary">
                Choose Focus on a working unit and select its checklist step to
                begin.
              </Text>
            )}
          </Card>
        )}
      </div>
      {!children && (
        <Card surface="frost">
          <Heading as="h2" size="md">
            Recent sessions
          </Heading>
          <div className={styles.milestones}>
            {!state && (
              <Text tone="secondary">
                {snapshot.isError ? 'History unavailable.' : 'Loading history…'}
              </Text>
            )}
            {state?.history.length === 0 && (
              <Text tone="secondary">No completed sessions yet.</Text>
            )}
            {state?.history.map((item) => (
              <div data-fg="row" key={item.id} className={styles.milestone}>
                <div>
                  <strong>{item.task}</strong>
                  {item.checklistTitle && (
                    <Text size="sm"> · {item.checklistTitle}</Text>
                  )}
                  {!!item.pauses?.length && (
                    <Text size="sm">
                      {' '}
                      · Pauses: {item.pauses.map((p) => p.reason).join(', ')}
                    </Text>
                  )}
                  <br />
                  <Text tone="secondary">
                    {list.find((g) => g.id === item.goalId)?.title} ·{' '}
                    {new Date(item.startedAt).toLocaleString()}
                  </Text>
                </div>
                <strong>{clock(Math.floor(item.elapsedMs / 1000))}</strong>
              </div>
            ))}
          </div>
        </Card>
      )}
    </>
  );
}
