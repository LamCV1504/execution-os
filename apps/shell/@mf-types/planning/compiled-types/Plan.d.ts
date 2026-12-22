import { type UnitFocus } from './WorkingUnits';
import { type Goal } from '@execution-os/contracts';
type Props = {
    focus: UnitFocus;
    list: Goal[];
    goal?: Goal;
    select: (id: string) => void;
    locked?: boolean;
    loading: boolean;
    failed: boolean;
};
export declare function Plan({ focus, list, goal, select, locked, loading, failed, }: Props): import("react/jsx-runtime").JSX.Element;
export {};
