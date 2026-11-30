'use client';

import type { ComponentProps } from 'react';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/athene-x/avatar';

export type UserAvatarProps = Omit<ComponentProps<typeof Avatar>, 'label'> & {
  name: string;
  imageUrl?: string | null;
};

export function UserAvatar({ name, imageUrl, ...props }: UserAvatarProps) {
  return (
    <Avatar label={name} {...props}>
      {imageUrl && <AvatarImage src={imageUrl} alt="" />}
      <AvatarFallback>{name.trim().charAt(0).toUpperCase()}</AvatarFallback>
    </Avatar>
  );
}
