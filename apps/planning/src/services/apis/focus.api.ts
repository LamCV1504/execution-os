import { baseApi } from '@execution-os/api-client';
import type {
  FocusAction,
  FocusSnapshot,
  ChecklistItem,
  FocusSession,
} from '@execution-os/contracts';

export const focusApi = baseApi
  .enhanceEndpoints({ addTagTypes: ['Focus', 'Checklist', 'Plan'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      checklist: builder.query<{ data: ChecklistItem[] }, string>({
        query: (unitId) => '/working-units/' + unitId + '/checklist',
        providesTags: (_, __, id) => [{ type: 'Checklist', id }],
      }),
      writeItem: builder.mutation<
        { data: ChecklistItem },
        {
          unitId: string;
          id?: string;
          body?: { title?: string; completed?: boolean };
        }
      >({
        query: ({ unitId, id, body }) => ({
          url: '/working-units/' + unitId + '/checklist' + (id ? '/' + id : ''),
          method: !id ? 'POST' : body ? 'PATCH' : 'DELETE',
          body,
        }),
        invalidatesTags: (_, __, { unitId }) => [
          { type: 'Checklist', id: unitId },
        ],
      }),
      snapshot: builder.query<FocusSnapshot & { received: number }, void>({
        query: () => '/focus-sessions',
        transformResponse: ({ data }: { data: FocusSnapshot }) => ({
          ...data,
          received: Date.now(),
        }),
        providesTags: ['Focus'],
      }),
      start: builder.mutation<
        unknown,
        Pick<FocusSession, 'goalId' | 'task' | 'plannedSeconds' | 'mode'> & {
          workingUnitId: string;
          checklistItemId?: string;
          scheduleId?: string;
        }
      >({
        query: (body) => ({ url: '/focus-sessions', method: 'POST', body }),
        invalidatesTags: ['Focus', 'Plan'],
      }),
      rest: builder.mutation<unknown, { id: string; stop: boolean }>({
        query: ({ id, stop }) => ({
          url: '/focus-sessions/' + id + '/rest',
          method: 'POST',
          body: { stop },
        }),
        invalidatesTags: ['Focus'],
      }),
      change: builder.mutation<
        unknown,
        {
          id: string;
          action: FocusAction | 'extend';
          minutes?: 5 | 10 | 15;
          revision: number;
          reason?: string;
          pausedAt?: string;
        }
      >({
        query: ({ id, ...body }) => ({
          url: '/focus-sessions/' + id,
          method: 'PATCH',
          body,
        }),
        invalidatesTags: ['Focus', 'Plan'],
      }),
    }),
  });
