import { type Goal } from '@execution-os/contracts';
import { activity, type Entry, type Agenda } from './agenda';
type Props = {
    now: number;
    units: Entry[];
    goals: Goal[];
    data: Agenda;
    stats: ReturnType<typeof activity>;
    focus: (u: Entry, id?: string) => void;
};
export declare function Home({ now, units, goals, data, stats, focus }: Props): import("react/jsx-runtime").JSX.Element;
export {};
