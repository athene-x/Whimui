import { useTranslations } from 'next-intl';

import { Spinner } from '@/components/athene-x/spinner';
import { cn } from '@/lib/athene-x/utils';

export function LoadingText({ className }: { className?: string }) {
  const t = useTranslations('ui');

  return (
    <p
      role="status"
      className={cn('flex items-center gap-2 text-sm text-muted-foreground', className)}
    >
      <Spinner aria-hidden />
      {t('status.loading')}
    </p>
  );
}

export function LoadingPage() {
  return (
    <div className="flex flex-1 items-center justify-center p-12">
      <LoadingText />
    </div>
  );
}
