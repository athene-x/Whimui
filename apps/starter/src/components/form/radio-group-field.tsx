'use client';

import type { ReactNode } from 'react';

import { useFieldContext } from '@athene-x/whimui/form';

import { FieldItem, FieldLabel } from '@/components/athene-x/field';
import { RadioGroup, RadioGroupItem } from '@/components/athene-x/radio-group';

import { FormGroupField, type FieldFrameProps } from './form-field';

export type RadioGroupOption = { value: string; label: ReactNode; disabled?: boolean };

export function RadioGroupField({
  options,
  disabled,
  ...frame
}: FieldFrameProps & { options: readonly RadioGroupOption[]; disabled?: boolean }) {
  const field = useFieldContext<string>();

  return (
    <FormGroupField
      {...frame}
      render={
        <RadioGroup
          value={field.state.value ?? ''}
          disabled={disabled}
          onValueChange={(value) => field.handleChange(value as string)}
        />
      }
    >
      {options.map((option) => (
        <FieldItem key={option.value} className="items-center">
          <RadioGroupItem
            value={option.value}
            disabled={option.disabled}
            onBlur={field.handleBlur}
          />
          <FieldLabel>{option.label}</FieldLabel>
        </FieldItem>
      ))}
    </FormGroupField>
  );
}
