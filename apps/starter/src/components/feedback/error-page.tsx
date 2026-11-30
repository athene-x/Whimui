'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

import { Button } from '@/components/athene-x/button';

import { StatusPage } from './status-page';

export function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const t = useTranslations('ui');

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusPage title={t('errorPage.title')} description={t('errorPage.description')}>
      <Button onClick={retry}>{t('actions.retry')}</Button>
    </StatusPage>
  );
}
