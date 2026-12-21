import { worker } from './browser';

let startup: ReturnType<typeof worker.start> | undefined;

export function startPlanningMocks() {
  startup ??= worker.start({ onUnhandledRequest: 'bypass' }).catch((error) => {
    startup = undefined;
    throw error;
  });
  return startup;
}
