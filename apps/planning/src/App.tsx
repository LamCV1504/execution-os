import { WorkspaceFrame, Text } from '@execution-os/design-system';
import styles from './App.module.scss';
import { PlanningProvider } from './app/PlanningProvider';
import { PlanningRuntime } from './app/PlanningRuntime';
import { Workspace } from './Workspace';
import { Dashboard } from './Dashboard';
function Demo() {
  return (
    <main className={styles.page}>
      <Text tone="secondary">
        Demo · Changes are saved in this browser only.
      </Text>
      <Dashboard />
    </main>
  );
}
export function App({ embedded = false }: { embedded?: boolean } = {}) {
  const workspace = (
    <PlanningRuntime>
      <PlanningProvider>
        {__PERSONAL__ ? <Workspace /> : <Demo />}
      </PlanningProvider>
    </PlanningRuntime>
  );
  return embedded ? workspace : <WorkspaceFrame>{workspace}</WorkspaceFrame>;
}
export default App;
