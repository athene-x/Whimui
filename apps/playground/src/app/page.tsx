import { useTranslations } from 'next-intl';

import { AppLink } from '@/components/app-link';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';

export default function HomePage() {
  const t = useTranslations('playground');

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-6">
      <PageHeader title={t('title')} subtitle="Component previews and usage examples.">
        <Button nativeButton={false} render={<AppLink href="/demo" />}>
          Open component catalog
        </Button>
      </PageHeader>
      <p className="text-sm text-muted-foreground">
        Catalog items live under <code>src/components</code>; <code>registry.json</code> lists them
        for the catalog only. Nothing here is distributed: apps copy the glue they need from{' '}
        <code>apps/starter</code>.
      </p>
      <p className="text-sm text-muted-foreground">
        Start real applications from <code>apps/starter</code>. Demo fixtures are kept under{' '}
        <code>src/demo</code>.
      </p>
    </main>
  );
}
