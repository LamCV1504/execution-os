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
import { focusApi } from './services/apis/focus.api';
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
  const [shift, move] = useState(0);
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

const localClock = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Ho_Chi_Minh',
});
function HomeHero({
  open,
  slots,
  filter,
  now,
}: {
  open: Entry[];
  slots: Slot[];
  filter: string;
  now: number;
}) {
  const session = focusApi.useSnapshotQuery().data?.active;
  const today = dayOf(now);
  const agenda = slots
    .flatMap((slot) => {
      const unit = open.find((u) => u.id === slot.workingUnitId);
      if (!unit || slot.confirmed) return [];
      const start = Date.parse(
        slot.day + 'T' + (slot.clock ?? '00:00') + ':00+07:00',
      );
      const end = start + slot.minutes * 60000;
      if (slot.clock ? end <= now : slot.day !== today) return [];
      return [
        {
          unit,
          slot,
          start,
          end,
          rank: !slot.clock ? 2 : start <= now ? 0 : 1,
        },
      ];
    })
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        (a.rank === 0 ? b.start - a.start : a.start - b.start),
    );
  const pick = agenda[0];
  const unit = session
    ? open.find((u) => u.id === session.workingUnitId)
    : (pick?.unit ?? open.find((u) => u.status === 'IN_PROGRESS'));
  const slot = session
    ? slots.find((s) => s.id === session.scheduleId)
    : pick?.slot;
  const label = session
    ? session.status === 'PAUSED'
      ? 'Paused'
      : 'Focusing'
    : pick
      ? ['On now', 'Up next', 'Anytime today'][pick.rank]
      : unit
        ? 'Continue working'
        : 'No upcoming slots';
  return (
    <Card surface="frost" className={styles.hero}>
      <div className={styles.heroTop}>
        <span>
          {new Date(today).toLocaleDateString('en-GB', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            timeZone: 'UTC',
          })}
        </span>
        <time>{localClock.format(now)}</time>
      </div>
      <div className={styles.heroBody}>
        <strong className={styles.signal}>{label}</strong>
        <h2>
          {session?.task ?? unit?.title ?? 'Plan your next focus session'}
        </h2>
        {unit && <Text tone="secondary">{unit.taskTitle}</Text>}
        {slot ? (
          <strong>
            {slot.day !== today &&
              new Date(slot.day).toLocaleDateString('en-GB', {
                day: 'numeric',
                month: 'short',
                timeZone: 'UTC',
              }) + ' · '}
            {slot.clock
              ? slot.clock +
                ' – ' +
                localClock.format(
                  Date.parse(slot.day + 'T' + slot.clock + ':00+07:00') +
                    slot.minutes * 60000,
                )
              : 'Anytime'}{' '}
            · {slot.minutes} min
          </strong>
        ) : (
          !session && (
            <Text>
              {unit
                ? 'Outside schedule'
                : 'Choose a working unit and a time in Weekly Plan.'}
            </Text>
          )
        )}
      </div>
      <div className={styles.actions}>
        {session ? (
          <Button onClick={() => window.dispatchEvent(new Event('show-focus'))}>
            Return to timer
          </Button>
        ) : (
          unit && <Button onClick={() => focus(unit, slot?.id)}>Focus</Button>
        )}
        <a href="#/planning/week">Weekly plan →</a>
      </div>
      <div className={styles.heroFoot}>
        {filter || 'All areas'} ·{' '}
        {agenda.filter((item) => item.slot.day === today).length} open slots
        today
      </div>
    </Card>
  );
}
function WeekStats({
  days,
  today,
}: {
  days: ReturnType<typeof activity>['grid'];
  today: string;
}) {
  const [index, select] = useState(() =>
    days.findIndex((d) => d.day === today),
  );
  const start = index - (index % 7);
  const week = days.slice(start, start + 7);
  const selected = days[index];
  const hours = (ms: number) => Number((ms / 3600000).toFixed(2)) + 'h';
  const peak = Math.max(1, ...week.map((d) => d.ms));
  const labels = ['Focus', 'Pomodoros', 'Units'];
  const date = (day: string, options: Intl.DateTimeFormatOptions) =>
    new Date(day).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' });
  return (
    <Card surface="frost">
      <div className={styles.form}>
        <div className={styles.weekNav}>
          <button
            aria-label="Previous week"
            disabled={!start}
            onClick={() => select(index - 7)}
          >
            ‹
          </button>
          <strong>
            {start === days.length - 7
              ? 'This week'
              : date(week[0].day, { day: 'numeric', month: 'short' })}{' '}
            · {date(week[6].day, { month: 'long', year: 'numeric' })}
          </strong>
          <button
            aria-label="Next week"
            disabled={start + 7 >= days.length}
            onClick={() =>
              select(
                Math.min(
                  index + 7,
                  days.findIndex((d) => d.day === today),
                ),
              )
            }
          >
            ›
          </button>
        </div>
        <div className={styles.weekTotals}>
          {labels.map((label, i) => (
            <div key={label}>
              <strong>
                {i === 0
                  ? hours(week.reduce((n, d) => n + d.ms, 0))
                  : week.reduce((n, d) => n + d.values[i], 0)}
              </strong>
              <span>{label}</span>
            </div>
          ))}
        </div>
        <div className={styles.weekDays}>
          {week.map((d, i) => (
            <button
              key={d.day}
              aria-label={d.day + ' · ' + hours(d.ms)}
              aria-pressed={index === start + i}
              disabled={d.day > today}
              onClick={() => select(start + i)}
            >
              <span>
                {date(d.day, { weekday: 'narrow' })}
                <b>{Number(d.day.slice(-2))}</b>
              </span>
              <i style={{ height: Math.max(2, (54 * d.ms) / peak) }} />
            </button>
          ))}
        </div>
        <div aria-live="polite" className={styles.daySummary}>
          <strong>
            {date(selected.day, {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
            })}{' '}
            · {hours(selected.ms)} focused
          </strong>
          <span>
            {selected.values[1]} Pomodoros · {selected.values[2]} units
            completed
          </span>
          {selected.rule?.rest ? (
            <span>Rest day · streaks protected</span>
          ) : (
            selected.rule?.values.map((goal, i) =>
              goal > 0 ? (
                <span key={i}>
                  Target: {goal} {metrics[i]}{' '}
                  {selected.rule?.primary === i ? '· Primary' : ''}{' '}
                  {selected.values[i] >= goal ? '· Reached' : ''}
                </span>
              ) : null,
            )
          )}
          <a href={'#/insights/history?date=' + selected.day}>View day →</a>
        </div>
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
  const filter = page !== 'planning' && areas.includes(area) ? area : '';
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

  const scheduled = (u: Entry) =>
    data.slots.some((s) => s.workingUnitId === u.id && s.day === today) ||
    !!(u.scheduledAt && dayOf(u.scheduledAt) === today);
  const slots = data.slots
    .filter((s) => s.day === today)
    .sort((a, b) => (a.clock ?? '99').localeCompare(b.clock ?? '99'));
  const times = (u: Entry) => slots.filter((s) => s.workingUnitId === u.id);
  const current = open
    .filter((u) => scheduled(u) || u.status === 'IN_PROGRESS')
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
  const controls = (
    <div className={page === 'home' ? styles.homeControls : styles.filters}>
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
    <section className={styles.homeLead} aria-label="Today at a glance">
      <div className={styles.homeColumn}>
        <HomeHero open={open} slots={data.slots} filter={filter} now={now} />
        <Card surface="frost">
          <div className={styles.form}>
            <div className={styles.agendaHeader}>
              <Heading as="h2" size="md">
                Today’s agenda
              </Heading>
              {controls}
            </div>
            {current.length ? (
              current.map(row)
            ) : (
              <Text>
                No scheduled work. <a href="#/planning/week">Plan this week</a>{' '}
                or choose a unit below.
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
        {goalProgress}
      </div>
      <aside className={styles.homeColumn}>
        <WeekStats key={today} days={days} today={today} />
        {heatmap}
        <CurrentCycle />
      </aside>
    </section>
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
  const cycles = page === 'planning' && route !== '#/planning/week';
  return (
    <>
      <Navigation
        {...profile}
        page={page}
        weekly={!cycles && page === 'planning'}
      />
      <FocusPanel />
      {page === 'goals' ? (
        <Plan selected={route.split('/')[2]} />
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
