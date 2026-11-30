'use client';

import { type ReactNode, useState } from 'react';

export type LogoutFormProps = {
  action?: string;
  className?: string;
  children: (pending: boolean) => ReactNode;
};

export function LogoutForm({ action = '/api/auth/logout', className, children }: LogoutFormProps) {
  const [pending, setPending] = useState(false);

  return (
    <form
      action={action}
      method="post"
      className={className}
      onSubmit={(event) => {
        if (pending) event.preventDefault();
        else setPending(true);
      }}
    >
      {children(pending)}
    </form>
  );
}
