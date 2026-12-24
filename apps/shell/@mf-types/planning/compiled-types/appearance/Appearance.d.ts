import { type ReactNode } from 'react';
import './appearance.scss';
export declare const FocusPreferences: import("react").Context<{
    size: number;
    stroke: number;
    softness: number;
    dim: number;
    style: string;
    task: boolean;
    progress: boolean;
    autoHide: boolean;
}>;
export declare const AppearanceContext: import("react").Context<() => void>;
export declare function AppearanceProvider({ scope, children, }: {
    scope: string;
    children: ReactNode;
}): import("react/jsx-runtime").JSX.Element;
