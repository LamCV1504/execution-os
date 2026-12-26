import { type Goal } from '@execution-os/contracts';
import type { Agenda, Entry } from './agenda';
export declare function CycleGoals({ goals, steps, units, today, todayIds, }: {
    goals: Goal[];
    steps: Agenda['steps'];
    units: Entry[];
    today: string;
    todayIds: Set<string>;
}): import("react/jsx-runtime").JSX.Element;
