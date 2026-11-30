'use client';

import { IconDotsVertical } from '@tabler/icons-react';
import { Fragment, type ReactNode } from 'react';

import { Button } from '@/components/athene-x/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/athene-x/dropdown-menu';
import { AppLink } from '@/components/navigation/app-link';

export type RowAction = {
  key: string;
  icon?: ReactNode;
  label: string;
  href?: string;
  onSelect?: () => void;
  disabled?: boolean;
  destructive?: boolean;
  primary?: boolean;
  menuOnly?: boolean;
  separator?: boolean;
  hidden?: boolean;
};

export type RowActionsProps = {
  actions: RowAction[];
  inHeader?: boolean;
  label: string;
};

function headerVariant(action: RowAction) {
  if (action.destructive) return 'destructive';
  if (action.primary) return 'default';
  return 'outline';
}

export function RowActions({ actions, inHeader = false, label }: RowActionsProps) {
  const visible = actions.filter((action) => !action.hidden);

  if (inHeader) {
    return visible
      .filter((action) => !action.menuOnly)
      .map((action) =>
        action.href !== undefined ? (
          <Button
            key={action.key}
            variant={headerVariant(action)}
            nativeButton={false}
            render={<AppLink href={action.href} />}
          >
            {action.icon} {action.label}
          </Button>
        ) : (
          <Button
            key={action.key}
            variant={headerVariant(action)}
            disabled={action.disabled}
            onClick={action.onSelect}
          >
            {action.icon} {action.label}
          </Button>
        ),
      );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={label} />}>
        <IconDotsVertical aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {visible.map((action) => (
          <Fragment key={action.key}>
            {action.separator && <DropdownMenuSeparator />}
            <DropdownMenuItem
              variant={action.destructive ? 'destructive' : 'default'}
              disabled={action.disabled}
              render={action.href !== undefined ? <AppLink href={action.href} /> : undefined}
              onClick={action.onSelect}
            >
              {action.icon} {action.label}
            </DropdownMenuItem>
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
