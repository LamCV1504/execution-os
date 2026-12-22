import { goalPercent, repeatDays, overlaps } from '@execution-os/contracts';
import { useEffect, useState } from 'react';
import { scheduleResult } from '@execution-os/contracts';
const overdue = (u: Entry) => !!u.dueDate && Date.parse(u.dueDate) < Date.now();
import { ScheduleStatus, Adherence } from './ScheduleStatus';
import type { FocusSession } from '@execution-os/contracts';
import {
  Alert,
  Button,
  Card,
  Field,
  Heading,
  Input,
  Select,
  Text,
} from '@execution-os/design-system';
import { FocusPanel } from './FocusPanel';
import { Insights } from './Insights';
import { DailyTargets, metrics } from './DailyTargets';
import { Cycles, CurrentCycle } from './Cycles';
import { WeeklySummary } from './WeeklySummary';
import {
  activity,
  agendaApi,
  dayOf,
  minutes,
  offset,
  type Entry,
  type Slot,
} from './agenda';
import { goalsApi } from './services/apis/goals/goals.api';
import styles from './App.module.scss';

const pageName = () => location.hash.slice(2).split('/')[0] || 'home';
const focus = (unit: Entry, scheduleId?: string) =>
  window.dispatchEvent(
    new CustomEvent('focus-unit', { detail: { ...unit, scheduleId } }),
  );
