import type { Decision } from '@execution-os/contracts';
import type {
  Goal,
  Milestone,
  Task,
  WorkingUnit,
} from '@execution-os/contracts';
export type Step = Milestone & {
  position: number;
  tasks?: (Task & { workingUnits?: WorkingUnit[] })[];
};
export type Draft = {
  archivedAt?: string | null;
  startDate?: string | null;
  weight?: number;
  area?: string;
  measure?: Goal['measure'];
  title: string;
  description: string;
  status: Goal['status'] | Milestone['status'] | Task['status'];
  priority?: Task['priority'];
  estimatedSessions?: number | null;
  targetDate?: string | null;
  dueDate?: string | null;
  position?: number;
};
import { baseApi } from '@execution-os/api-client';

import type { IGetGoalResponse, IUpdateGoalRequest } from './goals.types';

export const goalsApi = baseApi
  .enhanceEndpoints({
    addTagTypes: ['Goal', 'Plan'],
  })
  .injectEndpoints({
    endpoints: (builder) => ({
      writeUnit: builder.mutation<
        { data: WorkingUnit },
        {
          goalId: string;
          mid: string;
          tid: string;
          id?: string;
          decision?: Decision;
          body?: {
            title?: string;
            description?: string;
            status?: WorkingUnit['status'];
            scheduledAt?: string | null;
            archivedAt?: string | null;
            estimatedSessions?: number;
          };
        }
      >({
        query: ({ goalId, mid, tid, id, body, decision }) => ({
          params: decision ? { decision } : undefined,
          url:
            '/goals/' +
            goalId +
            '/milestones/' +
            mid +
            '/tasks/' +
            tid +
            '/working-units' +
            (id ? '/' + id : ''),
          method: !body ? 'DELETE' : id ? 'PATCH' : 'POST',
          body,
        }),
        invalidatesTags: (_, error) => (error ? [] : ['Goal', 'Plan']),
      }),
      listGoals: builder.query<{ data: IGetGoalResponse['data'][] }, void>({
        query: () => '/goals',
        providesTags: ['Goal'],
      }),
      createGoal: builder.mutation<IGetGoalResponse, { title: string }>({
        query: (body) => ({ url: '/goals', method: 'POST', body }),
        invalidatesTags: ['Goal'],
      }),
      plan: builder.query<{ data: Step[] }, string>({
        query: (id) => '/goals/' + id + '/milestones',
        providesTags: ['Plan'],
      }),
      write: builder.mutation<
        { data: Goal | Step | Task },
        {
          goalId?: string;
          mid?: string;
          id?: string;
          decision?: Decision;
          body?: Draft;
        }
      >({
        query: ({ goalId, mid, id, body, decision }) => ({
          params: decision ? { decision } : undefined,
          url:
            '/goals' +
            (goalId ? '/' + goalId + '/milestones' : '') +
            (mid ? '/' + mid + '/tasks' : '') +
            (id ? '/' + id : ''),
          method: !body ? 'DELETE' : id ? 'PATCH' : 'POST',
          body,
        }),
        invalidatesTags: (_, error) => (error ? [] : ['Goal', 'Plan']),
      }),
      getGoal: builder.query<IGetGoalResponse, string>({
        query: (goalId) => `/goals/${goalId}`,
        providesTags: (_result, _error, goalId) => [
          { type: 'Goal', id: goalId },
        ],
      }),

      updateGoal: builder.mutation<IGetGoalResponse, IUpdateGoalRequest>({
        query: ({ id, ...body }) => ({
          url: `/goals/${id}`,
          method: 'PATCH',
          body,
        }),
        invalidatesTags: ['Goal'],
      }),
    }),
  });

export const { useGetGoalQuery, useUpdateGoalMutation } = goalsApi;
