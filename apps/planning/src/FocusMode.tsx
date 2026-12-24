import { useContext, useEffect, useState, type ReactNode } from 'react';
import type { FocusSession } from '@execution-os/contracts';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@execution-os/design-system';
import { FocusPreferences } from './appearance/Appearance';
import './focus.scss';

export function FocusMode({
  session,
  time,
  remaining,
  completed,
  minimize,
  toggle,
  children,
}: {
  session: FocusSession;
  time: string;
  remaining: number;
  completed: number;
  minimize: () => void;
  toggle: () => void;
  children: ReactNode;
}) {
  const prefs = useContext(FocusPreferences);
  const [zen, setZen] = useState(false);
  const [idle, setIdle] = useState(false);
  const paused = session.status === 'PAUSED';
  const stopwatch = session.mode === 'stopwatch';
  const progress = stopwatch
    ? (remaining % 60) / 60
    : Math.max(0, 1 - remaining / Math.max(1, session.plannedSeconds));
  const arc = 'M 83.123 416.877 A 236 236 0 1 1 416.877 416.877';
  useEffect(() => {
    let timer: number;
    function wake() {
      clearTimeout(timer);
      setIdle(false);
      if (!paused && (zen || prefs.autoHide))
        timer = window.setTimeout(() => setIdle(true), zen ? 1800 : 5000);
    }
    const events = ['pointermove', 'pointerdown', 'keydown', 'focusin'];
    wake();
    events.forEach((event) => window.addEventListener(event, wake));
    return () => {
      clearTimeout(timer);
      events.forEach((event) => window.removeEventListener(event, wake));
    };
  }, [paused, zen, prefs.autoHide]);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) minimize();
      }}
    >
      <DialogContent
        className="os-focus"
        data-idle={idle}
        data-zen={zen}
        data-style={prefs.style}
        style={{ backgroundColor: 'rgb(0 0 0 / ' + prefs.dim + '%)' }}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.target as HTMLElement).focus();
        }}
        onKeyDown={(event) => {
          if (event.code === 'Space' && event.target === event.currentTarget) {
            event.preventDefault();
            if (!event.repeat) toggle();
          }
        }}
      >
        <div className="os-focus-tools">
          <Button variant="secondary" onClick={minimize}>
            Minimize
          </Button>
          <Button
            variant="secondary"
            aria-pressed={zen}
            onClick={() => setZen(!zen)}
          >
            {zen ? 'Exit Zen' : 'Zen mode'}
          </Button>
        </div>
        <div
          className="os-focus-pane"
          data-fg="card"
          data-glass="clear"
          style={{ backdropFilter: 'blur(' + prefs.softness + 'px)' }}
        >
          <div className="os-dial">
            {prefs.style === 'Circular' && (
              <svg
                viewBox="0 0 500 500"
                role="progressbar"
                aria-label="Focus progress"
                aria-valuenow={Math.floor(progress * 100 + 1e-8)}
                fill="none"
                strokeWidth={prefs.stroke}
                strokeLinecap="round"
              >
                <path d={arc} stroke="#ffffff45" />
                {progress > 0 && (
                  <path
                    d={arc}
                    stroke="var(--color-accent)"
                    pathLength="100"
                    strokeDasharray="100 101"
                    strokeDashoffset={100 * (1 - progress)}
                  />
                )}
                <circle
                  cx="250"
                  cy="14"
                  r={6 + prefs.stroke / 2}
                  fill="var(--color-accent)"
                  stroke="white"
                  strokeWidth="2"
                  style={{
                    transform: 'rotate(' + (-135 + 270 * progress) + 'deg)',
                  }}
                />
              </svg>
            )}
            <strong
              role="timer"
              style={{
                fontSize:
                  'min(' +
                  prefs.size +
                  'px,' +
                  (time.length > 5 ? 23 : 28) +
                  'cqi)',
              }}
            >
              {time}
            </strong>
            <DialogTitle>
              {paused ? 'Paused' : stopwatch ? 'Stopwatch' : 'Focus'}
            </DialogTitle>
            {paused && <span>{session.pauses?.at(-1)?.reason}</span>}
          </div>
          <DialogDescription className="os-focus-task">
            {prefs.task ? (
              <>
                <strong>{session.task}</strong>
                {session.checklistTitle}
              </>
            ) : (
              'Focus session'
            )}
          </DialogDescription>
          {!stopwatch && prefs.progress && !zen && (
            <div
              className="os-dots"
              aria-label={(completed % 4) + ' of 4 Pomodoros completed'}
            >
              {[0, 1, 2, 3].map((i) => (
                <i key={i} data-done={i < completed % 4} />
              ))}
            </div>
          )}
        </div>
        <div className="os-focus-actions">{children}</div>
      </DialogContent>
    </Dialog>
  );
}
