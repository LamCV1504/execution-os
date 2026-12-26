import { canFocusGoal } from '@execution-os/contracts';
import { Form, FormActions } from '@execution-os/design-system';
import { goalPercent, repeatDays, overlaps } from '@execution-os/contracts';
import { useEffect, useState } from 'react';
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
import { Plan } from './Plan';
import { FocusPanel } from './FocusPanel';

import { Insights } from './Insights';
import { DailyTargets } from './DailyTargets';
import { Home } from './Home';
import { Cycles } from './Cycles';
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

import { Navigation, type Profile } from './Navigation';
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
  const defaultDay = location.hash.endsWith('?tomorrow')
    ? offset(today, 1)
    : today;
  const [shift, move] = useState(
    defaultDay !== today && new Date(today).getUTCDay() === 0 ? 1 : 0,
  );
  const [view, setView] = useState(
    () => localStorage.getItem('weekly-view') || 'Board',
  );
  const [edit, select] = useState<Slot>();
  const [pattern, setPattern] = useState('Once');
  const [warning, warn] = useState('');
  const [write, save] = agendaApi.useWriteSlotMutation();
  const start = offset(
    today,
    shift * 7 - ((new Date(today).getUTCDay() + 6) % 7),
  );
  const days = Array.from({ length: 7 }, (_, i) => offset(start, i));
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
          {slots.some((other) => other.id !== s.id && overlaps(s, other)) && (
            <Text>Time conflict</Text>
          )}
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
            {visible.reduce((n, s) => n + s.minutes, 0)} min scheduled
          </Text>
        </div>
        {units.length ? (
          <Form
            check={checkIntervals}
            key={edit?.id ?? start}
            className={styles.slotForm}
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
                    s.id !== edit?.id && overlaps(s, { day, clock, minutes }),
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
              if (!result.error) select(undefined);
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
                defaultValue={
                  edit?.day ?? (days.includes(defaultDay) ? defaultDay : start)
                }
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
            <FormActions>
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
            </FormActions>
          </Form>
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
                <section key={d} className={styles.dayColumn}>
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
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 10000);
    return () => clearInterval(timer);
  }, []);
  if (isError || goals.isError)
    return <Alert variant="warning">Could not refresh your agenda.</Alert>;
  if (!data || !goals.data) return <Text>Loading…</Text>;
  const today = dayOf(now);
  const areas = [
    ...new Set(
      goals.data.data.map((g) => g.area).filter((a): a is string => !!a),
    ),
  ];
  const filter = page === 'insights' && areas.includes(area) ? area : '';
  const scoped = goals.data.data.filter((g) => !filter || g.area === filter);
  const active = scoped.filter(canFocusGoal);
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

  const controls = (
    <div className={styles.filters}>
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
      <DailyTargets
        key={filter + today}
        rules={rules}
        today={today}
        area={filter}
      />
    </div>
  );
  const heatmap = (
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
                border: d.rule?.rest ? '2px dashed currentColor' : undefined,
                backgroundColor:
                  'color-mix(in srgb, var(--color-accent) ' +
                  (d.ms ? Math.min(100, 30 + d.ms / 72000) : 9) +
                  '%, transparent)',
              }}
              disabled={d.day > today}
              onClick={() => {
                location.hash = '/insights/history?date=' + d.day;
              }}
            />
          ))}
        </div>
        <Text>
          {selected} · {minutes(days.find((d) => d.day === selected)?.ms ?? 0)}{' '}
          focused
        </Text>
      </div>
    </Card>
  );
  const goalProgress = (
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
          const done = items.filter((u) => u.status === 'COMPLETED').length;
          return (
            <div key={g.id} className={styles.daySummary}>
              <strong>
                <a href={'#/goals/' + g.id}>{g.title}</a>
              </strong>
              {(g.area || percent !== null) && (
                <Text>
                  {[g.area, percent !== null ? 'Goal: ' + percent + '%' : null]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              )}
              <Text>
                {items.length
                  ? done + ' / ' + items.length + ' units completed'
                  : 'No units yet'}
              </Text>
              {(percent !== null || !!items.length) && (
                <progress
                  aria-label={g.title}
                  value={percent ?? done}
                  max={percent === null ? items.length : 100}
                />
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
  if (page === 'insights')
    return (
      <>
        {controls}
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
        <div className={styles.metrics}>
          {heatmap}
          {goalProgress}
        </div>
      </>
    );
  return (
    <Home
      key={today + filter}
      goals={active}
      focus={focus}
      units={units}
      now={now}
      data={data}
      stats={{ grid: days, streak, best, targetRun, targetBest }}
    />
  );
}

export function Dashboard(profile: Profile) {
  const [route, go] = useState(() => location.hash);
  useEffect(() => {
    const sync = () => go(location.hash);
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  const page = pageName();
  const cycles =
    page === 'planning' && route.split('?')[0] !== '#/planning/week';
  return (
    <>
      <Navigation
        {...profile}
        page={page}
        weekly={!cycles && page === 'planning'}
      />
      <FocusPanel />
      {page === 'goals' ? (
        <Plan selected={route.split('/')[2]} subGoal={route.split('/')[3]} />
      ) : (
        <div className={styles.form}>
          {cycles ? <Cycles /> : <Overview key={page} page={page} />}
        </div>
      )}
    </>
  );
}

function checkIntervals(input: HTMLInputElement) {
  if (
    input.name === 'intervals' &&
    !repeatDays('2000-01-01', 'Spaced repetition', 0, input.value).length
  )
    return 'Start at 1 and enter up to 100 increasing day numbers, no higher than 3650.';
}
