import { useEffect, useState } from 'react';
import { type Goal, overlaps } from '@execution-os/contracts';
import {
  Alert,
  Card,
  Button,
  Text,
  Field,
  Input,
  Form,
  FormActions,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@execution-os/design-system';
import {
  agendaApi,
  activity,
  dayOf,
  minutes,
  type Entry,
  type Agenda,
  type Slot,
} from './agenda';
import { ScheduleStatus } from './ScheduleStatus';
import { focusApi } from './services/apis/focus.api';
import { CycleGoals } from './CycleGoals';
import { dayPlan } from './homeSchedule';
import styles from './App.module.scss';

const localClock = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Ho_Chi_Minh',
});
const tabs = ['Timeline', 'Week', 'Cycle'];
type Props = {
  now: number;
  units: Entry[];
  goals: Goal[];
  data: Agenda;
  stats: ReturnType<typeof activity>;
  focus: (u: Entry, id?: string) => void;
};
export function Home({ now, units, goals, data, stats, focus }: Props) {
  const today = dayOf(now);
  const [tab, setTab] = useState('Timeline');
  const [selected, select] = useState(today);
  const [edit, setEdit] = useState<Slot>();
  const session = focusApi.useSnapshotQuery().data?.active;
  const plan = dayPlan(today, now, units, data.slots, data.history);
  const view =
    selected === today
      ? plan
      : dayPlan(selected, now, units, data.slots, data.history);
  const { pick } = plan;
  const unit =
    pick?.unit ??
    plan.extra[0] ??
    (!plan.rows.length
      ? units.find(
          (u) =>
            u.eligible &&
            u.status === 'IN_PROGRESS' &&
            !data.slots.some((s) => s.workingUnitId === u.id && s.day > today),
        )
      : undefined);
  const stat = stats.grid.find((d) => d.day === today)!;
  const planned = new Map<string, number>();
  for (const slot of data.slots)
    planned.set(slot.day, (planned.get(slot.day) ?? 0) + slot.minutes);
  const todayPlan = planned.get(today) ?? 0;
  const complete = plan.done.length;
  const total = plan.rows.length;
  const label = session
    ? session.status === 'PAUSED'
      ? 'Paused'
      : 'Focusing'
    : pick
      ? ['Due now', 'Past due', 'Up next', 'Anytime today'][pick.rank]
      : unit
        ? 'Suggested next'
        : total && complete === total
          ? 'All done'
          : total
            ? 'Review schedule'
            : 'Plan today';
  const context = (u: Entry) =>
    [
      goals.find((g) => g.id === u.goalId)?.title,
      data.steps.find((s) => s.id === u.mid)?.title,
      u.taskTitle,
    ]
      .filter(Boolean)
      .join(' · ');
  function choose(day: string) {
    select(day);
    setTab('Timeline');
  }
  const groups = view.rows.filter((r) => !r.done && !view.missed.includes(r));
  const extra = units.filter(
    (u) =>
      u.eligible &&
      u.status !== 'COMPLETED' &&
      !view.rows.some((r) => r.unit.id === u.id) &&
      !view.extra.includes(u),
  );
  function row(r: (typeof view.rows)[number]) {
    const { slot, unit } = r;
    return (
      <div
        key={slot.id}
        className={styles.timelineRow}
        data-current={r.rank === 0 && !r.done}
      >
        <time>{slot.clock?.slice(0, 5) ?? 'Anytime'}</time>
        <div>
          <strong>{unit.title}</strong>
          <Text size="sm" tone="secondary">
            {unit.taskTitle} · {slot.minutes} min
          </Text>
          <ScheduleStatus slot={slot} history={data.history} />
          {!r.done && unit.eligible && !session && (
            <div className={styles.actions}>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setEdit(slot)}
              >
                Reschedule
              </Button>
              <Button size="sm" onClick={() => focus(unit, slot.id)}>
                Focus
              </Button>
            </div>
          )}
        </div>
      </div>
    );
  }
  const untimed = (u: Entry) => (
    <div key={u.id} className={styles.cardHeader}>
      <strong>{u.title}</strong>
      {!session && (
        <Button size="sm" onClick={() => focus(u)}>
          Focus
        </Button>
      )}
    </div>
  );
  const nowLine = selected === today && (
    <div className={styles.nowLine}>{localClock.format(now)} · Now</div>
  );
  return (
    <>
      <section
        className={styles.homeLead}
        aria-label="Today at a glance"
        data-panel={tab}
      >
        <Card surface="frost" className={styles.hero}>
          <div className={styles.heroTop}>
            <span>
              {new Date(today).toLocaleDateString('en-GB', {
                weekday: 'long',
                month: 'short',
                day: 'numeric',
                timeZone: 'UTC',
              })}
            </span>
            <time>{localClock.format(now)}</time>
          </div>
          <div className={styles.dayScore}>
            <strong>{total ? complete + ' / ' + total : stat.values[2]}</strong>{' '}
            {total ? 'slots completed today' : 'units completed today'}
            {!!total && (
              <progress
                aria-label="Today’s schedule"
                value={complete}
                max={total}
              />
            )}
          </div>
          <div className={styles.weekTotals}>
            <div>
              <strong>{minutes(stat.ms)}</strong>
              <span>Focus time</span>
            </div>
            <div>
              <strong>{stat.values[1]}</strong>
              <span>Pomodoros</span>
            </div>
            <div>
              <strong>{stat.values[2]}</strong>
              <span>Units done</span>
            </div>
            <div title={comparison(stat.ms, todayPlan)}>
              <strong>{ratio(stat.ms, todayPlan)}</strong>
              <span>Focus vs plan</span>
            </div>
          </div>
          <div className={styles.cta}>
            <div className={styles.cardHeader}>
              <strong
                className={styles.signal}
                data-late={!session && pick?.rank === 1}
              >
                {label}
              </strong>
              {!session && pick && (
                <span>
                  {pick.slot.clock &&
                    pick.slot.clock.slice(0, 5) +
                      ' – ' +
                      localClock.format(pick.end) +
                      ' · '}
                  {pick.slot.minutes} min
                </span>
              )}
            </div>
            <h2>
              {session?.task ??
                unit?.title ??
                (total && complete === total
                  ? 'Today’s plan is complete'
                  : total
                    ? 'No available slots'
                    : 'Choose your first task')}
            </h2>
            {!session && unit && <Text tone="secondary">{context(unit)}</Text>}
            <div className={styles.actions}>
              {session ? (
                <Button
                  onClick={() => window.dispatchEvent(new Event('show-focus'))}
                >
                  Return to timer
                </Button>
              ) : unit ? (
                <>
                  {pick && (
                    <Button
                      variant="secondary"
                      onClick={() => setEdit(pick.slot)}
                    >
                      Reschedule
                    </Button>
                  )}
                  <Button onClick={() => focus(unit, pick?.slot.id)}>
                    {pick?.rank === 2 ? 'Start early' : 'Start focus'}
                  </Button>
                </>
              ) : (
                <>
                  {!!total && (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        choose(today);
                        requestAnimationFrame(() =>
                          document
                            .getElementById('daily-timeline')
                            ?.scrollIntoView({ block: 'start' }),
                        );
                      }}
                    >
                      Review today
                    </Button>
                  )}
                  <a
                    href={
                      total && complete === total
                        ? '#/planning/week?tomorrow'
                        : '#/planning/week'
                    }
                  >
                    {total && complete === total
                      ? 'Plan tomorrow'
                      : 'Weekly plan'}{' '}
                    →
                  </a>
                </>
              )}
            </div>
          </div>
        </Card>
        <div className={styles.mobileTabs}>
          {tabs.map((t) => (
            <Button
              key={t}
              aria-pressed={tab === t}
              variant={tab === t ? 'primary' : 'secondary'}
              onClick={() => setTab(t)}
            >
              {t}
            </Button>
          ))}
        </div>
        <div className={styles.weekPanel}>
          <WeekStats
            planned={planned}
            days={stats.grid}
            today={today}
            stats={stats}
            selectedDay={selected}
            onDay={choose}
          />
        </div>
        <div id="daily-timeline" className={styles.timelinePanel}>
          <Card surface="frost">
            <div className={styles.form}>
              <div className={styles.cardHeader}>
                <h2>{selected === today ? 'Today’s timeline' : selected}</h2>
                {selected !== today ? (
                  <Button variant="secondary" onClick={() => choose(today)}>
                    Back to today
                  </Button>
                ) : (
                  <a href="#/planning/week">Weekly plan ↗</a>
                )}
              </div>
              {!!view.done.length && (
                <details>
                  <summary>✓ {view.done.length} completed</summary>
                  {view.done.map(row)}
                </details>
              )}
              {!!view.missed.length && (
                <details>
                  <summary>{view.missed.length} missed</summary>
                  {view.missed.map(row)}
                </details>
              )}
              {groups.filter((r) => r.slot.clock && r.start <= now).map(row)}
              {nowLine}
              {groups.filter((r) => r.slot.clock && r.start > now).map(row)}
              {!view.rows.length && !view.extra.length && (
                <Text>No scheduled work.</Text>
              )}
              {groups.filter((r) => !r.slot.clock).map(row)}
              {view.extra.map(untimed)}
              {selected === today && !!extra.length && (
                <details>
                  <summary>Other available units ({extra.length})</summary>
                  <div className={styles.form}>{extra.map(untimed)}</div>
                </details>
              )}
            </div>
          </Card>
        </div>
        <div className={styles.cyclePanel}>
          <CycleGoals
            goals={goals}
            units={units}
            today={today}
            steps={data.steps}
            todayIds={
              new Set([
                ...plan.rows.map((r) => r.unit.id),
                ...plan.extra.map((u) => u.id),
              ])
            }
          />
        </div>
        {edit && (
          <MoveSlot
            slot={edit}
            slots={data.slots}
            close={() => setEdit(undefined)}
          />
        )}
      </section>
    </>
  );
}
function MoveSlot({
  slot,
  slots,
  close,
}: {
  slot: Slot;
  slots: Slot[];
  close: () => void;
}) {
  const [write, result] = agendaApi.useWriteSlotMutation();
  const [conflict, setConflict] = useState(false);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent>
        <DialogTitle>Reschedule</DialogTitle>
        <DialogDescription>
          Move this {slot.minutes} min slot. The original schedule is kept for
          review.
        </DialogDescription>
        <Form
          className={styles.form}
          onChange={() => setConflict(false)}
          onSubmit={async (e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const day = String(form.get('day')),
              clock = String(form.get('clock')) || null;
            const body = {
              day,
              clock,
              workingUnitId: slot.workingUnitId,
              minutes: slot.minutes,
              reason: String(form.get('reason')),
            };
            if (
              !conflict &&
              slots.some((s) => s.id !== slot.id && overlaps(s, body))
            ) {
              setConflict(true);
              return;
            }
            if (!(await write({ id: slot.id, body })).error) close();
          }}
        >
          <Field label="Day">
            <Input type="date" name="day" required defaultValue={slot.day} />
          </Field>
          <Field label="Time (optional)">
            <Input type="time" name="clock" defaultValue={slot.clock ?? ''} />
          </Field>
          <Field label="Reason">
            <Input name="reason" maxLength={250} />
          </Field>
          {conflict && (
            <Alert variant="warning">This overlaps another slot.</Alert>
          )}
          {result.isError && (
            <Alert variant="danger">Could not move this slot.</Alert>
          )}
          <FormActions>
            <Button variant="secondary" type="button" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" disabled={result.isLoading}>
              {conflict ? 'Move anyway' : 'Save'}
            </Button>
          </FormActions>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
function ratio(ms: number, plan: number) {
  return plan ? Math.floor((ms / (plan * 60000)) * 100) + '%' : '—';
}
function comparison(ms: number, plan: number) {
  return (
    minutes(ms) +
    ' focused · ' +
    (plan ? plan + ' min planned · ' + ratio(ms, plan) : 'No plan')
  );
}
function WeekStats({
  planned,
  selectedDay,
  onDay,
  stats,
  days,
  today,
}: {
  planned: Map<string, number>;
  selectedDay: string;
  onDay: (day: string) => void;
  stats: Props['stats'];
  days: ReturnType<typeof activity>['grid'];
  today: string;
}) {
  const [weekDay, selectDay] = useState(selectedDay);
  useEffect(() => selectDay(selectedDay), [selectedDay]);
  const index = days.findIndex((d) => d.day === weekDay);
  const select = (i: number) => selectDay(days[i].day);
  const start = index - (index % 7);
  const week = days.slice(start, start + 7);
  const selected = days[index];
  const hours = (ms: number) => Number((ms / 3600000).toFixed(2)) + 'h';
  const selectedPlan = planned.get(selected.day) ?? 0;
  const labels = ['Focus', 'Pomodoros', 'Units'];
  const date = (day: string, options: Intl.DateTimeFormatOptions) =>
    new Date(day).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' });
  return (
    <Card surface="frost">
      <div className={styles.form}>
        <h2>Weekly activity</h2>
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
        <div className={styles.weekChart}>
          <div className={styles.chartTitle}>Focus time / planned time</div>
          <div className={styles.weekDays}>
            {week.map((d, i) => {
              const plan = planned.get(d.day) ?? 0;
              const label = d.day + ' · ' + comparison(d.ms, plan);
              return (
                <button
                  key={d.day}
                  aria-label={label}
                  title={label}
                  aria-pressed={index === start + i}
                  disabled={d.day > today}
                  onClick={() => {
                    select(start + i);
                    onDay(d.day);
                  }}
                >
                  <span>
                    {date(d.day, { weekday: 'narrow' })}
                    <b>{Number(d.day.slice(-2))}</b>
                  </span>
                  <i
                    className={styles.glassTrack}
                    data-empty={!plan}
                    aria-hidden="true"
                  >
                    <i
                      className={styles.glassFill}
                      style={{
                        height: plan
                          ? Math.min(100, (d.ms / (plan * 60000)) * 100) + '%'
                          : 0,
                      }}
                    />
                  </i>
                  <strong>{ratio(d.ms, plan)}</strong>
                </button>
              );
            })}
          </div>
        </div>
        <div aria-live="polite" className={styles.daySummary}>
          <strong>
            {date(selected.day, {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
            })}{' '}
            · {comparison(selected.ms, selectedPlan)}
          </strong>
          <span>
            {selected.values[1]} Pomodoros · {selected.values[2]} units
            completed
          </span>
          <span>
            Current streak: {stats.streak} days · Target streak:{' '}
            {stats.targetRun} days
          </span>
          <a href={'#/insights/history?date=' + selected.day}>View day →</a>
        </div>
      </div>
    </Card>
  );
}
