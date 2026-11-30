'use client';

import { IconChecklist, IconForms } from '@tabler/icons-react';
import { useTranslations } from 'next-intl';

import { AppBreadcrumb } from '@/components/shell/app-breadcrumb';
import { AppSidebar } from '@/components/shell/app-sidebar';
import { AppSidebarNav } from '@/components/shell/app-sidebar-nav';

const ROUTES = [
  { pattern: '/', label: 'tasks' },
  { pattern: '/fields', label: 'fields' },
] as const;

export function StarterSidebar() {
  const t = useTranslations('nav');

  return (
    <AppSidebar
      logo={<span className="font-heading font-semibold">{t('app')}</span>}
      homeLabel={t('home')}
    >
      <AppSidebarNav
        label={t('main')}
        items={[
          { href: '/', label: t('tasks'), icon: IconChecklist },
          { href: '/fields', label: t('fields'), icon: IconForms },
        ]}
      />
    </AppSidebar>
  );
}

export function StarterBreadcrumb() {
  const t = useTranslations('nav');
  return <AppBreadcrumb routes={ROUTES} translate={(label) => t(label)} />;
}