const weekViews = ['Board', 'List', 'Calendar'];
function Weekly({
  history,
  units,
  slots,
  today,
}: {
  units: Entry[];
  history: FocusSession[];
  slots: Slot[];
  today: string;
}) {
  const [shift, move] = useState(0);
  const [view, setView] = useState(
    () => localStorage.getItem('weekly-view') || 'Board',
  );
  const [edit, select] = useState<Slot & { carry?: boolean }>();
  const [pattern, setPattern] = useState('Once');
  const [warning, warn] = useState('');
  const [write, save] = agendaApi.useWriteSlotMutation();
  const start = offset(
    today,
    shift * 7 - ((new Date(today).getUTCDay() + 6) % 7),
  );
  const days = Array.from({ length: 7 }, (_, i) => offset(start, i));
  const backlog = slots.filter(
    (s) =>
      s.day < today &&
      !s.skipped &&
      !s.active &&
      units.some((u) => u.id === s.workingUnitId) &&
      !scheduleResult(s, history, today).done,
  );
  const late = units.filter(overdue);
  const nextMonday = offset(today, 7 - ((new Date(today).getUTCDay() + 6) % 7));
  const visible = slots
    .filter(
      (s) =>
        days.includes(s.day) && units.some((u) => u.id === s.workingUnitId),
    )
    .sort((a, b) =>
      (a.day + (a.clock ?? '')).localeCompare(b.day + (b.clock ?? '')),
    );
  const rows = (items: Slot[]) =>
    items.map((s) => {
      const unit = units.find((u) => u.id === s.workingUnitId)!;
      return (
        <div key={s.id} className={styles.task}>
          <Text tone="secondary">
            {view === 'List' && s.day} {s.clock ?? 'Anytime'} · {s.minutes} min
          </Text>
          <strong>{unit.title}</strong>
          <ScheduleStatus slot={s} history={history} />
          {s.seriesId && <Text>Repeating</Text>}
          {!!s.moves?.length && (
            <details>
              <summary>Schedule history ({s.moves.length})</summary>
              {s.moves.map((m, i) => (
                <Text key={i}>
                  {m.day} · {m.clock ?? 'Anytime'} · {m.minutes} min ·{' '}
                  {m.reason}
                </Text>
              ))}
            </details>
          )}
          {!s.skipped &&
            slots.some(
              (other) =>
                !other.skipped && other.id !== s.id && overlaps(s, other),
            ) && <Text>Time conflict</Text>}
          {!s.skipped && (
            <div className={styles.actions}>
              {s.seriesId &&
                slots.some(
                  (other) =>
                    other.seriesId === s.seriesId &&
                    other.day >= today &&
                    (other.originalDay ?? other.day) > (s.originalDay ?? s.day),
                ) && (
                  <Button
                    variant="secondary"
                    disabled={save.isLoading}
                    onClick={() => {
                      if (
                        confirm(
                          'Keep this slot and stop later repeats in this series?',
                        )
                      ) {
                        select(undefined);
                        void write({ id: 'series/' + s.id });
                      }
                    }}
                  >
                    Stop repeats
                  </Button>
                )}
              <Button disabled={s.confirmed} onClick={() => focus(unit, s.id)}>
                Focus
              </Button>
              <Button
                disabled={s.confirmed}
                variant="secondary"
                onClick={() => select(s)}
              >
                Edit
              </Button>
              <Button
                variant="secondary"
                disabled={
                  save.isLoading ||
                  s.confirmed ||
                  s.active ||
                  history.some(
                    (h) => h.scheduleId === s.id && h.status === 'COMPLETED',
                  )
                }
                onClick={() => {
                  if (confirm('Remove this slot only?')) {
                    select(undefined);
                    void write({ id: s.id });
                  }
                }}
              >
                Remove
              </Button>
            </div>
          )}
        </div>
      );
    });
  return (
    <Card surface="frost">
      <div className={styles.form}>
        <div className={styles.actions}>
          <Button
            variant="secondary"
            onClick={() => {
              select(undefined);
              move(shift - 1);
            }}
          >
            Previous
          </Button>
          <strong>
            {start} — {days[6]}
          </strong>
          <Button
            variant="secondary"
            onClick={() => {
              select(undefined);
              move(shift + 1);
            }}
          >
            Next
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              select(undefined);
              move(0);
            }}
          >
            This week
          </Button>
        </div>
        <WeeklySummary key={'summary-' + start} days={days} units={units} />
        {(backlog.length > 0 || late.length > 0) && (
          <section className={styles.form}>
            <Heading as="h2" size="md">
              Needs attention
            </Heading>
            {late.map((u) => (
              <Text key={u.id}>
                Overdue · {u.title} · {new Date(u.dueDate!).toLocaleString()}
              </Text>
            ))}
            {backlog.map((s) => {
              const result = scheduleResult(s, history, today);
              const unit = units.find((u) => u.id === s.workingUnitId)!;
              return (
                <div key={s.id} className={styles.actions}>
                  <strong>
                    {unit.title} · {s.day}
                  </strong>
                  <ScheduleStatus slot={s} history={history} />
                  <Text>{result.remaining} min remaining</Text>
                  {!s.confirmed && (
                    <>
                      <Button variant="secondary" onClick={() => select(s)}>
                        Reschedule
                      </Button>
                      {result.remaining > 0 && (
                        <Button
                          onClick={() =>
                            select({
                              ...s,
                              day: nextMonday,
                              minutes: result.remaining,
                              carry: true,
                            })
                          }
                        >
                          Plan next week
                        </Button>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </section>
        )}
        <Adherence
          slots={slots}
          history={history}
          start={start}
          end={days[6]}
        />
        <div className={styles.actions}>
          {weekViews.map((v) => (
            <Button
              key={v}
              variant={v === view ? 'primary' : 'secondary'}
              onClick={() => {
                setView(v);
                localStorage.setItem('weekly-view', v);
              }}
            >
              {v}
            </Button>
          ))}
          <Text>
            {visible.reduce((n, s) => n + (s.skipped ? 0 : s.minutes), 0)} min
            scheduled
          </Text>
        </div>
        {units.length ? (
          <form
            key={edit ? edit.id + String(edit.carry) : start}
            className={styles.actions}
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const day = String(f.get('day'));
              const dates = repeatDays(
                day,
                edit ? 'Once' : pattern,
                Number(f.get('count')),
                String(f.get('intervals')),
              );
              if (!dates.length) {
                warn(
                  'Use increasing day numbers starting at 1, up to 3650 (100 slots maximum).',
                );
                return;
              }
              warn('');
              const clock = String(f.get('time') || '') || null;
              const minutes = Number(f.get('minutes'));
              const conflicts = dates.filter((day) =>
                slots.some(
                  (s) =>
                    !s.skipped &&
                    s.id !== edit?.id &&
                    overlaps(s, { day, clock, minutes }),
                ),
              );
              if (
                conflicts.length &&
                !confirm(
                  'Overlapping slots: ' +
                    conflicts.join(', ') +
                    '. Save anyway?',
                )
              )
                return;
              if (
                dates.length > 1 &&
                !confirm(
                  'Schedule ' +
                    dates.length +
                    ' slots on the same working unit?\n' +
                    dates.join(', '),
                )
              )
                return;
              const result = await write({
                id: edit?.id,
                body: {
                  workingUnitId: String(f.get('unit')),
                  day: dates[0],
                  clock,
                  minutes,
                  ...(edit
                    ? { reason: String(f.get('reason') ?? '') }
                    : { dates }),
                },
              });
              if (!result.error) {
                if (edit)
                  move(
                    Math.floor(
                      (Date.parse(day) - Date.parse(start)) / 604800000,
                    ) + shift,
                  );
                select(undefined);
              }
            }}
          >
            <Field label="Working unit">
              <Select
                name="unit"
                defaultValue={edit?.workingUnitId ?? units[0].id}
                disabled={!!edit}
                options={units.map((u) => ({
                  label: u.taskTitle + ' / ' + u.title,
                  value: u.id,
                }))}
              />
            </Field>
            {edit && (
              <input type="hidden" name="unit" value={edit.workingUnitId} />
            )}
            <Field label="Day">
              <Input
                name="day"
                type="date"
                required
                defaultValue={edit?.day ?? (shift ? start : today)}
              />
            </Field>
            <Field label="Time (optional)">
              <Input name="time" type="time" defaultValue={edit?.clock ?? ''} />
            </Field>
            <Field label="Minutes">
              <Input
                name="minutes"
                type="number"
                min={1}
                max={1440}
                required
                defaultValue={edit?.minutes ?? 25}
              />
            </Field>
            {edit ? (
              <Field label="Reason for change">
                <Input
                  name="reason"
                  defaultValue={edit.carry ? 'Continue next week' : ''}
                  maxLength={250}
                  placeholder="Urgent work, interruption…"
                />
              </Field>
            ) : (
              <>
                <Field label="Repeat">
                  <Select
                    value={pattern}
                    onValueChange={setPattern}
                    options={[
                      'Once',
                      'Daily',
                      'Weekdays',
                      'Weekly',
                      'Monthly',
                      'Spaced repetition',
                    ].map((value) => ({ label: value, value }))}
                  />
                </Field>
                {pattern === 'Spaced repetition' ? (
                  <Field label="Review days (1 = start)">
                    <Input name="intervals" defaultValue="1,3,7,14" required />
                  </Field>
                ) : (
                  pattern !== 'Once' && (
                    <Field label="Occurrences">
                      <Input
                        type="number"
                        name="count"
                        min={2}
                        max={100}
                        required
                        defaultValue={4}
                      />
                    </Field>
                  )
                )}
              </>
            )}
            {warning && <Alert variant="warning">{warning}</Alert>}
            <Button disabled={save.isLoading}>
              {edit ? 'Save changes' : 'Add slot'}
            </Button>
            {edit && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => select(undefined)}
              >
                Cancel
              </Button>
            )}
          </form>
        ) : (
          <Text>Create an active working unit in Goals first.</Text>
        )}
        {save.isError && (
          <Alert variant="danger">Could not save schedule.</Alert>
        )}
        {view === 'List' ? (
          rows(visible)
        ) : (
          <div className={view === 'Board' ? styles.board : styles.form}>
            {days.map((d) => {
              const items = visible.filter((s) => s.day === d);
              return (
                <section key={d}>
                  <strong>
                    {new Date(d).toLocaleDateString('en', {
                      weekday: 'short',
                      day: 'numeric',
                      timeZone: 'UTC',
                    })}
                  </strong>
                  {view === 'Calendar' ? (
                    <div className={styles.timeline}>
                      {items
                        .filter((s) => s.clock)
                        .map((s) => (
                          <span
                            key={s.id}
                            title={
                              s.clock +
                              ' · ' +
                              units.find((u) => u.id === s.workingUnitId)?.title
                            }
                            style={{
                              left:
                                (Number(s.clock!.slice(0, 2)) * 60 +
                                  Number(s.clock!.slice(3))) /
                                  14.4 +
                                '%',
                              width: s.minutes / 14.4 + '%',
                            }}
                          />
                        ))}
                    </div>
                  ) : null}
                  {items.length ? (
                    rows(items)
                  ) : (
                    <Text tone="secondary">Free</Text>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </Card>
  );
}

function Overview({ page }: { page: string }) {
  const { data, isError } = agendaApi.useAgendaQuery(undefined, {
    pollingInterval: 60000,
    refetchOnMountOrArgChange: true,
  });
  const goals = goalsApi.useListGoalsQuery();
  const [area, setArea] = useState(
    () => localStorage.getItem('home-area') ?? '',
  );
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 60000);
    return () => clearInterval(timer);
  }, []);
  if (isError || goals.isError)
    return <Alert variant="warning">Could not refresh your agenda.</Alert>;
  if (!data || !goals.data) return <Text>Loading…</Text>;
  const today = dayOf(Date.now());
  const areas = [
    ...new Set(
      goals.data.data.map((g) => g.area).filter((a): a is string => !!a),
    ),
  ];
  const filter = page !== 'planning' && areas.includes(area) ? area : '';
  const scoped = goals.data.data.filter((g) => !filter || g.area === filter);
  const active = scoped.filter((g) => g.status === 'ACTIVE');
  const units = data.units.filter(
    (u) => active.some((g) => g.id === u.goalId) && u.status !== 'CANCELLED',
  );
  const open = units.filter((u) => u.eligible && u.status !== 'COMPLETED');
  if (page === 'planning')
    return (
      <Weekly
        units={open}
        slots={data.slots}
        today={today}
        history={data.history}
      />
    );
  const scopedUnits = data.units.filter(
    (u) => !filter || scoped.some((g) => g.id === u.goalId),
  );
  const ids = new Set(scopedUnits.map((u) => u.id));
  const history = data.history.filter(
    (s) =>
      s.status === 'COMPLETED' && (!filter || ids.has(s.workingUnitId ?? '')),
  );
  const rules = (data.targets ?? []).filter((r) => r.config.area === filter);
  const {
    grid: days,
    streak,
    best,
    targetRun,
    targetBest,
  } = activity(history, today, scopedUnits, rules);
  const date = new URLSearchParams(location.hash.split('?')[1]).get('date');
  const selected =
    page === 'insights' && days.some((d) => d.day === date && date <= today)
      ? date!
      : today;
  const stats = days.find((d) => d.day === selected)!;
  const scheduled = (u: Entry) =>
    data.slots.some(
      (s) => !s.skipped && s.workingUnitId === u.id && s.day === today,
    ) || !!(u.scheduledAt && dayOf(u.scheduledAt) === today);
  const slots = data.slots
    .filter((s) => !s.skipped && s.day === today)
    .sort((a, b) => (a.clock ?? '99').localeCompare(b.clock ?? '99'));
  const times = (u: Entry) => slots.filter((s) => s.workingUnitId === u.id);
  const current = open
    .filter((u) => overdue(u) || scheduled(u) || u.status === 'IN_PROGRESS')
    .sort((a, b) =>
      (times(a)[0]?.clock ?? '99').localeCompare(times(b)[0]?.clock ?? '99'),
    );
  const row = (u: Entry) => (
    <div key={u.id} className={styles.cardHeader}>
      <div>
        <strong>{u.title}</strong>
        <Text tone="secondary">
          {u.taskTitle} · {u.status.replace('_', ' ')}
        </Text>
        {overdue(u) && (
          <Text>Overdue · {new Date(u.dueDate!).toLocaleString()}</Text>
        )}
        {times(u).map((s) => (
          <div key={s.id}>
            {s.clock ?? 'Anytime'} · {s.minutes} min
            <ScheduleStatus slot={s} history={data.history} />
            {!s.confirmed && (
              <Button onClick={() => focus(u, s.id)}>Focus this slot</Button>
            )}
          </div>
        ))}
      </div>
      <Button onClick={() => focus(u)}>
        {times(u).length ? 'Focus outside schedule' : 'Focus'}
      </Button>
    </div>
  );
  return (
    <>
      <div className={styles.tools}>
        <Field label="Area">
          <Select
            value={filter || '__all__'}
            onValueChange={(value) => {
              const next = value === '__all__' ? '' : value;
              setArea(next);
              localStorage.setItem('home-area', next);
            }}
            options={[
              { label: 'All areas', value: '__all__' },
              ...areas.map((value) => ({ label: value, value })),
            ]}
          />
        </Field>
        {page === 'home' && (
          <DailyTargets
            key={filter + today}
            rules={rules}
            today={today}
            area={filter}
          />
        )}
      </div>
      {page === 'insights' ? (
        <Insights
          key={selected + filter}
          day={selected}
          goals={scoped}
          slots={data.slots.filter((s) => ids.has(s.workingUnitId))}
          units={scopedUnits}
          history={data.history.filter(
            (s) => !filter || ids.has(s.workingUnitId ?? ''),
          )}
        />
      ) : (
        <>
          {stats.rule?.rest && <Text>Rest day · streaks protected</Text>}
          <div className={styles.kpis}>
            {metrics.map((title, i) => {
              const value = stats.values[i];
              const goal = stats.rule?.rest ? 0 : stats.rule?.values[i];
              return (
                <Card key={title} surface="frost">
                  <Text tone="secondary">{title}</Text>
                  <Heading as="h2" size="xl">
                    {i === 0 ? minutes(stats.ms) : value}
                  </Heading>
                  {goal ? (
                    <>
                      <progress
                        aria-label={title}
                        max={goal}
                        value={Math.min(goal, value)}
                      />
                      <Text>
                        Target: {goal}{' '}
                        {stats.rule?.primary === i ? '· Primary' : ''}{' '}
                        {value >= goal ? '· Reached' : ''}
                      </Text>
                    </>
                  ) : (
                    <Text>{stats.rule?.rest ? 'Rest day' : 'No target'}</Text>
                  )}
                </Card>
              );
            })}
          </div>
        </>
      )}
      <div className={page === 'home' ? styles.overview : undefined}>
        {page === 'home' && (
          <div className={styles.primary}>
            <Card surface="frost">
              <div className={styles.form}>
                <Heading as="h2" size="md">
                  Today ·{' '}
                  {new Date(today).toLocaleDateString('en-GB', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    timeZone: 'UTC',
                  })}
                </Heading>
                {current.length ? (
                  current.map(row)
                ) : (
                  <Text>
                    No scheduled work.{' '}
                    <a href="#/planning/week">Plan this week</a> or choose a
                    unit below.
                  </Text>
                )}
                <details>
                  <summary>
                    Other available units ({open.length - current.length})
                  </summary>
                  {open.filter((u) => !current.includes(u)).map(row)}
                </details>
              </div>
            </Card>
            <CurrentCycle />
          </div>
        )}
        <div className={page === 'home' ? styles.secondary : styles.metrics}>
          <Card surface="frost">
            <div className={styles.form}>
              <Heading as="h2" size="md">
                Activity · 8 weeks
              </Heading>
              <Text>
                Current streak: {streak} days · Best: {best} days
              </Text>
              <Text>
                Target streak: {targetRun} days · Best: {targetBest} days
              </Text>
              <div className={styles.heat}>
                {days.map((d) => (
                  <button
                    key={d.day}
                    type="button"
                    title={
                      d.day +
                      ' · ' +
                      minutes(d.ms) +
                      (d.rule?.rest ? ' · Rest day' : '')
                    }
                    aria-label={
                      d.day +
                      ' · ' +
                      minutes(d.ms) +
                      (d.rule?.rest ? ' · Rest day' : '')
                    }
                    aria-pressed={selected === d.day}
                    style={{
                      border: d.rule?.rest
                        ? '2px dashed currentColor'
                        : undefined,
                      backgroundColor:
                        'rgba(13,153,126,' +
                        (d.ms ? Math.min(1, 0.3 + d.ms / 7200000) : 0.09) +
                        ')',
                    }}
                    disabled={d.day > today}
                    onClick={() => {
                      location.hash = '/insights/history?date=' + d.day;
                    }}
                  />
                ))}
              </div>
              <Text>
                {selected} ·{' '}
                {minutes(days.find((d) => d.day === selected)?.ms ?? 0)} focused
              </Text>
            </div>
          </Card>
          <Card surface="frost">
            <div className={styles.form}>
              <Heading as="h2" size="md">
                Active goals · execution
              </Heading>
              {!active.length && <a href="#/goals">Create a goal</a>}
              {active.map((g) => {
                const percent = goalPercent(
                  g.measure,
                  data.steps.filter((s) => s.goalId === g.id),
                );
                const items = units.filter((u) => u.goalId === g.id);
                const done = items.filter(
                  (u) => u.status === 'COMPLETED',
                ).length;
                return (
                  <div key={g.id}>
                    <strong>{g.title}</strong>
                    <Text>
                      {g.area} · Goal: {percent === null ? '—' : percent + '%'}
                    </Text>
                    <Text>
                      {items.length
                        ? done + ' / ' + items.length + ' units completed'
                        : 'No units yet'}
                    </Text>
                    {!!items.length && (
                      <progress
                        aria-label={g.title}
                        value={done}
                        max={items.length}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

export function Dashboard() {
  const [route, go] = useState(() => location.hash);
  useEffect(() => {
    const sync = () => go(location.hash);
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  const page = pageName();
  const cycles = page === 'planning' && route !== '#/planning/week';
  return (
    <>
      {page === 'planning' && (
        <nav className={styles.actions} aria-label="Planning views">
          <a
            className={styles.navLink}
            aria-current={cycles ? 'page' : undefined}
            href="#/planning"
          >
            Cycles
          </a>
          <a
            className={styles.navLink}
            aria-current={!cycles ? 'page' : undefined}
            href="#/planning/week"
          >
            Weekly Plan
          </a>
        </nav>
      )}
      <FocusPanel>
        {page === 'goals' ? undefined : cycles ? (
          <Cycles />
        ) : (
          <Overview key={page} page={page} />
        )}
      </FocusPanel>
    </>
  );
}
