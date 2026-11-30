'use client';

import type { ComponentProps } from 'react';

import { useFieldContext } from '@athene-x/whimui/form';

import { MaskedInput } from '@/components/athene-x/masked-input';

import { FormField, type FieldFrameProps } from './form-field';

export type MaskedFieldProps = FieldFrameProps &
  Omit<
    ComponentProps<typeof MaskedInput>,
    'name' | 'value' | 'defaultValue' | 'onValueChange' | 'onBlur'
  >;

export function MaskedField({ label, description, fieldClassName, ...props }: MaskedFieldProps) {
  const field = useFieldContext<string>();

  return (
    <FormField label={label} description={description} fieldClassName={fieldClassName}>
      <MaskedInput
        {...props}
        value={field.state.value ?? ''}
        onValueChange={(value) => field.handleChange(value)}
        onBlur={field.handleBlur}
      />
    </FormField>
  );
}
