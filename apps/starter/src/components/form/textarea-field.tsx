'use client';

import type { ComponentProps } from 'react';

import { useFieldContext } from '@athene-x/whimui/form';

import { Textarea } from '@/components/athene-x/textarea';

import { FormField, type FieldFrameProps } from './form-field';

export type TextareaFieldProps = FieldFrameProps &
  Omit<ComponentProps<typeof Textarea>, 'name' | 'value' | 'defaultValue' | 'onChange' | 'onBlur'>;

export function TextareaField({
  label,
  description,
  fieldClassName,
  ...props
}: TextareaFieldProps) {
  const field = useFieldContext<string>();

  return (
    <FormField label={label} description={description} fieldClassName={fieldClassName}>
      <Textarea
        {...props}
        value={field.state.value ?? ''}
        onChange={(event) => field.handleChange(event.target.value)}
        onBlur={field.handleBlur}
      />
    </FormField>
  );
}
