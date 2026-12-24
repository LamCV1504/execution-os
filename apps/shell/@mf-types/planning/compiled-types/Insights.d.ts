import type { FocusSession } from '@execution-os/contracts';
import { type Entry } from './agenda';
export declare function Insights({ slots, day, goals, units, history, }: {
    day: string;
    goals: {
        id: string;
        title: string;
    }[];
    units: Entry[];
    history: FocusSession[];
    slots: import('./agenda').Slot[];
}): import("react/jsx-runtime").JSX.Element;
