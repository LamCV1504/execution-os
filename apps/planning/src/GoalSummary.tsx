import { type Goal, goalPercent } from '@execution-os/contracts';
import { Button, Card, Heading, Text } from '@execution-os/design-system';
import { completion, Execution, label } from './GoalOverview';
import type { Step } from './services/apis/goals/goals.api';
import type { UnitFocus } from './WorkingUnits';
import styles from './App.module.scss';

export function GoalSummary({
  goal,
  steps,
  tab,
  totals,
  add,
  edit,
  locked,
}: {
  goal: Goal;
  steps: Step[];
  tab: string;
  totals: UnitFocus['totals'];
  add: () => void;
  edit: () => void;
  locked: boolean;
}) {
  const outcome = goalPercent(goal.measure, steps);
  const branches = steps.map((m) => ({
    m,
    units: (m.tasks ?? []).flatMap((t) => t.workingUnits ?? []),
  }));
  const units = branches.flatMap((b) => b.units);
  const valid = units.filter((u) => u.status !== 'CANCELLED');
  const effort = (items: typeof units) =>
    items.reduce((n, u) => n + (totals?.[u.id]?.elapsedMs ?? 0), 0);
  const duration = (items: typeof units) =>
    totals ? Math.round(effort(items) / 60000) + ' min' : '—';
  const sessions = valid.reduce((n, u) => n + (totals?.[u.id]?.count ?? 0), 0);
  const estimate = valid.reduce((n, u) => n + (u.estimatedSessions ?? 0), 0);
  if (tab === 'outcomes')
    return (
      <Card surface="frost">
        <div className={styles.cardHeader}>
          <Heading as="h3" size="md">
            Outcome
          </Heading>
          <Button disabled={locked} onClick={edit}>
            {goal.measure ? 'Update outcome' : 'Set outcome'}
          </Button>
        </div>
        {goal.measure ? (
          <>
            <strong>{outcome === null ? '—' : outcome + '%'}</strong>
            {goal.measure.mode === 'numeric' ? (
              <div className={styles.goalStats}>
                <div>
                  Baseline<strong>{goal.measure.baseline}</strong>
                </div>
                <div>
                  Current<strong>{goal.measure.current}</strong>
                </div>
                <div>
                  Target<strong>{goal.measure.target}</strong>
                </div>
              </div>
            ) : (
              <Text>
                {goal.measure.mode === 'weighted'
                  ? 'Based on the relative weight of completed sub-goals.'
                  : 'Manually updated percentage.'}
              </Text>
            )}
          </>
        ) : (
          <Text>
            Set a measurable result, enter a percentage or use weighted
            sub-goals.
          </Text>
        )}
      </Card>
    );
  const insights = tab === 'insights';
  return (
    <>
      <Card surface="frost">
        <div className={styles.goalStats}>
          {insights ? (
            <>
              <div>
                Sessions / estimate
                <strong>
                  {totals ? sessions : '—'} / {estimate || '—'}
                </strong>
              </div>
              <div>
                Effort
                <strong>
                  {estimate && totals
                    ? Math.round((100 * sessions) / estimate) + '%'
                    : '—'}
                </strong>
              </div>
            </>
          ) : (
            <>
              <div>
                Outcome<strong>{outcome === null ? '—' : outcome + '%'}</strong>
              </div>
              <div>
                Sub-goals done<strong>{completion(steps).display}</strong>
              </div>
            </>
          )}
          <div>
            Focus time<strong>{duration(units)}</strong>
          </div>
        </div>
        <Execution rows={units} />
        {insights && (
          <Text size="sm" tone="secondary">
            Effort compares logged sessions with estimates on non-cancelled
            units. Focus time includes retained history.
          </Text>
        )}
      </Card>
      <Card surface="frost">
        <div className={styles.cardHeader}>
          <Heading as="h3" size="md">
            {insights ? 'Focus by sub-goal' : 'Sub-goals'}
          </Heading>
          {!insights && <Button onClick={add}>Add sub-goal</Button>}
        </div>
        {!branches.length && (
          <Text tone="secondary">
            Add a sub-goal, then create a task and its first working unit.
          </Text>
        )}
        {branches.map(({ m, units }) => (
          <a
            className={styles.stepLink}
            key={m.id}
            href={'#/goals/' + goal.id + '/' + m.id}
          >
            <div>
              <strong>{m.title}</strong>
              <Text size="sm" tone="secondary">
                {label(m.status)}
                {m.dueDate ? ' · ' + m.dueDate.slice(0, 10) : ''}
                {m.archivedAt ? ' · Archived' : ''}
              </Text>
            </div>
            {insights ? (
              <strong>{duration(units)}</strong>
            ) : (
              <Execution rows={units} />
            )}
            <span aria-hidden="true">→</span>
          </a>
        ))}
      </Card>
    </>
  );
}
