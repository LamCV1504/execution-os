import { Form, FormActions } from '@execution-os/design-system';
import { useState } from 'react';
import type { FocusSession } from '@execution-os/contracts';
import {
  Button,
  Card,
  Field,
  Heading,
  Input,
  Select,
  Text,
} from '@execution-os/design-system';
import {
  agendaApi,
  dayOf,
  focusByDay,
  minutes,
  offset,
  type Entry,
} from './agenda';
import { useCycleSnapshot } from './Cycles';
import { Adherence } from './ScheduleStatus';
import styles from './App.module.scss';

type Span = { start: string; end: string };
function HistoryEdit({ session: s }: { session: FocusSession }) {
  const [edit, result] = agendaApi.useEditHistoryMutation();
  return (
    <Form
      className={styles.actions}
      onSubmit={(e) => {
        e.preventDefault();
        void edit({
          id: s.id,
          body: {
            note: String(new FormData(e.currentTarget).get('note') ?? ''),
          },
        });
      }}
    >
      <Field label="Session note">
        <Input
          name="note"
          maxLength={2000}
          defaultValue={s.note ?? ''}
          onChange={() => result.reset()}
        />
      </Field>
      {result.isError && <Text>Could not update session.</Text>}
      {result.isSuccess && <Text>Saved</Text>}
      <FormActions>
        <Button disabled={result.isLoading}>Save note</Button>
        {s.status === 'COMPLETED' && (
          <Button
            type="button"
            variant="secondary"
            disabled={result.isLoading}
            onClick={() => {
              if (
                confirm(
                  'Exclude this session from statistics permanently? The original time and working unit will remain in history.',
                )
              )
                void edit({ id: s.id, body: { invalidate: true } });
            }}
          >
            Invalidate
          </Button>
        )}
      </FormActions>
    </Form>
  );
}
function pauseMs(s: FocusSession) {
  return (s.pauses ?? []).reduce(
    (sum, p) =>
      sum +
      Math.max(
        0,
        Date.parse(p.endedAt ?? s.endedAt ?? p.startedAt) -
          Date.parse(p.startedAt),
      ),
    0,
  );
}
function exportHistory(
  rows: FocusSession[],
  span: Span,
  format: 'csv' | 'json',
) {
  const records = rows.map((s) => ({
    id: s.id,
    task: s.task,
    workingUnitId: s.workingUnitId ?? '',
    mode: s.mode ?? 'pomodoro',
    status: s.status,
    startedAt: s.startedAt,
    endedAt: s.endedAt,
    recordedMs: s.elapsedMs,
    creditedMs: s.status === 'COMPLETED' ? s.elapsedMs : 0,
    pauseMs: pauseMs(s),
    reasons: s.pauses?.map((p) => p.reason).join('; ') ?? '',
    note: s.note ?? '',
  }));
  if (!records.length) return;
  const cell = (value: unknown) => {
    const raw = String(value ?? '');
    return (
      '"' +
      (/^[\s]*[=+@-]/.test(raw) ? "'" : '') +
      raw.replaceAll('"', '""') +
      '"'
    );
  };
  const content =
    format === 'json'
      ? JSON.stringify({ span, sessions: records }, null, 2)
      : '\uFEFF' +
        [Object.keys(records[0]), ...records.map((r) => Object.values(r))]
          .map((row) => row.map(cell).join(','))
          .join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob([content], {
      type: format === 'json' ? 'application/json' : 'text/csv;charset=utf-8',
    }),
  );
  a.download = 'focus-' + span.start + '-' + span.end + '.' + format;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function period(day: string, type: string): Span {
  if (type === 'Week') {
    const start = offset(day, -((new Date(day).getUTCDay() + 6) % 7));
    return { start, end: offset(start, 6) };
  }
  if (type === 'Month') {
    const start = day.slice(0, 7) + '-01';
    return { start, end: offset(offset(start, 32).slice(0, 7) + '-01', -1) };
  }
  return { start: day, end: day };
}
function report(
  span: Span,
  history: FocusSession[],
  totals: Map<string, number>,
) {
  const rows = history.filter(
    (s) =>
      s.endedAt &&
      dayOf(s.endedAt) >= span.start &&
      dayOf(s.endedAt) <= span.end,
  );
  const days = [];
  let ms = 0;
  for (let date = span.start; date <= span.end; date = offset(date, 1)) {
    const value = totals.get(date) ?? 0;
    days.push({ date, value });
    ms += value;
  }
  return {
    rows,
    days,
    ms,
    full: rows.filter(
      (s) =>
        s.status === 'COMPLETED' &&
        (s.mode ?? 'pomodoro') === 'pomodoro' &&
        s.elapsedMs >= s.plannedSeconds * 1000,
    ).length,
    cancelled: rows.filter((s) => s.status === 'CANCELLED').length,
    pauses: rows.reduce(
      (n, s) => (s.status === 'INVALIDATED' ? n : n + (s.pauses?.length ?? 0)),
      0,
    ),
    interrupted: rows.reduce(
      (n, s) => (s.status === 'INVALIDATED' ? n : n + pauseMs(s)),
      0,
    ),
  };
}
const options = (names: string[]) =>
  names.map((value) => ({ value, label: value }));
