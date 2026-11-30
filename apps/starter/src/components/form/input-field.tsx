'use client';

import type { ComponentProps } from 'react';

import { useFieldContext } from '@athene-x/whimui/form';

import { Input } from '@/components/athene-x/input';

import { FormField, type FieldFrameProps } from './form-field';

export type InputFieldProps = FieldFrameProps &
  Omit<
    ComponentProps<typeof Input>,
    'name' | 'value' | 'defaultValue' | 'onValueChange' | 'onBlur'
  >;

export function InputField({ label, description, fieldClassName, ...props }: InputFieldProps) {
  const field = useFieldContext<string>();

  return (
    <FormField label={label} description={description} fieldClassName={fieldClassName}>
      <Input
        {...props}
        value={field.state.value ?? ''}
        onValueChange={(value) => field.handleChange(value)}
        onBlur={field.handleBlur}
      />
    </FormField>
  );
}

type TypedInputFieldProps = Omit<InputFieldProps, 'type'>;

export function TextField(props: TypedInputFieldProps) {
  return <InputField {...props} type="text" />;
}

export function EmailField(props: TypedInputFieldProps) {
  return <InputField autoComplete="email" {...props} type="email" />;
}

export function PasswordField(props: TypedInputFieldProps) {
  return <InputField autoComplete="current-password" {...props} type="password" />;
}
