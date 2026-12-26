import { type Goal } from '@execution-os/contracts';
import type { Step } from './services/apis/goals/goals.api';
import type { UnitFocus } from './WorkingUnits';
export declare function GoalSummary({ goal, steps, tab, totals, add, edit, locked, }: {
    goal: Goal;
    steps: Step[];
    tab: string;
    totals: UnitFocus['totals'];
    add: () => void;
    edit: () => void;
    locked: boolean;
}): import("react/jsx-runtime").JSX.Element;
