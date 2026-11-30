import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { NextIntlClientProvider } from 'next-intl';
import { getLocale } from 'next-intl/server';

import { SessionExpiredDialog } from '@/components/feedback/session-expired-dialog';
import { AppShell } from '@/components/shell/app-shell';
import { LocaleSwitcher } from '@/components/shell/locale-switcher';
import { QueryProvider } from '@/providers/query-provider';

import { StarterBreadcrumb, StarterSidebar } from './navigation';

import './globals.css';

export const metadata: Metadata = { title: 'WhimUI starter' };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale}>
      <body>
        <NextIntlClientProvider>
          <QueryProvider>
            <AppShell
              sidebar={<StarterSidebar />}
              breadcrumb={<StarterBreadcrumb />}
              actions={<LocaleSwitcher />}
            >
              {children}
            </AppShell>
            <SessionExpiredDialog />
          </QueryProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
