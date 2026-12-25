import type { Account } from '@shared/api';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ApiError, api } from './api';
import { queries, queryClient } from './queries';
import { toast } from './toast';

/** undefined: not known yet. null: signed out. */
export const useUser = (): Account | null | undefined => {
  const { data, isError } = useQuery(queries.me());
  return isError ? null : data;
};

/** Changes who is signed in, and reloads everything else: likes, shelves and more differ per person. */
export function setUser(user: Account | null): void {
  queryClient.setQueryData(queries.me().queryKey, user);
  queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' && !q.isActive() });
  queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
}

export function useSignOut() {
  const navigate = useNavigate();
  return useMutation({
    mutationFn: () => api('/auth/logout', { method: 'POST' }),
    onSuccess: async () => {
      await navigate('/');
      setUser(null);
    },
    onError: (err) => toast(err.message, 'error'),
  });
}

/**
 * Runs something that needs an account. Sends signed-out people to sign in and brings them back after.
 * Shows what went wrong, and answers whether it worked.
 */
export function useAction() {
  const user = useUser();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return useCallback(
    async (action: () => Promise<unknown>): Promise<boolean> => {
      const signIn = () => navigate(`/login?next=${encodeURIComponent(pathname)}`);
      if (!user) {
        await signIn();
        return false;
      }
      try {
        await action();
        return true;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          setUser(null);
          await signIn();
        } else {
          toast(err instanceof Error ? err.message : 'Something went wrong', 'error');
        }
        return false;
      }
    },
    [user, navigate, pathname],
  );
}
