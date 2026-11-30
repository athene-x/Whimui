'use client';

import { IconCheck, IconSelector, IconWorld } from '@tabler/icons-react';
import { useLocale, useTranslations } from 'next-intl';
import { useTransition } from 'react';

import { Button } from '@/components/athene-x/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/athene-x/dropdown-menu';
import { Spinner } from '@/components/athene-x/spinner';
import { setLocale } from '@/i18n/actions';
import { type Locale, locales } from '@/i18n/config';

export function LocaleSwitcher({ className }: { className?: string }) {
  const t = useTranslations('ui');
  const locale = useLocale();
  const [pending, startTransition] = useTransition();

  const choose = (next: Locale) => {
    if (next === locale) return;
    const data = new FormData();
    data.set('locale', next);
    startTransition(() => setLocale(data));
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className={className}
            aria-label={t('language')}
            disabled={pending}
            aria-busy={pending}
          />
        }
      >
        {pending ? <Spinner aria-hidden /> : <IconWorld aria-hidden />}
        <span className="uppercase">{locale}</span>
        <IconSelector aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        {locales.map((option) => (
          <DropdownMenuItem
            key={option}
            lang={option}
            disabled={pending}
            aria-current={option === locale ? 'true' : undefined}
            onClick={() => choose(option)}
          >
            <span className="w-6 text-xs font-semibold text-muted-foreground uppercase">
              {option}
            </span>
            <span className="flex-1">{t(`languages.${option}`)}</span>
            {option === locale && <IconCheck aria-hidden />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
