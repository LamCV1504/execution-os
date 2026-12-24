import { type ReactNode } from 'react';
import type { FocusSession } from '@execution-os/contracts';
import './focus.scss';
export declare function FocusMode({ session, time, remaining, completed, minimize, toggle, children, }: {
    session: FocusSession;
    time: string;
    remaining: number;
    completed: number;
    minimize: () => void;
    toggle: () => void;
    children: ReactNode;
}): import("react/jsx-runtime").JSX.Element;
