import { Component, type ReactNode, Suspense } from 'react';
import { Alert, Text, WorkspaceFrame } from '@execution-os/design-system';
import { lazyProvider } from './mf';

// ProviderBoundary catches the lazy() rejection that fires when a provider's
// remoteEntry.js can't be fetched (provider not running, network error,
// etc.). Without it any one missing provider unmounts the whole consumer
// tree. React has no built-in functional error boundary so this is a class.
// Wrap each <ProviderBoundary> in your router of choice if you need routing.
class ProviderBoundary extends Component<
  { children: ReactNode; name: string },
  { error: Error | null }
> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <Alert variant="danger">
          <p>
            Provider &quot;{this.props.name}&quot; unavailable:{' '}
            {this.state.error.message}
          </p>
        </Alert>
      );
    }
    return (
      <Suspense
        fallback={<Text role="status">Loading {this.props.name}…</Text>}
      >
        {this.props.children}
      </Suspense>
    );
  }
}

const PlanningApp = lazyProvider<{ embedded: boolean }>('planning', 'App');

export function App() {
  return (
    <WorkspaceFrame>
      <ProviderBoundary name="planning">
        <PlanningApp embedded />
      </ProviderBoundary>
    </WorkspaceFrame>
  );
}

export default App;
