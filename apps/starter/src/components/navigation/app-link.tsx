'use client';

import type { ComponentProps } from 'react';

import NextLink from 'next/link';

import { useBaseHref } from './base-path-provider';

export type AppLinkProps = ComponentProps<typeof NextLink>;

export function AppLink({ href, ...props }: AppLinkProps) {
  const baseHref = useBaseHref();
  return <NextLink href={typeof href === 'string' ? baseHref(href) : href} {...props} />;
}
