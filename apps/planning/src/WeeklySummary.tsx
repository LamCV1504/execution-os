import { Form, FormActions } from '@execution-os/design-system';
import { useState } from 'react';
import { baseApi } from '@execution-os/api-client';
import {
  Alert,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  Field,
  Heading,
  Input,
  Select,
  Text,
} from '@execution-os/design-system';
import type {
  WeekPlan,
  WeekReport,
  WeekCommand,
} from '@execution-os/contracts';
import { minutes, type Entry } from './agenda';
import { weekEnd } from '@execution-os/contracts';
import styles from './App.module.scss';

const api = baseApi
  .enhanceEndpoints({ addTagTypes: ['Week', 'Agenda', 'Focus', 'Plan'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      week: builder.query<{ plan: WeekPlan; report: WeekReport }, string>({
        query: (start) => '/weeks/' + start,
        transformResponse: ({
          data,
        }: {
          data: { plan: WeekPlan; report: WeekReport };
        }) => data,
        providesTags: (_, __, id) => [
          { type: 'Week', id },
          'Agenda',
          'Focus',
          'Plan',
        ],
      }),
      updateWeek: builder.mutation<
        unknown,
        { start: string; command: WeekCommand }
      >({
        query: ({ start, command }) => ({
          url: '/weeks/' + start,
          method: 'POST',
          body: command,
        }),
        invalidatesTags: (_, __, { start }) => [{ type: 'Week', id: start }],
      }),
    }),
  });

const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

