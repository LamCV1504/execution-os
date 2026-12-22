import { type FocusSnapshot, type WorkingUnit } from '@execution-os/contracts';
export type UnitFocus = {
    start?: (unit: WorkingUnit) => void;
    activeId?: string | null;
    totals?: FocusSnapshot['unitTotals'];
};
type Props = {
    focus: UnitFocus;
    goalId: string;
    mid: string;
    tid: string;
    units: WorkingUnit[];
};
export declare function WorkingUnits({ focus, units, ...parent }: Props): import("react/jsx-runtime").JSX.Element;
export {};
