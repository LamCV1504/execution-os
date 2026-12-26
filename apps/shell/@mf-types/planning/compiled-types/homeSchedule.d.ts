import { type Agenda, type Slot, type Entry } from './agenda';
export declare function slotStart(s: Slot): number;
export declare function dayPlan(day: string, now: number, units: Entry[], slots: Slot[], history: Agenda['history']): {
    rows: {
        unit: Entry;
        slot: Slot;
        start: number;
        end: number;
        done: boolean;
        count: number;
        rank: number;
    }[];
    extra: Entry[];
    pick: {
        unit: Entry;
        slot: Slot;
        start: number;
        end: number;
        done: boolean;
        count: number;
        rank: number;
    };
    done: {
        unit: Entry;
        slot: Slot;
        start: number;
        end: number;
        done: boolean;
        count: number;
        rank: number;
    }[];
    missed: {
        unit: Entry;
        slot: Slot;
        start: number;
        end: number;
        done: boolean;
        count: number;
        rank: number;
    }[];
};
