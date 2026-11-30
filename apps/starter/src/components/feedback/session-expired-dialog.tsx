'use client';

import { isSessionExpired, subscribeSessionExpired } from '@athene-x/whimui/api';
import { useTranslations } from 'next-intl';
import { useState, useSyncExternalStore } from 'react';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/athene-x/alert-dialog';
import { Spinner } from '@/components/athene-x/spinner';

export type SessionExpiredDialogProps = {
  loginPath?: string;
  returnToParam?: string;
};

export function SessionExpiredDialog({
  loginPath = '/api/auth/login',
  returnToParam = 'returnTo',
}: SessionExpiredDialogProps) {
  const t = useTranslations('ui.sessionExpired');
  const expired = useSyncExternalStore(subscribeSessionExpired, isSessionExpired, () => false);
  const [pending, setPending] = useState(false);

  if (!expired) return null;

  const href = `${loginPath}?${new URLSearchParams({ [returnToParam]: window.location.href })}`;

  return (
    <AlertDialog open>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('title')}</AlertDialogTitle>
          <AlertDialogDescription>{t('description')}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction
            nativeButton={false}
            aria-busy={pending}
            render={<a href={href} onClick={() => setPending(true)} />}
          >
            {pending && <Spinner aria-hidden />}
            {pending ? t('redirecting') : t('action')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
