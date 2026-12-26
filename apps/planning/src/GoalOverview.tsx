import { useState } from 'react';
import {
  cycleToday,
  GoalStatus,
  goalPercent,
  type Goal,
} from '@execution-os/contracts';
import {
  Icon,
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverClose,
  Alert,
  Button,
  Card,
  Checkbox,
  Field,
  Input,
  Select,
  Text,
} from '@execution-os/design-system';
import { agendaApi } from './agenda';
import styles from './App.module.scss';

export function completion(rows: { status: string }[]) {
  const valid = rows.filter((r) => r.status !== 'CANCELLED');
  const done = valid.filter((r) => r.status === 'COMPLETED').length;
  return {
    done,
    total: valid.length,
    ratio: valid.length ? Math.round((done * 100) / valid.length) : null,
    display: valid.length ? done + ' / ' + valid.length : '—',
  };
}
export const label = (value: string) =>
  value.toLowerCase().replaceAll('_', ' ');
export function Execution({ rows }: { rows: { status: string }[] }) {
  const { display, ratio } = completion(rows);
  return (
    <div className={styles.execution}>
      <span>Execution · {display} units</span>
      <strong>{ratio === null ? '—' : ratio + '%'}</strong>
      {ratio !== null && (
        <progress
          aria-label="Working units completed"
          value={ratio}
          max={100}
        />
      )}
    </div>
  );
}
const fields = ['Outcome', 'Sub-goals', 'Execution', 'Target date'];
const pref = 'planning.goal.fields';
export function GoalOverview({
  list,
  archive,
  add,
  change,
}: {
  list: Goal[];
  archive: boolean;
  add: () => void;
  change: () => void;
}) {
  const { data, isError } = agendaApi.useAgendaQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const [search, find] = useState('');
  const [area, setArea] = useState('');
  const [status, setStatus] = useState('all');
  const [hidden, setHidden] = useState(
    () =>
      new Set((localStorage.getItem(pref) ?? '').split('|').filter(Boolean)),
  );
  const [view, setView] = useState(() =>
    localStorage.getItem('planning.goal.view') === 'list' ? 'list' : 'grid',
  );
  const areas = [...new Set(list.map((g) => g.area || 'General'))].sort();
  const visible = list.filter(
    (g) =>
      (!area || area === (g.area || 'General')) &&
      (status === 'all' || g.status === status) &&
      g.title.toLocaleLowerCase().includes(search.toLocaleLowerCase().trim()),
  );
  const filtering = !!area || status !== 'all' || !!search;
  function clear() {
    find('');
    setArea('');
    setStatus('all');
  }
  const unitsByGoal = new Map<string, NonNullable<typeof data>['units']>();
  for (const u of data?.units ?? []) {
    const rows = unitsByGoal.get(u.goalId) ?? [];
    rows.push(u);
    unitsByGoal.set(u.goalId, rows);
  }
  function renderGoal(g: Goal) {
    const steps = data?.steps.filter((s) => s.goalId === g.id) ?? [];
    const units = unitsByGoal.get(g.id) ?? [];
    const outcome = goalPercent(g.measure, steps);
    const due = g.targetDate?.slice(0, 10);
    const overdue =
      due &&
      due < cycleToday() &&
      !g.archivedAt &&
      !['COMPLETED', 'CANCELLED'].includes(g.status);
    return (
      <a key={g.id} href={'#/goals/' + g.id}>
        <Card surface="frost">
          <div className={styles.cardHeader}>
            <Text size="sm" tone="secondary">
              {g.area || 'General'}
            </Text>
            <span className={styles.state} data-active={g.status === 'ACTIVE'}>
              {label(g.status)}
            </span>
          </div>
          <h3>{g.title}</h3>
          {!hidden.has('Outcome') && g.measure && data && (
            <Text>
              Outcome ·{' '}
              {g.measure.mode === 'numeric'
                ? g.measure.current + ' / ' + g.measure.target
                : outcome === null
                  ? '—'
                  : outcome + '%'}
            </Text>
          )}
          {!hidden.has('Execution') && data && <Execution rows={units} />}
          <div className={styles.cardHeader}>
            {!hidden.has('Sub-goals') && data && (
              <Text size="sm">{completion(steps).display} sub-goals</Text>
            )}
            {!hidden.has('Target date') && due && (
              <span data-overdue={!!overdue}>
                {overdue ? 'Overdue' : 'Due'} · {due}
              </span>
            )}
          </div>
        </Card>
      </a>
    );
  }
  return (
    <section
      aria-label={archive ? 'Archived goals' : 'Goals'}
      className={styles.goalSection}
    >
      <div className={styles.goalBar}>
        <Button variant="secondary" onClick={change}>
          {archive ? 'Back to goals' : 'Archived'}
        </Button>
        <Popover>
          <PopoverTrigger
            className={styles.toolIcon}
            aria-label="Filter goals"
            title={archive ? 'Filter archived goals' : 'Filter goals'}
            data-filtering={filtering}
          >
            <Icon name="filter" size={20} />
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className={styles.goalOptions}
            aria-label="Goal filters"
          >
            <strong>
              {archive ? 'Filter archived goals' : 'Filter goals'}
            </strong>
            <Field label="Search goals">
              <Input
                type="search"
                placeholder="Search by title"
                value={search}
                onChange={(e) => find(e.target.value)}
              />
            </Field>
            <Field label="Area">
              <Select
                value={area ? 'area:' + area : 'all'}
                onValueChange={(v) => setArea(v === 'all' ? '' : v.slice(5))}
                options={[
                  { value: 'all', label: 'All areas' },
                  ...areas.map((a) => ({ value: 'area:' + a, label: a })),
                ]}
              />
            </Field>
            <Field label="Status">
              <Select
                value={status}
                onValueChange={setStatus}
                options={[
                  { value: 'all', label: 'All statuses' },
                  ...Object.values(GoalStatus).map((value) => ({
                    value,
                    label: label(value),
                  })),
                ]}
              />
            </Field>

            <div className={styles.actions}>
              <Button variant="secondary" onClick={clear} disabled={!filtering}>
                Clear filters
              </Button>
              <PopoverClose asChild>
                <Button>Done</Button>
              </PopoverClose>
            </div>
          </PopoverContent>
        </Popover>
        <Popover>
          <PopoverTrigger
            className={styles.toolIcon}
            aria-label="View options"
            title="Visible fields"
          >
            <Icon name="settings" size={20} />
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className={styles.goalOptions}
            aria-label="View options"
          >
            <strong>Visible fields</strong>
            {fields.map((f) => (
              <label key={f}>
                <Checkbox
                  checked={!hidden.has(f)}
                  onChange={() => {
                    const next = new Set(hidden);
                    if (next.has(f)) next.delete(f);
                    else next.add(f);
                    setHidden(next);
                    localStorage.setItem(pref, [...next].join('|'));
                  }}
                />
                {f}
              </label>
            ))}

            <div className={styles.actions}>
              <PopoverClose asChild>
                <Button>Done</Button>
              </PopoverClose>
            </div>
          </PopoverContent>
        </Popover>
        <div
          role="group"
          aria-label="View goals"
          data-fg="segments"
          className={styles.viewSwitch}
        >
          {(['grid', 'list'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              data-fg="segment"
              aria-label={mode === 'grid' ? 'Grid' : 'List'}
              title={mode === 'grid' ? 'Grid' : 'List'}
              aria-pressed={mode === view}
              onClick={() => {
                setView(mode);
                localStorage.setItem('planning.goal.view', mode);
              }}
            >
              <Icon name={mode} size={19} />
            </button>
          ))}
        </div>
        <Button variant="primary" onClick={add}>
          <Icon name="plus" size={17} /> Add goal
        </Button>
      </div>
      {isError && (
        <Alert variant="warning">
          Could not load progress. Open a goal to see its plan.
        </Alert>
      )}
      {filtering && (
        <div className={styles.actions}>
          <Text size="sm">
            {[search, area, status !== 'all' ? label(status) : '']
              .filter(Boolean)
              .join(' · ')}
          </Text>
          <Button variant="secondary" size="sm" onClick={clear}>
            Clear filters
          </Button>
        </div>
      )}
      {visible.length ? (
        <div className={styles.goalCards} data-view={view}>
          {visible.map(renderGoal)}
        </div>
      ) : (
        <Text tone="secondary">
          {filtering
            ? 'No matching goals.'
            : archive
              ? 'No archived goals.'
              : 'Add your first goal to start planning.'}
        </Text>
      )}
    </section>
  );
}