function ContinueNextWeek({
  start,
  report,
  units,
}: {
  start: string;
  report: WeekReport;
  units: Entry[];
}) {
  const next = weekEnd(start);
  const {
    currentData: data,
    isError,
    isFetching,
  } = api.useWeekQuery(next, { refetchOnMountOrArgChange: true });
  const [save, state] = api.useUpdateWeekMutation();
  const remaining = report.rows.filter(
    (r) => !r.completed && units.some((u) => u.id === r.id),
  );
  if (!remaining.length) return null;
  if (isError)
    return <Alert variant="warning">Could not load next week.</Alert>;
  if (!data) return <Text>Loading next week…</Text>;
  return (
    <div className={styles.form}>
      <Heading as="h3" size="md">
        Unfinished · week of {next}
      </Heading>
      <Text tone="secondary">
        Allocate time without copying the unit or its slots. Leave blank to
        decide later.
      </Text>
      {remaining.map((row) => {
        const existing = data.report.rows.find((r) => r.id === row.id);
        if (existing?.planned)
          return (
            <Text key={row.id}>
              {row.title} · Already planned: {existing.planned} min
            </Text>
          );
        const estimate =
          Math.max(row.planned, row.committed) -
          Math.floor(row.actualMs / 60000);
        return (
          <Form
            key={row.id}
            className={styles.actions}
            onSubmit={(event) => {
              event.preventDefault();
              void save({
                start: next,
                command: {
                  action: 'continue',
                  unitId: row.id,
                  minutes: Number(
                    new FormData(event.currentTarget).get('minutes'),
                  ),
                  revision: data.plan.revision,
                },
              });
            }}
          >
            <Field label={row.title + ' · minutes'}>
              <Input
                type="number"
                name="minutes"
                min={1}
                max={10080}
                required
                defaultValue={estimate > 0 ? estimate : undefined}
              />
            </Field>
            <FormActions>
              <Button
                disabled={isFetching || state.isLoading || !!data.plan.review}
                variant="secondary"
              >
                Continue next week
              </Button>
            </FormActions>
          </Form>
        );
      })}
      {state.isError && (
        <Alert variant="warning">
          Next week changed. Check the latest allocations before retrying.
        </Alert>
      )}
    </div>
  );
}
function Breakdown({
  report,
  committed,
}: {
  report: WeekReport;
  committed: boolean;
}) {
  return (
    <div className={styles.form}>
      {['Committed', 'Additional'].map((label, i) => {
        const rows = report.rows.filter((row) =>
          i === 0 ? row.committed > 0 : !row.committed,
        );
        if (!rows.length) return null;
        return (
          <section key={label}>
            <strong>
              {committed ? label : 'Draft'} ·{' '}
              {rows.filter((r) => r.completed).length}/{rows.length} completed
            </strong>
            {rows.map((row) => (
              <div key={row.id} className={styles.task}>
                <strong>{row.title}</strong>
                <Text tone="secondary">
                  {row.committed} min committed · {row.planned} min planned ·{' '}
                  {row.scheduled} min scheduled · {minutes(row.actualMs)}{' '}
                  focused
                </Text>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}

export function WeeklySummary({
  days,
  units,
}: {
  days: string[];
  units: Entry[];
}) {
  const start = days[0];
  const {
    currentData: data,
    isError,
    refetch,
    isFetching,
  } = api.useWeekQuery(start, {
    refetchOnMountOrArgChange: true,
    pollingInterval: 60000,
  });
  const [update, { isLoading }] = api.useUpdateWeekMutation();
  const [modal, open] = useState<
    'Capacity' | 'Allocate time' | 'Commit plan' | 'Review week' | null
  >(null);
  const [error, setError] = useState('');
  if (isError)
    return (
      <Alert variant="warning">
        Week unavailable. <Button onClick={() => refetch()}>Retry</Button>
      </Alert>
    );
  if (!data) return <Text>Loading week…</Text>;
  const { plan, report } = data;
  const { capacity, revision, commitment, review } = plan;
  const daily = days.map((day) =>
    sum(report.slots.filter((s) => s.day === day).map((s) => s.minutes)),
  );
  const budget = sum(capacity);
  const planned = sum(report.rows.map((r) => r.planned));
  const committed = sum(report.rows.map((r) => r.committed));
  const actual = sum(report.rows.map((r) => r.actualMs));
  const busy = isLoading || isFetching;
  async function apply(command: WeekCommand) {
    setError('');
    const response = await update({ start, command });
    if (response.error) {
      setError('Could not save. Check the latest plan and retry.');
      return;
    }
    open(null);
  }
  return (
    <section className={styles.form} aria-label="Week summary">
      <div className={styles.metrics}>
        {[
          ['Capacity', budget + ' min'],
          ['Planned', planned + ' min'],
          ['Committed', commitment ? committed + ' min' : 'Draft'],
          ['Focused', minutes(actual)],
        ].map(([name, value]) => (
          <div key={name}>
            <Text tone="secondary">{name}</Text>
            <Heading as="h3" size="md">
              {value}
            </Heading>
          </div>
        ))}
      </div>
      <div className={styles.weekLoad}>
        {daily.map((n, i) => (
          <div key={days[i]} data-over={n > capacity[i]}>
            <strong>{labels[i]}</strong>
            <progress
              aria-label={labels[i] + ' scheduled minutes'}
              max={capacity[i] || 1}
              value={Math.min(n, capacity[i] || 1)}
            />
            <span>
              {n} / {capacity[i]} min
            </span>
            {n > capacity[i] && <strong>+{n - capacity[i]} over</strong>}
          </div>
        ))}
      </div>
      {Math.max(planned, sum(daily)) > budget && (
        <Alert variant="warning">
          Over weekly capacity by {Math.max(planned, sum(daily)) - budget} min.
          You can still schedule work.
        </Alert>
      )}
      <div className={styles.actions}>
        <Button variant="secondary" onClick={() => open('Capacity')}>
          Capacity
        </Button>
        <Button
          variant="secondary"
          disabled={!units.length}
          onClick={() => open('Allocate time')}
        >
          Allocate time
        </Button>
        {!commitment ? (
          <Button
            disabled={!planned || busy}
            onClick={() => open('Commit plan')}
          >
            Commit plan
          </Button>
        ) : !review ? (
          <Button onClick={() => open('Review week')}>Review week</Button>
        ) : (
          <strong>Reviewed</strong>
        )}
      </div>
      {error && !modal && <Alert variant="danger">{error}</Alert>}
      <details>
        <summary>Plan vs actual · {report.rows.length} units</summary>
        <Breakdown report={report} committed={!!commitment} />
        {report.rows
          .filter((r) => Object.hasOwn(plan.allocations, r.id))
          .map((row) => (
            <Button
              key={row.id}
              disabled={busy}
              variant="secondary"
              onClick={() =>
                apply({
                  action: 'allocate',
                  unitId: row.id,
                  minutes: 0,
                  revision,
                })
              }
            >
              Use scheduled minutes for {row.title}
            </Button>
          ))}
      </details>
      {commitment && (
        <details>
          <summary>Original commitment · {committed} min</summary>
          <Text>Original capacity: {sum(commitment.capacity)} min</Text>
          {Object.entries(commitment.allocations).map(([id, n]) => (
            <Text key={id}>
              {commitment.titles[id]} · {n} min
            </Text>
          ))}
          {commitment.slots.map((s) => (
            <Text key={s.id}>
              {s.day} · {s.clock ?? 'Anytime'} ·{' '}
              {commitment.titles[s.workingUnitId]} · {s.minutes} min
            </Text>
          ))}
        </details>
      )}
      {review && (
        <details>
          <summary>Saved review</summary>
          <Text>{review.notes}</Text>
          <Breakdown report={review.report} committed />
          <ContinueNextWeek
            start={start}
            report={review.report}
            units={units}
          />
        </details>
      )}
      <Dialog
        open={!!modal}
        onOpenChange={(show) => {
          if (!show && !isLoading) {
            open(null);
            setError('');
          }
        }}
      >
        {modal && (
          <DialogContent>
            <DialogTitle>{modal}</DialogTitle>
            <DialogDescription>
              {modal === 'Capacity'
                ? 'Available focus minutes per day. Zero means a rest day.'
                : modal === 'Allocate time'
                  ? 'Set a total budget for a unit, including any scheduled slots. No date required.'
                  : modal === 'Commit plan'
                    ? 'Save the original plan once. You can still change dates and add urgent work.'
                    : 'Save a final snapshot. Later edits will not rewrite this review.'}
            </DialogDescription>
            <Form
              className={styles.form}
              onSubmit={(event) => {
                event.preventDefault();
                const f = new FormData(event.currentTarget);
                if (modal === 'Capacity')
                  void apply({
                    action: 'capacity',
                    revision,
                    minutes: days.map((d) => Number(f.get(d))),
                  });
                if (modal === 'Allocate time')
                  void apply({
                    action: 'allocate',
                    revision,
                    unitId: String(f.get('unit')),
                    minutes: Number(f.get('minutes')),
                  });
                if (modal === 'Commit plan')
                  void apply({ action: 'commit', revision });
                if (modal === 'Review week')
                  void apply({
                    action: 'review',
                    revision,
                    notes: String(f.get('notes') ?? ''),
                  });
              }}
            >
              {modal === 'Capacity' && (
                <div className={styles.capacityFields}>
                  {days.map((d, i) => (
                    <Field key={d} label={labels[i]}>
                      <Input
                        name={d}
                        required
                        type="number"
                        min={0}
                        max={1440}
                        defaultValue={capacity[i]}
                      />
                    </Field>
                  ))}
                </div>
              )}
              {modal === 'Allocate time' && (
                <>
                  <Field label="Working unit">
                    <Select
                      name="unit"
                      defaultValue={units[0]?.id}
                      options={units.map((u) => ({
                        label: u.taskTitle + ' / ' + u.title,
                        value: u.id,
                      }))}
                    />
                  </Field>
                  <Field label="Weekly minutes">
                    <Input
                      type="number"
                      name="minutes"
                      min={1}
                      max={10080}
                      defaultValue={25}
                      required
                    />
                  </Field>
                </>
              )}
              {modal === 'Commit plan' && (
                <Text>
                  {planned} min planned · {sum(daily)} min scheduled
                </Text>
              )}
              {modal === 'Review week' && (
                <>
                  <Breakdown report={report} committed />
                  <Field label="Review notes">
                    <Input name="notes" maxLength={4000} />
                  </Field>
                </>
              )}
              {error && <Alert variant="danger">{error}</Alert>}
              <FormActions>
                <Button disabled={busy}>
                  {modal === 'Commit plan'
                    ? 'Confirm commitment'
                    : modal === 'Review week'
                      ? 'Save review'
                      : 'Save'}
                </Button>
              </FormActions>
            </Form>
          </DialogContent>
        )}
      </Dialog>
    </section>
  );
}
