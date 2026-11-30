'use client';

import { describeError } from '@athene-x/whimui/api';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Alert, AlertDescription } from '@/components/athene-x/alert';

export function LoadError({
  error,
  action,
  className,
}: {
  error: unknown;
  action?: ReactNode;
  className?: string;
}) {
  const t = useTranslations('ui');

  return (
    <Alert variant="destructive" className={className}>
      <AlertDescription>{describeError(error, {}, t('errors.loadFailed'))}</AlertDescription>
      {action}
    </Alert>
  );
}
