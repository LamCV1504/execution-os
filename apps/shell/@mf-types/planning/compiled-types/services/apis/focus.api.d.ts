import type { FocusAction, FocusSnapshot, ChecklistItem, FocusSession } from '@execution-os/contracts';
export declare const focusApi: import("@reduxjs/toolkit/query").Api<import("@reduxjs/toolkit/query").BaseQueryFn<string | import("@reduxjs/toolkit/query").FetchArgs, unknown, import("@reduxjs/toolkit/query").FetchBaseQueryError, {}, import("@reduxjs/toolkit/query").FetchBaseQueryMeta>, import("@reduxjs/toolkit/query").UpdateDefinitions<{}, "Plan" | "Focus" | "Checklist", never> & {
    checklist: import("@reduxjs/toolkit/query").QueryDefinition<string, import("@reduxjs/toolkit/query").BaseQueryFn<string | import("@reduxjs/toolkit/query").FetchArgs, unknown, import("@reduxjs/toolkit/query").FetchBaseQueryError, {}, import("@reduxjs/toolkit/query").FetchBaseQueryMeta>, "Plan" | "Focus" | "Checklist", {
        data: ChecklistItem[];
    }, "executionOsApi", unknown>;
    writeItem: import("@reduxjs/toolkit/query").MutationDefinition<{
        unitId: string;
        id?: string;
        body?: {
            title?: string;
            completed?: boolean;
        };
    }, import("@reduxjs/toolkit/query").BaseQueryFn<string | import("@reduxjs/toolkit/query").FetchArgs, unknown, import("@reduxjs/toolkit/query").FetchBaseQueryError, {}, import("@reduxjs/toolkit/query").FetchBaseQueryMeta>, "Plan" | "Focus" | "Checklist", {
        data: ChecklistItem;
    }, "executionOsApi", unknown>;
    snapshot: import("@reduxjs/toolkit/query").QueryDefinition<void, import("@reduxjs/toolkit/query").BaseQueryFn<string | import("@reduxjs/toolkit/query").FetchArgs, unknown, import("@reduxjs/toolkit/query").FetchBaseQueryError, {}, import("@reduxjs/toolkit/query").FetchBaseQueryMeta>, "Plan" | "Focus" | "Checklist", FocusSnapshot & {
        received: number;
    }, "executionOsApi", unknown>;
    start: import("@reduxjs/toolkit/query").MutationDefinition<Pick<FocusSession, "mode" | "task" | "goalId" | "plannedSeconds"> & {
        workingUnitId: string;
        checklistItemId?: string;
        scheduleId?: string;
    }, import("@reduxjs/toolkit/query").BaseQueryFn<string | import("@reduxjs/toolkit/query").FetchArgs, unknown, import("@reduxjs/toolkit/query").FetchBaseQueryError, {}, import("@reduxjs/toolkit/query").FetchBaseQueryMeta>, "Plan" | "Focus" | "Checklist", unknown, "executionOsApi", unknown>;
    rest: import("@reduxjs/toolkit/query").MutationDefinition<{
        id: string;
        stop: boolean;
    }, import("@reduxjs/toolkit/query").BaseQueryFn<string | import("@reduxjs/toolkit/query").FetchArgs, unknown, import("@reduxjs/toolkit/query").FetchBaseQueryError, {}, import("@reduxjs/toolkit/query").FetchBaseQueryMeta>, "Plan" | "Focus" | "Checklist", unknown, "executionOsApi", unknown>;
    change: import("@reduxjs/toolkit/query").MutationDefinition<{
        id: string;
        action: FocusAction | "extend";
        minutes?: 5 | 10 | 15;
        revision: number;
        reason?: string;
        pausedAt?: string;
    }, import("@reduxjs/toolkit/query").BaseQueryFn<string | import("@reduxjs/toolkit/query").FetchArgs, unknown, import("@reduxjs/toolkit/query").FetchBaseQueryError, {}, import("@reduxjs/toolkit/query").FetchBaseQueryMeta>, "Plan" | "Focus" | "Checklist", unknown, "executionOsApi", unknown>;
}, "executionOsApi", "Plan" | "Focus" | "Checklist", typeof import("@reduxjs/toolkit/query").coreModuleName | typeof import("@reduxjs/toolkit/query/react").reactHooksModuleName>;
