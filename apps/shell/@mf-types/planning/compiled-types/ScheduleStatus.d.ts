import { type FocusSession } from '@execution-os/contracts';
import { type Slot } from './agenda';
export declare function ScheduleStatus({ slot, history, }: {
    slot: Slot;
    history: FocusSession[];
}): import("react/jsx-runtime").JSX.Element;
export declare function Adherence({ slots, history, start, end, }: {
    slots: Slot[];
    history: FocusSession[];
    start: string;
    end: string;
}): import("react/jsx-runtime").JSX.Element;
