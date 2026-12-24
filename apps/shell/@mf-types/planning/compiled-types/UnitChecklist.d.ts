type Props = {
    unitId: string;
    selected?: string;
    select?: (id: string) => void;
    locked?: boolean;
};
export declare function UnitChecklist({ unitId, selected, select, locked }: Props): import("react/jsx-runtime").JSX.Element;
export {};
