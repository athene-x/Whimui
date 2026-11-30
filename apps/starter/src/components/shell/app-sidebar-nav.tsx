'use client';

import type { Icon } from '@tabler/icons-react';
import type { ReactNode } from 'react';

import { isActivePath } from '@athene-x/whimui/i18n';
import { IconLock } from '@tabler/icons-react';
import { usePathname } from 'next/navigation';

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/athene-x/sidebar';
import { AppLink } from '@/components/navigation/app-link';
import { useBaseHref } from '@/components/navigation/base-path-provider';

export type AppSidebarNavItem = {
  href: string;
  label: string;
  icon: Icon;
  badge?: ReactNode;
  locked?: boolean;
  lockedLabel?: string;
};

export function AppSidebarNav({
  label,
  items,
}: {
  label?: string;
  items: readonly AppSidebarNavItem[];
}) {
  const pathname = usePathname();
  const baseHref = useBaseHref();
  const { setOpenMobile } = useSidebar();

  return (
    <SidebarGroup>
      {label && <SidebarGroupLabel>{label}</SidebarGroupLabel>}
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map(({ href, label: itemLabel, icon: ItemIcon, badge, locked, lockedLabel }) => (
            <SidebarMenuItem key={href}>
              <SidebarMenuButton
                isActive={isActivePath(pathname, baseHref(href), baseHref('/'))}
                tooltip={itemLabel}
                render={<AppLink href={href} onClick={() => setOpenMobile(false)} />}
              >
                <ItemIcon aria-hidden />
                <span>{itemLabel}</span>
              </SidebarMenuButton>
              {locked ? (
                <SidebarMenuBadge>
                  <IconLock
                    className="size-3.5"
                    aria-label={lockedLabel}
                    aria-hidden={!lockedLabel}
                  />
                </SidebarMenuBadge>
              ) : (
                badge
              )}
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
