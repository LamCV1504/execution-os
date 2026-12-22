import type { Goal } from '@execution-os/contracts';
import type { Step } from '../services/apis/goals/goals.api';
export declare function read(): {
    goals: Goal[];
    steps: Step[];
};
export declare const handlers: import("msw").HttpHandler[];
