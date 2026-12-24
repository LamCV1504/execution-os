import { Checkbox, Form, FormActions } from '@execution-os/design-system';
import { useState } from 'react';
import {
  initialBudget,
  cycleReview,
  budgetTotals,
  checkpointDate,
  outstanding,
  type CycleCommand,
  type CycleTarget,
  type PlanningCycle,
} from '@execution-os/contracts';
import {
  Alert,
  Button,
  Field,
  Heading,
  Input,
  Select,
  Text,
} from '@execution-os/design-system';
import styles from './App.module.scss';

const hours = (n: number) => Number((n / 60).toFixed(2)) + ' h';
export function CycleResources({
  cycle: c,
  targets,
  save,
  busy,
  reviewing,
}: {
  cycle: PlanningCycle;
  targets: CycleTarget[];
  busy: boolean;
  reviewing: boolean;
  save: (command: CycleCommand, form?: HTMLFormElement) => Promise<void>;
}) {
  const b = c.budget ?? initialBudget();
  const totals = budgetTotals(b);
  const [useShare, asPercent] = useState(false);
  const available = targets.filter(outstanding);
  const editable =
    !reviewing && (c.status === 'ACTIVE' || c.status === 'DRAFT');
  const id = c.id;
  const baseline = b.original;
  const usable = b.minutes - totals.reserved;
  const percent = useShare && usable > 0;
  return (
    <section className={styles.form} aria-label={'Resources for ' + c.title}>
      <div className={styles.metrics}>
        {[
          ['Total budget', hours(b.minutes)],
          ['Buffer · ' + b.buffer + '%', hours(totals.reserved)],
          ['Allocated', hours(totals.allocated)],
          [
            totals.remaining < 0 ? 'Over budget' : 'Unallocated',
            hours(Math.abs(totals.remaining)),
          ],
        ].map(([title, value]) => (
          <div key={title}>
            <Text tone="secondary">{title}</Text>
            <Heading as="h4" size="md">
              {value}
            </Heading>
          </div>
        ))}
      </div>
      {totals.remaining < 0 && (
        <Alert variant="warning">
          Allocations exceed available time by {hours(-totals.remaining)}.
          Adjust the plan or keep the extra work.
        </Alert>
      )}
      {editable && (
        <details open={!b.minutes}>
          <summary>Time budget & checkpoints</summary>
          <Form
            check={checkPoints}
            key={[
              b.minutes,
              b.buffer,
              b.checkpoints.map((p) => p.percent),
            ].join(':')}
            className={styles.actions}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void save({
                action: 'budget',
                id,
                minutes: Math.round(Number(f.get('hours')) * 60),
                buffer: Number(f.get('buffer')),
                checkpoints: String(f.get('points'))
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .map(Number),
              });
            }}
          >
            <Field label="Budget (hours)">
              <Input
                name="hours"
                type="number"
                min={0}
                max={166666}
                step="0.01"
                required
                defaultValue={Number((b.minutes / 60).toFixed(2))}
              />
            </Field>
            <Field label="Buffer (%)">
              <Input
                name="buffer"
                type="number"
                min={0}
                max={100}
                required
                defaultValue={b.buffer}
              />
            </Field>
            <Field label="Checkpoints (%)">
              <Input
                name="points"
                placeholder="25, 50, 75"
                pattern="[0-9, ]*"
                defaultValue={b.checkpoints.map((p) => p.percent).join(', ')}
              />
            </Field>
            <FormActions>
              <Button disabled={busy}>Save budget</Button>
            </FormActions>
          </Form>
        </details>
      )}
      <Heading as="h4" size="md">
        Sub-goals
      </Heading>
      {b.targets.map((t) => {
        const actual = Math.round((t.actualMs ?? 0) / 60000);
        const items = c.items.filter(
          (i) => i.subGoalId === t.id && i.status !== 'CANCELLED',
        );
        return (
          <div key={t.id} className={styles.task}>
            <strong>
              {t.goal} / {t.title}
              {t.added ? ' · Added mid-cycle' : ''}
            </strong>
            {!!t.carryCount && (
              <Text>
                Carried sub-goal ×{t.carryCount} · {t.reason}
              </Text>
            )}
            <Text>
              {t.minutes ? hours(t.minutes) + ' planned' : 'Needs a new budget'}{' '}
              · {hours(actual)} focused ·{' '}
              {items.filter((i) => i.status === 'COMPLETED').length}/
              {items.length} units done
            </Text>
            {t.minutes > 0 && (
              <progress
                aria-label={'Time spent on ' + t.title}
                max={t.minutes}
                value={Math.min(actual, t.minutes)}
              />
            )}
          </div>
        );
      })}
      {editable &&
        (available.length ? (
          <>
            <Form
              className={styles.actions}
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const amount = Number(f.get('amount'));
                void save({
                  action: 'allocate',
                  id,
                  subGoalId: String(f.get('target')),
                  minutes: Math.round(
                    percent ? (usable * amount) / 100 : amount * 60,
                  ),
                });
              }}
            >
              <Field label="Sub-goal">
                <Select
                  name="target"
                  key={available[0].id}
                  defaultValue={available[0].id}
                  options={available.map((t) => ({
                    value: t.id,
                    label: t.goal + ' / ' + t.title,
                  }))}
                />
              </Field>
              <Field
                label={
                  percent ? 'Share of available time (%)' : 'Allocation (hours)'
                }
              >
                <Input
                  key={String(percent)}
                  type="number"
                  name="amount"
                  min={0.01}
                  step="0.01"
                  max={percent ? 100 : 166666}
                  required
                />
              </Field>
              <label>
                <Checkbox
                  checked={percent}
                  disabled={usable <= 0}
                  onCheckedChange={(v) => asPercent(v === true)}
                />{' '}
                Use % after buffer
              </label>
              <FormActions>
                <Button disabled={busy || (percent && usable <= 0)}>
                  Set allocation
                </Button>
              </FormActions>
            </Form>
            <Text tone="secondary">
              Includes open units and future units under this sub-goal. Saving
              again replaces its budget.
            </Text>
          </>
        ) : (
          <Text>Create a sub-goal in Goals to allocate time.</Text>
        ))}
      <details>
        <summary>
          Checkpoints · {b.checkpoints.filter((p) => p.recorded).length}/
          {b.checkpoints.length}
        </summary>
        {b.checkpoints.map((p) => (
          <div className={styles.task} key={p.percent}>
            <strong>
              {p.percent}% · {checkpointDate(c, p.percent)}
            </strong>
            {p.recorded ? (
              <Text>
                {p.recorded} · {p.note}
              </Text>
            ) : editable && c.status === 'ACTIVE' ? (
              <Form
                className={styles.actions}
                onSubmit={(e) => {
                  e.preventDefault();
                  void save({
                    action: 'checkpoint',
                    id,
                    percent: p.percent,
                    note: String(new FormData(e.currentTarget).get('note')),
                  });
                }}
              >
                <Field label={'Review ' + p.percent + '%'}>
                  <Input name="note" required maxLength={2000} />
                </Field>
                <FormActions>
                  <Button disabled={busy}>Record checkpoint</Button>
                </FormActions>
              </Form>
            ) : (
              <Text>Not recorded</Text>
            )}
          </div>
        ))}
      </details>
      {baseline && (
        <details>
          <summary>Original plan & changes</summary>
          <Text>
            {hours(baseline.minutes)} · {baseline.buffer}% buffer ·{' '}
            {baseline.unitIds.length} units
          </Text>
          {baseline.targets.map((t) => (
            <Text key={t.id}>
              {t.goal} / {t.title} · {hours(t.minutes)}
            </Text>
          ))}
          {b.changes?.map((change, i) => (
            <Text key={i}>
              {change.date} · {change.description}
            </Text>
          ))}
        </details>
      )}
      {(reviewing || c.status === 'CLOSED') && (
        <div className={styles.form}>
          <Heading as="h4" size="md">
            Review summary
          </Heading>
          <div className={styles.metrics}>
            {cycleReview(c).map((r) => (
              <section className={styles.task} key={r.label}>
                <strong>
                  {r.label} · {r.count - r.unfinished}/{r.count} done
                </strong>
                <Text>
                  {hours(r.actual / 60000)} focused · {hours(r.planned / 60000)}{' '}
                  estimated
                </Text>
                <Text>
                  Carry-over by units:{' '}
                  {r.unitRate === null ? '—' : r.unitRate + '%'}
                </Text>
                <Text>
                  Unused estimate on open units:{' '}
                  {r.timeRate === null
                    ? '—'
                    : hours(r.remaining / 60000) + ' (' + r.timeRate + '%)'}
                </Text>
              </section>
            ))}
          </div>
          <Text tone="secondary">
            Estimates use 25 minutes per planned session. Cancelled units are
            excluded.
          </Text>
        </div>
      )}
    </section>
  );
}

function checkPoints(input: HTMLInputElement) {
  if (input.name !== 'points' || !input.value.trim()) return;
  const points = input.value.split(',').map(Number);
  if (
    points.some((n) => !Number.isInteger(n) || n < 1 || n > 99) ||
    new Set(points).size !== points.length
  )
    return 'Enter unique percentages from 1 to 99, separated by commas.';
}
