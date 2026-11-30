'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/athene-x/button';
import { AppLink } from '@/components/navigation/app-link';

import { StatusPage } from './status-page';

export function NotFoundPage({ homeHref = '/' }: { homeHref?: string }) {
  const t = useTranslations('ui');

  return (
    <StatusPage title={t('notFound.title')} description={t('notFound.description')}>
      <Button render={<AppLink href={homeHref} />}>{t('notFound.home')}</Button>
    </StatusPage>
  );
}
