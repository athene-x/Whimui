import type { ReactNode } from 'react';

import { cookies } from 'next/headers';

import { Separator } from '@/components/athene-x/separator';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/athene-x/sidebar';

const SIDEBAR_COOKIE_NAME = 'sidebar_state';

export type AppShellProps = {
  sidebar: ReactNode;
  breadcrumb?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
};

export async function AppShell({ sidebar, breadcrumb, actions, children }: AppShellProps) {
  const defaultOpen = (await cookies()).get(SIDEBAR_COOKIE_NAME)?.value !== 'false';

  return (
    <SidebarProvider defaultOpen={defaultOpen} cookieName={SIDEBAR_COOKIE_NAME}>
      {sidebar}
      <SidebarInset className="min-w-0">
        <header className="flex shrink-0 items-center gap-2 border-b px-4 py-2">
          <SidebarTrigger className="-ms-1" />
          <Separator orientation="vertical" className="me-2 h-6" />
          <div className="min-w-0 flex-1">{breadcrumb}</div>
          {actions}
        </header>
        <div className="w-full min-w-0 flex-1 p-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
