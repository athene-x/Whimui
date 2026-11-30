'use client';

import type { ComponentProps } from 'react';

import { useFieldContext } from '@athene-x/whimui/form';

import { Switch } from '@/components/athene-x/switch';

import { FormField, type FieldFrameProps } from './form-field';

export type SwitchFieldProps = FieldFrameProps &
  Omit<
    ComponentProps<typeof Switch>,
    'name' | 'checked' | 'defaultChecked' | 'onCheckedChange' | 'onBlur'
  >;

export function SwitchField({ label, description, fieldClassName, ...props }: SwitchFieldProps) {
  const field = useFieldContext<boolean>();

  return (
    <FormField
      label={label}
      description={description}
      fieldClassName={fieldClassName}
      orientation="horizontal"
    >
      <Switch
        {...props}
        checked={field.state.value ?? false}
        onCheckedChange={(checked) => field.handleChange(checked)}
        onBlur={field.handleBlur}
      />
    </FormField>
  );
}
