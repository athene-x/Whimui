'use client';

import type { ReactNode } from 'react';

import { groupOptions, useFieldContext } from '@athene-x/whimui/form';

import { Checkbox } from '@/components/athene-x/checkbox';
import { CheckboxGroup } from '@/components/athene-x/checkbox-group';
import { FieldDescription, FieldItem, FieldLabel } from '@/components/athene-x/field';

import { FormGroupField, type FieldFrameProps } from './form-field';

export type CheckboxGroupOption = {
  value: string;
  label: ReactNode;
  description?: ReactNode;
  group?: string;
  disabled?: boolean;
};

export function CheckboxGroupField({
  options,
  disabled,
  ...frame
}: FieldFrameProps & { options: readonly CheckboxGroupOption[]; disabled?: boolean }) {
  const field = useFieldContext<string[]>();

  return (
    <FormGroupField
      {...frame}
      render={
        <CheckboxGroup
          value={field.state.value ?? []}
          disabled={disabled}
          onValueChange={(value) => field.handleChange(value)}
        />
      }
    >
      {groupOptions(options).map((group) => (
        <div key={group.name ?? ''} className="flex flex-col gap-2">
          {group.name != null && (
            <p className="text-sm font-medium text-muted-foreground">{group.name}</p>
          )}
          {group.options.map((option) => (
            <FieldItem key={option.value}>
              <Checkbox value={option.value} disabled={option.disabled} onBlur={field.handleBlur} />
              <div className="flex flex-col gap-0.5">
                <FieldLabel>{option.label}</FieldLabel>
                {option.description != null && (
                  <FieldDescription>{option.description}</FieldDescription>
                )}
              </div>
            </FieldItem>
          ))}
        </div>
      ))}
    </FormGroupField>
  );
}
