import type { FetchQueryOptions } from '@tanstack/react-query';
import { createBrowserRouter, type LoaderFunctionArgs, redirect } from 'react-router';
import Layout, { CrashPage, SignedIn } from './components/Layout';
import { queries, queryClient } from './lib/queries';

/**
 * Starts loading a page's data together with its code, and waits for both before showing the page.
 * A failure is not handled here: the page asks for the same data and shows the problem itself.
 */
const preload =
  // biome-ignore lint/suspicious/noExplicitAny: each query has its own data type, and it does not matter here
    (query: (params: Record<string, string>) => FetchQueryOptions<any, Error, any>) =>
    async ({ params }: LoaderFunctionArgs) => {
      await queryClient.prefetchQuery(query(params as Record<string, string>));
      return null;
    };

export const router = createBrowserRouter(
  [
    {
      element: <Layout />,
      errorElement: <CrashPage />,
      hydrateFallbackElement: <></>,
      children: [
        { path: '/', lazy: () => import('./pages/Home') },
        { path: '/explore', lazy: () => import('./pages/Explore') },
        {
          path: '/projects/:id',
          loader: preload(({ id = '' }) => queries.project(id)),
          lazy: () => import('./pages/Project'),
        },
        {
          path: '/projects/:id/builds/:username',
          loader: preload(({ id = '', username = '' }) => queries.build(id, username)),
          lazy: () => import('./pages/Build'),
        },
        { path: '/combos', loader: preload(() => queries.combos()), lazy: () => import('./pages/Combos') },
        {
          path: '/combos/:id',
          loader: preload(({ id = '' }) => queries.combo(id)),
          lazy: () => import('./pages/Combo'),
        },
        { path: '/mix', lazy: () => import('./pages/Mix') },
        {
          path: '/people/:username',
          loader: preload(({ username = '' }) => queries.profile(username)),
          lazy: () => import('./pages/Profile'),
        },
        { path: '/login', lazy: () => import('./pages/Login') },
        { path: '/signup', lazy: () => import('./pages/Signup') },
        {
          element: <SignedIn />,
          children: [
            { path: '/projects/new', lazy: () => import('./pages/ProjectForm') },
            { path: '/projects/:id/edit', lazy: () => import('./pages/ProjectForm') },
            { path: '/shelf', lazy: () => import('./pages/Shelf') },
            { path: '/settings', lazy: () => import('./pages/Settings') },
          ],
        },
        // Addresses from version 1 that may still be shared somewhere.
        { path: '/home', loader: () => redirect('/') },
        { path: '/projectdisplay/:id', loader: ({ params }) => redirect(`/projects/${params.id}`) },
        { path: '/usersprojects/:id', loader: () => redirect('/shelf') },
        { path: '*', lazy: () => import('./pages/NotFound') },
      ],
    },
  ],
  { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/' },
);
