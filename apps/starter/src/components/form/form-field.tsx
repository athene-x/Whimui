'use client';

import type { ComponentProps, ReactElement, ReactNode } from 'react';

import { useFieldState } from '@athene-x/whimui/form';

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/athene-x/field';
import { cn } from '@/lib/athene-x/utils';

export type FieldFrameProps = {
  label?: ReactNode;
  description?: ReactNode;
  fieldClassName?: string;
};

export function FormField({
  label,
  description,
  fieldClassName,
  orientation,
  children,
}: FieldFrameProps & {
  orientation?: ComponentProps<typeof Field>['orientation'];
  children: ReactNode;
}) {
  const state = useFieldState();
  const labelFirst = orientation !== 'horizontal';

  return (
    <Field {...state.rootProps} orientation={orientation} className={fieldClassName}>
      {labelFirst && label != null && <FieldLabel>{label}</FieldLabel>}
      {children}
      {!labelFirst && label != null && <FieldLabel>{label}</FieldLabel>}
      {description != null && <FieldDescription>{description}</FieldDescription>}
      <FieldError errors={state.errors} />
    </Field>
  );
}

export function FormGroupField({
  label,
  description,
  fieldClassName,
  className,
  render,
  children,
}: FieldFrameProps & { className?: string; render: ReactElement; children: ReactNode }) {
  const state = useFieldState();

  return (
    <Field {...state.rootProps} className={fieldClassName}>
      <FieldSet render={render} className={cn('gap-3', className)}>
        {label != null && <FieldLegend variant="label">{label}</FieldLegend>}
        {children}
      </FieldSet>
      {description != null && <FieldDescription>{description}</FieldDescription>}
      <FieldError errors={state.errors} />
    </Field>
  );
}
