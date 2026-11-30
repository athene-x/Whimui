'use client';

import { type BreadcrumbRoute, buildBreadcrumbs, stripBasePath } from '@athene-x/whimui/i18n';
import { usePathname } from 'next/navigation';
import { Fragment } from 'react';

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/athene-x/breadcrumb';
import { AppLink } from '@/components/navigation/app-link';
import { useBasePath } from '@/components/navigation/base-path-provider';

export type AppBreadcrumbProps<TLabel extends string> = {
  routes: readonly BreadcrumbRoute<TLabel>[];
  translate?: (label: TLabel) => string;
};

export function AppBreadcrumb<TLabel extends string>({
  routes,
  translate = (label) => label,
}: AppBreadcrumbProps<TLabel>) {
  const pathname = stripBasePath(useBasePath(), usePathname());
  const crumbs = buildBreadcrumbs(routes, pathname);
  const current = crumbs.at(-1);

  if (!current) return null;

  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap">
        {crumbs.slice(0, -1).map(({ href, label }) => (
          <Fragment key={href}>
            <BreadcrumbItem className="hidden md:inline-flex">
              <BreadcrumbLink render={<AppLink href={href} />}>{translate(label)}</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator className="hidden md:block" />
          </Fragment>
        ))}
        <BreadcrumbItem className="min-w-0">
          <BreadcrumbPage className="truncate">{translate(current.label)}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}
