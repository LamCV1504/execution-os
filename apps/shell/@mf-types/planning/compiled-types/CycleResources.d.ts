import { type CycleCommand, type CycleTarget, type PlanningCycle } from '@execution-os/contracts';
export declare function CycleResources({ cycle: c, targets, save, busy, reviewing, }: {
    cycle: PlanningCycle;
    targets: CycleTarget[];
    busy: boolean;
    reviewing: boolean;
    save: (command: CycleCommand, form?: HTMLFormElement) => Promise<void>;
}): import("react/jsx-runtime").JSX.Element;
