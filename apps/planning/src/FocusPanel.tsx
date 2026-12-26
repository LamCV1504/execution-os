import { useWorkTransition } from './useTransition';
import { Radio, Form, FormActions } from '@execution-os/design-system';
import { UnitChecklist } from './UnitChecklist';
import { useEffect, useState } from 'react';
import {
  Alert,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  Button,
  Field,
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
import { FocusMode } from './FocusMode';
import styles from './App.module.scss';

function clock(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

export function FocusPanel() {
  const { run, confirmation } = useWorkTransition();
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(Date.now);
  const state = snapshot.data;
  const active = state?.active;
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
      (active.status === 'PAUSED' ? ' · Paused' : ' · Focus');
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
    const show = () => {
      if (active) setExpanded(true);
    };
    window.addEventListener('show-focus', show);
    window.addEventListener('focus-unit', open);
    return () => {
      window.removeEventListener('focus-unit', open);
      window.removeEventListener('show-focus', show);
    };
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
    <>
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
    </>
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
          <DialogContent className={styles.review}>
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
              {last.task}
              {last.checklistTitle && ' · ' + last.checklistTitle} ·{' '}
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
                    <UnitChecklist unitId={parent.unit.id} locked={busy} />
                  )}
                <footer className={styles.reviewActions}>
                  {parent?.unit &&
                    !['COMPLETED', 'CANCELLED'].includes(
                      parent.unit.status,
                    ) && (
                      <>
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
                            void save(async () => {
                              if (
                                await run((decision) =>
                                  writeUnit({
                                    decision,
                                    goalId: last.goalId,
                                    mid: parent.mid,
                                    tid: parent.tid,
                                    id: parent.unit!.id,
                                    body: {
                                      status: WorkingUnitStatus.COMPLETED,
                                    },
                                  }).unwrap(),
                                )
                              )
                                closeReview();
                            });
                          }}
                        >
                          Complete unit
                        </Button>
                      </>
                    )}
                  <Button
                    disabled={busy}
                    variant="secondary"
                    onClick={closeReview}
                  >
                    Done for now
                  </Button>
                </footer>
              </>
            )}
          </DialogContent>
        </Dialog>
      )}
      {active && expanded && !pausing && (
        <FocusMode
          session={active}
          time={clock(remaining)}
          remaining={remaining}
          completed={
            state?.fullCount ?? state?.history.filter(full).length ?? 0
          }
          minimize={() => setExpanded(false)}
          toggle={() => {
            if (!busy)
              transition(active.status === 'RUNNING' ? 'pause' : 'resume');
          }}
        >
          {controls}
          {error && <Alert variant="danger">{error}</Alert>}
        </FocusMode>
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
          <DialogContent className="os-start">
            <DialogTitle>Start Focus</DialogTitle>
            <DialogDescription>{target.title}</DialogDescription>
            <UnitChecklist
              key={target.id}
              unitId={target.id}
              selected={step}
              select={selectStep}
              locked={busy}
            />
            <Form
              className={styles.form}
              onSubmit={(event) => {
                event.preventDefault();
                if (busy || active || !state) return;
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
                    checklistItemId: step || undefined,
                    task: target.title,
                    mode,
                    plannedSeconds,
                  }).unwrap();
                  choose(undefined);
                  setExpanded(true);
                });
              }}
            >
              <TimerSetup
                key={target.id}
                previous={state?.history.find(
                  (h) => h.workingUnitId === target.id,
                )}
                disabled={busy}
              />
              {error && <Alert variant="danger">{error}</Alert>}
              {active && <Text>Another session is active.</Text>}
              <FormActions>
                {[15, 25, 35, 50].map((n) => (
                  <Button
                    key={n}
                    type="button"
                    variant="secondary"
                    disabled={busy}
                    onClick={(event) => {
                      const input =
                        event.currentTarget.form?.elements.namedItem('minutes');
                      if (input instanceof HTMLInputElement) {
                        input.value = String(n);
                        input.dispatchEvent(
                          new Event('input', { bubbles: true }),
                        );
                      }
                    }}
                  >
                    {n}m
                  </Button>
                ))}
                <Button
                  disabled={busy || !!active || !state || snapshot.isError}
                >
                  Start focus
                </Button>
              </FormActions>
            </Form>
          </DialogContent>
        )}
      </Dialog>
      {confirmation}
      {active && !expanded && !pausing && (
        <aside data-fg="bar" className={styles.mini} aria-label="Current focus">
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
    </>
  );
}

function TimerSetup({
  previous,
  disabled,
}: {
  previous?: FocusSession;
  disabled: boolean;
}) {
  const [mode, setMode] = useState(previous?.mode ?? 'pomodoro');
  return (
    <>
      <fieldset disabled={disabled}>
        <legend>Timer</legend>
        <div className="os-modes">
          {(['pomodoro', 'countdown', 'stopwatch'] as const).map((value) => (
            <label key={value}>
              <Radio
                name="mode"
                value={value}
                checked={mode === value}
                onChange={() => setMode(value)}
              />
              {value[0].toUpperCase() + value.slice(1)}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset disabled={disabled}>
        <legend>
          {mode === 'stopwatch' ? 'Estimated minutes' : 'Duration'}
        </legend>
        <Field>
          <Input
            aria-label="Custom minutes"
            name="minutes"
            type="number"
            min={1}
            max={240}
            required
            defaultValue={(previous?.plannedSeconds ?? 1500) / 60}
          />
        </Field>

        <small>
          {mode === 'stopwatch'
            ? 'Counts up. The estimate does not stop the timer.'
            : 'Choose a preset or enter 1–240 minutes.'}
        </small>
      </fieldset>
    </>
  );
}