export function Insights({
  slots,
  day,
  goals,
  units,
  history,
}: {
  day: string;
  goals: { id: string; title: string }[];
  units: Entry[];
  history: FocusSession[];
  slots: import('./agenda').Slot[];
}) {
  const { data } = useCycleSnapshot(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const cycles = (data?.cycles ?? [])
    .filter((c) => c.status !== 'DRAFT')
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
  const [type, setType] = useState('Day'),
    [anchor, setAnchor] = useState(day),
    [cycleId, setCycle] = useState('');
  const [goal, setGoal] = useState('all'),
    [unit, setUnit] = useState('all'),
    [mode, setMode] = useState('All timers'),
    [status, setStatus] = useState('All statuses'),
    [search, setSearch] = useState('');
  const cycle = cycles.find((c) => c.id === cycleId) ?? cycles[0];
  const prior = cycles.find((c) => cycle && c.endDate < cycle.startDate);
  const span =
    type === 'Cycle' && cycle
      ? { start: cycle.startDate, end: cycle.endDate }
      : period(anchor, type);
  const previous =
    type === 'Cycle'
      ? prior
        ? { start: prior.startDate, end: prior.endDate }
        : null
      : period(offset(span.start, -1), type);
  const visible = units.filter((u) => goal === 'all' || u.goalId === goal);
  const filtered = history
    .filter((s) => {
      const u = units.find((i) => i.id === s.workingUnitId);
      return (
        (goal === 'all' || (u?.goalId ?? s.goalId) === goal) &&
        (unit === 'all' || s.workingUnitId === unit) &&
        (mode === 'All timers' || (s.mode ?? 'pomodoro') === mode) &&
        (status === 'All statuses' || status === s.status) &&
        [s.task, s.checklistTitle, u?.taskTitle, u?.title, s.note]
          .join(' ')
          .toLowerCase()
          .includes(search.trim().toLowerCase())
      );
    })
    .sort((a, b) => (b.endedAt ?? '').localeCompare(a.endedAt ?? ''));
  const totals = focusByDay(filtered);
  const current = report(span, filtered, totals),
    before = previous && report(previous, filtered, totals);
  const max = Math.max(1, ...current.days.map((d) => d.value));
  const clock = (date: string) =>
    new Date(date).toLocaleTimeString('en-GB', {
      timeZone: 'Asia/Ho_Chi_Minh',
    });
  return (
    <Card surface="frost">
      <div className={styles.form}>
        <Adherence
          slots={slots.filter(
            (s) =>
              visible.some((u) => u.id === s.workingUnitId) &&
              (unit === 'all' || s.workingUnitId === unit),
          )}
          history={history}
          start={span.start}
          end={span.end}
        />
        <Heading as="h2" size="md">
          Focus history
        </Heading>
        <div className={styles.actions}>
          {['Day', 'Week', 'Month', 'Cycle'].map((t) => (
            <Button
              key={t}
              disabled={t === 'Cycle' && !cycle}
              variant={type === t ? 'primary' : 'secondary'}
              onClick={() => setType(t)}
            >
              {t}
            </Button>
          ))}
          {type === 'Cycle' && cycle ? (
            <Field label="Cycle">
              <Select
                value={cycle.id}
                onValueChange={setCycle}
                options={cycles.map((c) => ({ label: c.title, value: c.id }))}
              />
            </Field>
          ) : (
            <Field label="Date">
              <Input
                type="date"
                value={anchor}
                onChange={(e) => {
                  if (e.target.value && e.target.value.length === 10)
                    setAnchor(e.target.value);
                }}
              />
            </Field>
          )}
        </div>
        <div className={styles.metrics}>
          <Field label="Goal">
            <Select
              value={goal}
              onValueChange={(v) => {
                setGoal(v);
                setUnit('all');
              }}
              options={[
                { label: 'All goals', value: 'all' },
                ...goals.map((g) => ({ label: g.title, value: g.id })),
              ]}
            />
          </Field>
          <Field label="Working unit">
            <Select
              value={unit}
              onValueChange={setUnit}
              options={[
                { label: 'All units', value: 'all' },
                ...visible.map((u) => ({ label: u.title, value: u.id })),
              ]}
            />
          </Field>
          <Field label="Timer">
            <Select
              value={mode}
              onValueChange={setMode}
              options={options([
                'All timers',
                'pomodoro',
                'countdown',
                'stopwatch',
              ])}
            />
          </Field>
          <Field label="Status">
            <Select
              value={status}
              onValueChange={setStatus}
              options={options([
                'All statuses',
                'COMPLETED',
                'CANCELLED',
                'INVALIDATED',
              ])}
            />
          </Field>
          <Field label="Search history">
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Task, unit or checklist"
            />
          </Field>
        </div>
        <strong>
          {span.start} — {span.end} · {minutes(current.ms)} focused
        </strong>
        <Text>
          {current.full} full Pomodoros · {current.pauses} pauses ·{' '}
          {current.cancelled} cancelled ·{' '}
          {Math.round(current.interrupted / 1000)} seconds paused
        </Text>
        {before && previous ? (
          <Text>
            Previous {type.toLowerCase()} · {previous.start} — {previous.end}:{' '}
            {minutes(before.ms)} · {before.full} full Pomodoros · Change:{' '}
            {current.ms > before.ms ? '+' : ''}
            {minutes(current.ms - before.ms)}
          </Text>
        ) : (
          <Text>No previous cycle</Text>
        )}
        {type !== 'Day' && (
          <div className={styles.trend} aria-label="Daily focus minutes">
            {current.days.map((d) => (
              <button
                type="button"
                key={d.date}
                title={d.date + ' · ' + minutes(d.value)}
                aria-label={'Show ' + d.date + ' · ' + minutes(d.value)}
                onClick={() => {
                  setAnchor(d.date);
                  setType('Day');
                }}
              >
                <span
                  style={{ height: Math.max(2, (100 * d.value) / max) + '%' }}
                />
              </button>
            ))}
          </div>
        )}
        <strong>
          {type === 'Day'
            ? 'Sessions ending on ' + anchor
            : 'Sessions in period'}{' '}
          · {current.rows.length}
        </strong>
        {!current.rows.length ? (
          <Text>No matching sessions.</Text>
        ) : (
          <div className={styles.actions}>
            <Button
              variant="secondary"
              onClick={() => exportHistory(current.rows, span, 'csv')}
            >
              Export CSV
            </Button>
            <Button
              variant="secondary"
              onClick={() => exportHistory(current.rows, span, 'json')}
            >
              Export JSON
            </Button>
          </div>
        )}
        {current.rows.map((s) => (
          <div className={styles.task} key={s.id}>
            <strong>
              {s.task} · {minutes(s.elapsedMs)}{' '}
              {s.status === 'INVALIDATED'
                ? '· Invalidated — excluded'
                : s.status === 'CANCELLED'
                  ? '· Cancelled'
                  : ''}
            </strong>
            <Text>
              {dayOf(s.startedAt)} {clock(s.startedAt)} →{' '}
              {s.endedAt && dayOf(s.endedAt)} {s.endedAt && clock(s.endedAt)} ·{' '}
              {s.mode ?? 'pomodoro'}
            </Text>
            {s.checklistTitle && <Text>{s.checklistTitle}</Text>}
            <Text>
              {s.scheduleId ? 'Scheduled session' : 'Outside schedule'}
            </Text>
            {s.pauses?.map((p) => (
              <Text key={p.startedAt}>Pause · {p.reason}</Text>
            ))}
            {!!s.pauses?.length && (
              <Text>Paused: {Math.round(pauseMs(s) / 1000)} seconds</Text>
            )}
            <HistoryEdit key={s.note} session={s} />
          </div>
        ))}
      </div>
    </Card>
  );
}
