'use client';

import type { ListUrlAdapter } from '@athene-x/whimui/list-query';

import { usePathname, useSearchParams } from 'next/navigation';

/**
 * Keeps a `useListQuery` list in the page URL. Next keeps `useSearchParams` in step with native
 * `history.pushState`/`replaceState`, so no navigation round trip happens. A page that uses it
 * must render inside `Suspense`.
 */
export function useListUrl(): ListUrlAdapter {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  return {
    searchParams,
    navigate: (search, mode) => {
      // The kit keeps query keys that are not the list's; keep the hash here.
      const href = `${pathname}${search ? `?${search}` : ''}${window.location.hash}`;
      if (mode === 'push') window.history.pushState(null, '', href);
      else window.history.replaceState(null, '', href);
    },
  };
}
