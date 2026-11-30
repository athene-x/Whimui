'use client';

import type { ComponentProps } from 'react';

import { useFieldContext } from '@athene-x/whimui/form';

import { NumberField as NumberControl } from '@/components/athene-x/number-field';

import { FormField, type FieldFrameProps } from './form-field';

export type NumberFieldProps = FieldFrameProps &
  Omit<
    ComponentProps<typeof NumberControl>,
    'name' | 'value' | 'defaultValue' | 'onValueChange' | 'onBlur'
  >;

export function NumberField({ label, description, fieldClassName, ...props }: NumberFieldProps) {
  const field = useFieldContext<number | undefined>();

  return (
    <FormField label={label} description={description} fieldClassName={fieldClassName}>
      <NumberControl
        {...props}
        value={field.state.value ?? null}
        onValueChange={(value) => field.handleChange(value ?? undefined)}
        onBlur={field.handleBlur}
      />
    </FormField>
  );
}
