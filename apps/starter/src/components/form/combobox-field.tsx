'use client';

import type { ReactNode } from 'react';

import { resolveSelectedOption, useFieldContext, type ValueOption } from '@athene-x/whimui/form';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from '@/components/athene-x/combobox';

import { FormField, type FieldFrameProps } from './form-field';

export type ComboboxFieldProps<TOption extends ValueOption> = FieldFrameProps & {
  options: readonly TOption[];
  selectedOption?: TOption;
  onSearchChange?: (search: string) => void;
  renderOption?: (option: TOption) => ReactNode;
  placeholder?: string;
  disabled?: boolean;
  emptyText?: ReactNode;
};

export function ComboboxField<TOption extends ValueOption>({
  label,
  description,
  fieldClassName,
  options,
  selectedOption,
  onSearchChange,
  renderOption,
  placeholder,
  disabled,
  emptyText,
}: ComboboxFieldProps<TOption>) {
  const t = useTranslations('ui.combobox');
  const field = useFieldContext<string>();
  const [lastSelection, setLastSelection] = useState<ValueOption | null>(null);
  const selected = resolveSelectedOption(field.state.value, {
    options,
    selectedOption,
    lastSelection,
  });

  return (
    <FormField label={label} description={description} fieldClassName={fieldClassName}>
      <Combobox
        items={options}
        value={selected}
        disabled={disabled}
        filter={onSearchChange ? null : undefined}
        itemToStringLabel={(option: ValueOption) => option.label}
        itemToStringValue={(option: ValueOption) => option.value}
        isItemEqualToValue={(option: ValueOption, current: ValueOption) =>
          option.value === current.value
        }
        onInputValueChange={(search, details) => {
          if (details.reason === 'input-change' || details.reason === 'input-clear')
            onSearchChange?.(search);
        }}
        onValueChange={(option: ValueOption | null) => {
          setLastSelection(option);
          field.handleChange(option?.value ?? '');
        }}
      >
        <ComboboxInput showClear placeholder={placeholder} onBlur={field.handleBlur} />
        <ComboboxContent>
          <ComboboxEmpty>{emptyText ?? t('empty')}</ComboboxEmpty>
          <ComboboxList>
            {(option: TOption) => (
              <ComboboxItem key={option.value} value={option}>
                {renderOption ? renderOption(option) : option.label}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </FormField>
  );
}
