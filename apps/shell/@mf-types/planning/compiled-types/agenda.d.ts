import type { FocusSession, WorkingUnit } from '@execution-os/contracts';
export type Entry = Pick<WorkingUnit, 'id' | 'title' | 'status' | 'scheduledAt' | 'completedAt' | 'dueDate'> & {
    goalId: string;
    taskTitle: string;
    eligible: boolean;
};
export type Slot = {
    skipped?: boolean;
    originalClock?: string | null;
    confirmed?: boolean;
    active?: boolean;
    seriesId?: string;
    originalDay?: string;
    moves?: {
        day: string;
        clock: string | null;
        minutes: number;
        reason: string;
        at: string;
    }[];
    id: string;
    workingUnitId: string;
    day: string;
    clock: string | null;
    minutes: number;
};
export type Target = {
    area: string;
    weekday: number;
    values: number[];
    rest: boolean;
    primary: number;
};
export type Rule = {
    effective: string;
    config: Target;
};
export interface Agenda {
    targets: Rule[];
    steps: {
        goalId: string;
        status: string;
        weight?: number;
    }[];
    units: Entry[];
    slots: Slot[];
    history: FocusSession[];
}
export declare const agendaApi: import("@reduxjs/toolkit/query").Api<import("@reduxjs/toolkit/query").BaseQueryFn<string | import("@reduxjs/toolkit/query").FetchArgs, unknown, import("@reduxjs/toolkit/query").FetchBaseQueryError, {}, import("@reduxjs/toolkit/query").FetchBaseQueryMeta>, import("@reduxjs/toolkit/query").UpdateDefinitions<{}, "Plan" | "Focus" | "Agenda", never> & {
    skipSlot: import("@reduxjs/toolkit/query").MutationDefinition<{
        id: string;
        skipped: boolean;
    }, import("@reduxjs/toolkit/query").BaseQueryFn<string | import("@reduxjs/toolkit/query").FetchArgs, unknown, import("@reduxjs/toolkit/query").FetchBaseQueryError, {}, import("@reduxjs/toolkit/query").FetchBaseQueryMeta>, "Plan" | "Focus" | "Agenda", unknown, "executionOsApi", unknown>;
    agenda: import("@reduxjs/toolkit/query").QueryDefinition<void, import("@reduxjs/toolkit/query").BaseQueryFn<string | import("@reduxjs/toolkit/query").FetchArgs, unknown, import("@reduxjs/toolkit/query").FetchBaseQueryError, {}, import("@reduxjs/toolkit/query").FetchBaseQueryMeta>, "Plan" | "Focus" | "Agenda", Agenda, "executionOsApi", unknown>;
    saveTarget: import("@reduxjs/toolkit/query").MutationDefinition<Target, import("@reduxjs/toolkit/query").BaseQueryFn<string | import("@reduxjs/toolkit/query").FetchArgs, unknown, import("@reduxjs/toolkit/query").FetchBaseQueryError, {}, import("@reduxjs/toolkit/query").FetchBaseQueryMeta>, "Plan" | "Focus" | "Agenda", unknown, "executionOsApi", unknown>;
    editHistory: import("@reduxjs/toolkit/query").MutationDefinition<{
        id: string;
        body: {
            note: string;
        } | {
            invalidate: true;
        };
    }, import("@reduxjs/toolkit/query").BaseQueryFn<string | import("@reduxjs/toolkit/query").FetchArgs, unknown, import("@reduxjs/toolkit/query").FetchBaseQueryError, {}, import("@reduxjs/toolkit/query").FetchBaseQueryMeta>, "Plan" | "Focus" | "Agenda", unknown, "executionOsApi", unknown>;
    confirmSlot: import("@reduxjs/toolkit/query").MutationDefinition<{
        id: string;
        confirmed: boolean;
    }, import("@reduxjs/toolkit/query").BaseQueryFn<string | import("@reduxjs/toolkit/query").FetchArgs, unknown, import("@reduxjs/toolkit/query").FetchBaseQueryError, {}, import("@reduxjs/toolkit/query").FetchBaseQueryMeta>, "Plan" | "Focus" | "Agenda", unknown, "executionOsApi", unknown>;
    writeSlot: import("@reduxjs/toolkit/query").MutationDefinition<{
        id?: string;
        body?: Omit<Slot, "id"> & {
            dates?: string[];
            reason?: string;
        };
    }, import("@reduxjs/toolkit/query").BaseQueryFn<string | import("@reduxjs/toolkit/query").FetchArgs, unknown, import("@reduxjs/toolkit/query").FetchBaseQueryError, {}, import("@reduxjs/toolkit/query").FetchBaseQueryMeta>, "Plan" | "Focus" | "Agenda", unknown, "executionOsApi", unknown>;
}, "executionOsApi", "Plan" | "Focus" | "Agenda", typeof import("@reduxjs/toolkit/query").coreModuleName | typeof import("@reduxjs/toolkit/query/react").reactHooksModuleName>;
export declare const dayOf: (instant: string | number) => string;
export declare const offset: (day: string, n: number) => string;
export declare const minutes: (ms: number) => string;
export declare function activity(history: FocusSession[], today: string, units: Entry[], rules: Rule[]): {
    grid: {
        day: string;
        ms: number;
        rule: Target | undefined;
        values: number[];
    }[];
    streak: number;
    best: number;
    targetRun: number;
    targetBest: number;
};
export declare function focusByDay(history: FocusSession[]): Map<string, number>;
