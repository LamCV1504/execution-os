import { type Decision } from '@execution-os/contracts';
export declare function useWorkTransition(): {
    run: <T>(write: (decision?: Decision) => Promise<T>) => Promise<T | undefined>;
    confirmation: import("react/jsx-runtime").JSX.Element | undefined;
};
