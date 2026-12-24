import { AppearanceProvider } from './appearance/Appearance';
import styles from './App.module.scss';
import { PlanningProvider } from './app/PlanningProvider';
import { PlanningRuntime } from './app/PlanningRuntime';
import { Workspace } from './Workspace';
import { Dashboard } from './Dashboard';
function Demo() {
  return (
    <main className={styles.page}>
      <Dashboard />
    </main>
  );
}
export function App() {
  return (
    <PlanningRuntime>
      <PlanningProvider>
        {__PERSONAL__ ? (
          <Workspace />
        ) : (
          <AppearanceProvider scope="demo">
            <Demo />
          </AppearanceProvider>
        )}
      </PlanningProvider>
    </PlanningRuntime>
  );
}
export default App;
