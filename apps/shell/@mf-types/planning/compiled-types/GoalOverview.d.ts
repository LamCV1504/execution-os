import { type Goal } from '@execution-os/contracts';
export declare function completion(rows: {
    status: string;
}[]): {
    done: number;
    total: number;
    ratio: number | null;
    display: string;
};
export declare const label: (value: string) => string;
export declare function Execution({ rows }: {
    rows: {
        status: string;
    }[];
}): import("react/jsx-runtime").JSX.Element;
export declare function GoalOverview({ list, archive, add, change, }: {
    list: Goal[];
    archive: boolean;
    add: () => void;
    change: () => void;
}): import("react/jsx-runtime").JSX.Element;
