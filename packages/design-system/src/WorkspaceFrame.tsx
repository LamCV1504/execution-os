import { useEffect, useState, type ReactNode } from 'react';
import styles from './WorkspaceFrame.module.scss';

const sections = [
  ['Home', 'M3 10 12 3l9 7v10H15v-7H9v7H3Z'],
  ['Goals', 'M21 12a9 9 0 1 1-9-9M17 12a5 5 0 1 1-5-5M12 12l9-9m-4 0v4h4'],
  ['Planning', 'M4 5h16v16H4ZM8 3v4m8-4v4M4 10h16M8 14h2m4 0h2M8 17h2'],
  ['Insights', 'M4 20V4m0 16h17M9 16v-5m5 5V5m5 11V8'],
];
export function WorkspaceFrame({ children }: { children: ReactNode }) {
  const [route, setRoute] = useState(location.hash);
  const [dark, toggle] = useState(
    () => localStorage.getItem('execution-theme') === 'dark',
  );
  useEffect(() => {
    const sync = () => {
      setRoute(location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.uiStyle = 'glass';
    root.dataset.theme = dark ? 'dark' : 'light';
    localStorage.setItem('execution-theme', root.dataset.theme);
  }, [dark]);
  const current =
    sections.find(([label]) => label.toLowerCase() === route.split('/')[1]) ??
    sections[0];
  return (
    <div className={styles.frame}>
      <aside className={styles.rail}>
        <a className={styles.brand} href="#/home">
          <span aria-hidden="true">✓</span>Execution OS
        </a>
        <nav aria-label="Main">
          {sections.map(([label, path]) => (
            <a
              key={label}
              href={'#/' + label.toLowerCase()}
              aria-current={current[0] === label ? 'page' : undefined}
            >
              <svg
                aria-hidden="true"
                width="21"
                height="21"
                viewBox="0 0 24 24"
                stroke="currentColor"
                fill="none"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={path} />
              </svg>
              {label}
            </a>
          ))}
        </nav>
      </aside>
      <div className={styles.content}>
        <header className={styles.top}>
          <h1>{current[0]}</h1>
          <button
            type="button"
            aria-pressed={dark}
            onClick={() => toggle(!dark)}
          >
            Dark mode
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}
