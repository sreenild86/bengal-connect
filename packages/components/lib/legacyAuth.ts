// Auth surface for apps written against the pre-monorepo zite-auth-sdk.
// Everything it exposed now comes from zitejs/auth directly.
import { useRef } from 'react';
import { useAuth as baseUseAuth } from 'zitejs/auth';
export * from 'zitejs/auth';

let everReady = false;

/**
 * Same as zitejs/auth's useAuth, but stable across background session
 * re-checks (tab/window focus): `user` keeps the same object identity while its
 * contents are unchanged, and `isLoading` only reports the very first check.
 * This stops every page's `[user]` effects from re-firing endpoints on refocus.
 */
export function useAuth(...args: Parameters<typeof baseUseAuth>) {
  const auth = baseUseAuth(...args);
  const cache = useRef<{ key: string; user: typeof auth.user } | null>(null);
  if (!auth.isLoading) everReady = true;

  let user = auth.user;
  if (auth.isLoading && everReady && cache.current) {
    user = cache.current.user; // keep last known user during re-check
  } else {
    const key = user ? JSON.stringify(user) : '';
    if (cache.current && cache.current.key === key) user = cache.current.user;
    else cache.current = { key, user };
  }
  return { ...auth, user, isLoading: auth.isLoading && !everReady };
}
