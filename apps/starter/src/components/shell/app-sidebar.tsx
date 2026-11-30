'use client';

import type { ReactNode } from 'react';

import { IconLogout, IconSelector } from '@tabler/icons-react';
import { useTranslations } from 'next-intl';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/athene-x/dropdown-menu';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/athene-x/sidebar';
import { Spinner } from '@/components/athene-x/spinner';
import { AppLink } from '@/components/navigation/app-link';

import { LogoutForm } from './logout-form';
import { UserAvatar } from './user-avatar';

export type AppSidebarUser = {
  displayName: string;
  subtitle?: string | null;
  profileImageUrl?: string | null;
};

export type AppSidebarProps = {
  logo: ReactNode;
  homeLabel: string;
  user?: AppSidebarUser;
  menu?: ReactNode;
  logoutAction?: string;
  footer?: ReactNode;
  children: ReactNode;
};

export function AppSidebar({
  logo,
  homeLabel,
  user,
  menu,
  logoutAction,
  footer,
  children,
}: AppSidebarProps) {
  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>
        <AppLink href="/" aria-label={homeLabel} className="flex h-10 items-center px-2">
          {logo}
        </AppLink>
      </SidebarHeader>
      <SidebarContent>{children}</SidebarContent>
      {(footer || user) && (
        <SidebarFooter>
          <SidebarMenu>
            {footer}
            {user && <ProfileMenu user={user} menu={menu} logoutAction={logoutAction} />}
          </SidebarMenu>
        </SidebarFooter>
      )}
    </Sidebar>
  );
}

function ProfileMenu({
  user,
  menu,
  logoutAction,
}: {
  user: AppSidebarUser;
  menu?: ReactNode;
  logoutAction?: string;
}) {
  const t = useTranslations('ui.sidebar');
  const { isMobile } = useSidebar();

  return (
    <SidebarMenuItem>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <SidebarMenuButton size="lg" tooltip={user.displayName} aria-label={t('profileMenu')} />
          }
        >
          <UserAvatar
            name={user.displayName}
            imageUrl={user.profileImageUrl}
            size="sm"
            decorative
          />
          <span className="grid min-w-0 flex-1 text-start text-sm leading-tight">
            <span className="truncate font-medium">{user.displayName}</span>
            {user.subtitle && (
              <span className="truncate text-xs text-sidebar-foreground/70">{user.subtitle}</span>
            )}
          </span>
          <IconSelector className="ms-auto" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side={isMobile ? 'top' : 'right'}
          align="end"
          className="w-72 max-w-[calc(100vw-2rem)]"
        >
          <DropdownMenuGroup>
            <DropdownMenuLabel>
              <span className="grid min-w-0 gap-1">
                <span className="truncate text-sm font-medium text-foreground">
                  {user.displayName}
                </span>
                {user.subtitle && (
                  <span className="truncate text-xs font-normal">{user.subtitle}</span>
                )}
              </span>
            </DropdownMenuLabel>
          </DropdownMenuGroup>
          {menu && (
            <>
              <DropdownMenuSeparator />
              {menu}
            </>
          )}
          <DropdownMenuSeparator />
          <LogoutForm action={logoutAction}>
            {(pending) => (
              <DropdownMenuItem
                variant="destructive"
                nativeButton
                closeOnClick={false}
                disabled={pending}
                aria-busy={pending}
                render={<button type="submit" className="w-full" />}
              >
                {pending ? <Spinner aria-hidden /> : <IconLogout aria-hidden />}
                <span>{pending ? t('loggingOut') : t('logout')}</span>
              </DropdownMenuItem>
            )}
          </LogoutForm>
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  );
}
