'use client';

import type { ComponentProps, ComponentType, PropsWithChildren } from 'react';

export type FormProps = Omit<ComponentProps<'form'>, 'onSubmit' | 'action'> & {
  form: {
    AppForm: ComponentType<PropsWithChildren>;
    handleSubmit: () => Promise<void>;
    reset: () => void;
  };
};

export function Form({ form, children, onReset, ...props }: FormProps) {
  return (
    <form.AppForm>
      <form
        noValidate
        {...props}
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          void form.handleSubmit();
        }}
        onReset={(event) => {
          onReset?.(event);
          if (!event.defaultPrevented) {
            event.preventDefault();
            form.reset();
          }
        }}
      >
        {children}
      </form>
    </form.AppForm>
  );
}
