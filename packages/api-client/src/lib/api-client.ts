import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

let accessToken: string | undefined;

export function setAccessToken(token?: string) {
  accessToken = token;
}

const baseQuery = fetchBaseQuery({
  baseUrl: '/api',
  prepareHeaders: (headers) => {
    headers.set('Content-Type', 'application/json');

    if (accessToken) headers.set('Authorization', 'Bearer ' + accessToken);
    return headers;
  },
});

// Keep RTK's React module augmentation in the public declaration.
type ExecutionApi = ReturnType<typeof createApi<typeof baseQuery, {}, 'executionOsApi'>>;
export const baseApi: ExecutionApi = createApi({
  reducerPath: 'executionOsApi',
  baseQuery,
  endpoints: () => ({}),
});
