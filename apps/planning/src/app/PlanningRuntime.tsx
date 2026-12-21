import { useEffect, useState, type ReactNode } from 'react';
import { Alert, Text } from '@execution-os/design-system';
import { startPlanningMocks } from '../mocks/start-browser';

export function PlanningRuntime({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState(__PERSONAL__ ? 'ready' : 'loading');

  useEffect(() => {
    if (__PERSONAL__) return;
    let live = true;
    void startPlanningMocks().then(
      () => {
        if (live) setStatus('ready');
      },
      () => {
        if (live) setStatus('error');
      },
    );
    return () => {
      live = false;
    };
  }, []);

  if (status === 'error') {
    return (
      <Alert variant="danger">
        Could not start the Planning demo. Reload to retry.
      </Alert>
    );
  }
  if (status === 'loading')
    return <Text role="status">Starting Planning…</Text>;
  return children;
}
