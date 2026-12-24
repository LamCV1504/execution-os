import {
  Button,
  Icon,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@execution-os/design-system';
import { useContext, useState } from 'react';
import { AppearanceContext } from './appearance/Appearance';
import { agendaApi, dayOf } from './agenda';
import styles from './Navigation.module.scss';

const groups = [
  ['Home', 'home'],
  ['Goals', 'target'],
  ['Planning', 'calendar'],
  ['Insights', 'bar-chart'],
] as const;
export type Profile = { email?: string; signOut?: () => void };
function Notifications({ today }: { today: string }) {
  const { data, isError } = agendaApi.useAgendaQuery(undefined, {
    pollingInterval: 60000,
  });
  const upcoming =
    data?.slots
      .filter((s) => s.day === today && !s.confirmed)
      .sort((a, b) => (a.clock ?? '99').localeCompare(b.clock ?? '99')) ?? [];
  return (
    <Popover>
      <PopoverTrigger aria-label="Notifications" className={styles.bell}>
        <Icon name="bell" size={22} />
        {upcoming.length > 0 && <b>{upcoming.length}</b>}
      </PopoverTrigger>
      <PopoverContent align="end">
        <div className={styles.account}>
          <strong>Today’s schedule</strong>
          {isError
            ? 'Schedule unavailable'
            : !data
              ? 'Loading…'
              : !upcoming.length
                ? 'No pending slots today.'
                : upcoming.map((s) => (
                    <span key={s.id}>
                      {s.clock ?? 'Anytime'} · {s.minutes} min
                    </span>
                  ))}
          <a href="#/planning/week">Open weekly plan</a>
        </div>
      </PopoverContent>
    </Popover>
  );
}
export function Navigation({
  page,
  weekly,
  email,
  signOut,
}: Profile & { page: string; weekly: boolean }) {
  const [expanded, expand] = useState(false);
  const [privateMode, hide] = useState(false);
  const [profile, showProfile] = useState(false);
  const appearance = useContext(AppearanceContext);
  const name = email?.split('@')[0] || (signOut ? 'Account' : 'Demo');
  const title =
    groups.find(([label]) => label.toLowerCase() === page)?.[0] ?? 'Home';
  const today = dayOf(Date.now());
  return (
    <>
      <header className={styles.header}>
        <a href="#/home" className={styles.brand} aria-label="Execution OS">
          <b>E</b>
          <span>Execution OS</span>
        </a>
        {page === 'planning' && (
          <nav
            data-fg="bar"
            className={styles.sections}
            aria-label="Planning sections"
          >
            <a href="#/planning" aria-current={!weekly ? 'page' : undefined}>
              Cycles
            </a>
            <a
              href="#/planning/week"
              aria-current={weekly ? 'page' : undefined}
            >
              Weekly Plan
            </a>
          </nav>
        )}
        <div className={styles.tools}>
          {!privateMode && <Notifications today={today} />}
          <Popover open={profile} onOpenChange={showProfile}>
            <PopoverTrigger
              className={styles.profile}
              aria-label="User account"
            >
              <b>{name[0].toUpperCase()}</b>
              <span>{name}</span>
              <Icon name="down" size={14} />
            </PopoverTrigger>
            <PopoverContent align="end">
              <div className={styles.account}>
                <strong>{email || name}</strong>
                <Button
                  variant="secondary"
                  onClick={() => {
                    hide(!privateMode);
                    showProfile(false);
                  }}
                >
                  {privateMode ? 'Show workspace' : 'Hide workspace'}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    showProfile(false);
                    appearance();
                  }}
                >
                  Appearance
                </Button>
                {signOut && <Button onClick={signOut}>Sign out</Button>}
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </header>
      <nav
        data-fg="sidebar"
        className={styles.rail}
        data-expanded={expanded}
        data-private={privateMode}
        aria-label="Main"
      >
        <button
          aria-label={expanded ? 'Collapse navigation' : 'Expand navigation'}
          aria-expanded={expanded}
          onClick={() => expand(!expanded)}
        >
          <Icon name={expanded ? 'collapse' : 'expand'} size={21} />
        </button>
        {groups.map(([label, icon]) => (
          <a
            key={label}
            title={label}
            aria-label={label}
            href={'#/' + label.toLowerCase()}
            aria-current={title === label ? 'page' : undefined}
          >
            <Icon name={icon} size={21} />
            <span>{label}</span>
          </a>
        ))}
      </nav>
    </>
  );
}
