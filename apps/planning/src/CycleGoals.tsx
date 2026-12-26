import { useState } from 'react';
import { goalPercent, type Goal } from '@execution-os/contracts';
import { Card, Heading, Button, Text } from '@execution-os/design-system';
import { useCycleSnapshot } from './Cycles';
import type { Agenda, Entry } from './agenda';
import styles from './App.module.scss';

function Progress({
  items,
  name,
}: {
  items: { status: string }[];
  name: string;
}) {
  const done = items.filter((i) => i.status === 'COMPLETED').length;
  return (
    <div className={styles.execution}>
      <span>{name}</span>
      <strong>
        {items.length ? Math.round((done * 100) / items.length) + '%' : '—'}
      </strong>
      {!!items.length && (
        <progress aria-label={name} max={items.length} value={done} />
      )}
    </div>
  );
}
export function CycleGoals({
  goals,
  steps,
  units,
  today,
  todayIds,
}: {
  goals: Goal[];
  steps: Agenda['steps'];
  units: Entry[];
  today: string;
  todayIds: Set<string>;
}) {
  const { data, isError } = useCycleSnapshot(undefined, {
    pollingInterval: 30000,
    refetchOnMountOrArgChange: true,
  });
  const [all, setAll] = useState(false);
  const cycle = data?.cycles.find(
    (c) => c.status === 'ACTIVE' || c.status === 'PENDING_REVIEW',
  );
  const items = cycle?.items.filter((i) => i.status !== 'CANCELLED') ?? [];
  const targetIds = new Set([
    ...items.map((i) => i.subGoalId),
    ...(cycle?.budget?.targets.map((t) => t.id) ?? []),
  ]);
  const ids = new Set(items.map((i) => i.unitId));
  const scoped = !!cycle && !all;
  const duration = cycle
    ? 1 + (Date.parse(cycle.endDate) - Date.parse(cycle.startDate)) / 86400000
    : 1;
  const elapsed = cycle
    ? Math.max(
        0,
        Math.min(
          duration,
          1 + (Date.parse(today) - Date.parse(cycle.startDate)) / 86400000,
        ),
      )
    : 0;
  const groups = goals.flatMap((g) => {
    const children = steps.filter(
      (m) => m.goalId === g.id && m.status !== 'CANCELLED',
    );
    const selected = children.filter((m) => !scoped || targetIds.has(m.id));
    const overall = units.filter((u) => u.goalId === g.id);
    const rows = overall.filter((u) => !scoped || ids.has(u.id));
    if (scoped && !selected.length && !rows.length) return [];
    const outcome = goalPercent(g.measure, children);
    const key = 'home.goal.' + (scoped ? cycle.id : 'all') + '.' + g.id;
    const saved = localStorage.getItem(key);
    return [
      <details
        key={key}
        className={styles.goalRow}
        open={
          saved === null
            ? rows.some((u) => todayIds.has(u.id))
            : saved === 'true'
        }
        onToggle={(e) => {
          localStorage.setItem(key, String(e.currentTarget.open));
        }}
      >
        <summary>
          <strong>{g.title}</strong>
          <Progress
            name={scoped ? 'Cycle execution' : 'Overall execution'}
            items={rows}
          />
        </summary>
        <div className={styles.form}>
          {outcome !== null && <Text>Outcome · {outcome}%</Text>}
          <Text>
            {rows.length
              ? rows.filter((u) => u.status === 'COMPLETED').length +
                ' / ' +
                rows.length +
                ' units'
              : 'No units yet'}
          </Text>
          {selected.map((m) => (
            <a key={m.id} href={'#/goals/' + g.id + '/' + m.id}>
              <Progress
                name={m.title}
                items={rows.filter((u) => u.mid === m.id)}
              />
            </a>
          ))}
          {scoped && (
            <Text>
              Overall execution ·{' '}
              {overall.length
                ? Math.round(
                    (100 *
                      overall.filter((u) => u.status === 'COMPLETED').length) /
                      overall.length,
                  ) + '%'
                : '—'}
            </Text>
          )}
          <a href={'#/goals/' + g.id}>Goal details ↗</a>
        </div>
      </details>,
    ];
  });
  return (
    <Card surface="frost">
      <div className={styles.form}>
        <div className={styles.cardHeader}>
          <Heading as="h2" size="md">
            Current cycle
          </Heading>
          <a href="#/planning">
            {cycle?.status === 'PENDING_REVIEW'
              ? 'Review cycle'
              : 'Manage cycles'}
          </a>
        </div>
        {cycle ? (
          <>
            <strong>{cycle.title}</strong>
            <Text>
              Day {elapsed} of {duration} · {duration - elapsed} days left
            </Text>
            <div className={styles.execution}>
              Time elapsed{' '}
              <strong>{Math.round((elapsed * 100) / duration)}%</strong>
              <progress
                aria-label="Time elapsed"
                value={elapsed}
                max={duration}
              />
            </div>
            <Progress name="Cycle execution" items={items} />
          </>
        ) : (
          <Text>
            {isError
              ? 'Cycle unavailable'
              : data
                ? 'No active cycle'
                : 'Loading…'}
          </Text>
        )}
        <div className={styles.cardHeader}>
          <strong>{scoped ? 'Goals in this cycle' : 'Active goals'}</strong>
          {cycle && (
            <Button size="sm" variant="secondary" onClick={() => setAll(!all)}>
              {all ? 'In cycle' : 'All active'}
            </Button>
          )}
        </div>
        {groups.length ? groups : <Text>No matching goals.</Text>}
        <a href="#/goals">View all goals ↗</a>
      </div>
    </Card>
  );
}
