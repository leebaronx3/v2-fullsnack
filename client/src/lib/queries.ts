import type {
  Account,
  BuildPage,
  Combo,
  Lookups,
  MyCombo,
  MyShelf,
  Notifications,
  Profile,
  Project,
  ProjectBuilds,
  ProjectCard,
  ProjectPage,
  RecentBuild,
  SearchResults,
  Thread,
} from '@shared/api';
import { keepPreviousData, QueryClient, queryOptions } from '@tanstack/react-query';
import { ApiError, api } from './api';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Trying again helps with a lost connection, not with an answer like "not found".
      retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status >= 400),
    },
  },
});

const get = <T>(key: readonly unknown[], path: string) =>
  queryOptions({ queryKey: key, queryFn: ({ signal }) => api<T>(path, { signal }) });

export const queries = {
  me: () => ({ ...get<Account | null>(['me'], '/auth/me'), staleTime: Number.POSITIVE_INFINITY }),
  lookups: () => ({ ...get<Lookups>(['lookups'], '/lookups'), staleTime: Number.POSITIVE_INFINITY }),
  projects: (params: string) => ({
    ...get<ProjectPage>(['projects', params], `/projects?${params}`),
    placeholderData: keepPreviousData,
  }),
  project: (id: string) => get<Project>(['project', id], `/projects/${id}`),
  similar: (id: string) => get<ProjectCard[]>(['project', id, 'similar'], `/projects/${id}/similar`),
  builds: (id: string) => get<ProjectBuilds>(['project', id, 'builds'], `/projects/${id}/builds`),
  build: (id: string, username: string) =>
    get<BuildPage>(
      ['project', id, 'builds', username],
      `/projects/${id}/builds/${encodeURIComponent(username)}`,
    ),
  recentBuilds: () => get<RecentBuild[]>(['recent-builds'], '/projects/builds/recent'),
  threads: (id: number) => get<Thread[]>(['threads', id], `/projects/${id}/threads`),
  combos: () => get<Combo[]>(['combos'], '/combos'),
  combo: (id: string) => get<Combo>(['combos', id], `/combos/${id}`),
  myCombos: (projectId: number) =>
    get<MyCombo[]>(['my-combos', projectId], `/me/combos?project=${projectId}`),
  shelf: () => get<MyShelf>(['shelf'], '/me/shelf'),
  notifications: () => ({
    ...get<Notifications>(['notifications'], '/me/notifications'),
    refetchInterval: 60_000,
  }),
  profile: (username: string) =>
    get<Profile>(['profile', username], `/users/${encodeURIComponent(username)}`),
  search: (q: string) => ({
    ...get<SearchResults>(['search', q], `/search?q=${encodeURIComponent(q)}`),
    placeholderData: keepPreviousData,
  }),
};
