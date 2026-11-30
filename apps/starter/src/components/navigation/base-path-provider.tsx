'use client';

import { withBasePath } from '@athene-x/whimui/i18n';
import { useRouter } from 'next/navigation';
import { type ReactNode, createContext, use } from 'react';

const BasePathContext = createContext('');

export function BasePathProvider({
  basePath,
  children,
}: {
  basePath: string;
  children: ReactNode;
}) {
  return <BasePathContext value={basePath}>{children}</BasePathContext>;
}

export function useBasePath() {
  return use(BasePathContext);
}

export function useBaseHref() {
  const basePath = useBasePath();
  return (href: string) => withBasePath(basePath, href);
}

type NavigateOptions = Parameters<ReturnType<typeof useRouter>['push']>[1];

export function useAppRouter() {
  const router = useRouter();
  const basePath = useBasePath();
  return {
    push: (href: string, options?: NavigateOptions) =>
      router.push(withBasePath(basePath, href), options),
    replace: (href: string, options?: NavigateOptions) =>
      router.replace(withBasePath(basePath, href), options),
    refresh: () => router.refresh(),
    back: () => router.back(),
  };
}
