'use client';

import type { ReactNode } from 'react';

import { combinedFieldRootState, useFormContext } from '@athene-x/whimui/form';
import {
  dateRangeFromPreset,
  fromIsoDateRange,
  toIsoDateRange,
  type DateRangePreset,
} from '@athene-x/whimui/i18n';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/athene-x/button';
import { DatePicker } from '@/components/athene-x/date-picker';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/athene-x/field';

const PRESETS: readonly DateRangePreset[] = [
  { months: 1 },
  { months: 3 },
  { months: 6 },
  { years: 1 },
  'endOfQuarter',
  'endOfYear',
];

export type DateRangeFieldProps = {
  names: readonly [start: string, end: string];
  label: ReactNode;
  description?: ReactNode;
  placeholder?: string;
  fieldClassName?: string;
  disabled?: boolean;
  presets?: boolean;
};

export function DateRangeField({
  names: [startName, endName],
  label,
  description,
  placeholder,
  fieldClassName,
  disabled,
  presets = true,
}: DateRangeFieldProps) {
  const t = useTranslations('ui.dateRange');
  const locale = useLocale();
  const form = useFormContext();

  const touch = () => {
    for (const name of [startName, endName]) {
      form.setFieldMeta(name as never, (meta) => ({ ...meta, isTouched: true }) as never);
    }
  };

  return (
    <form.Subscribe
      selector={(state) => {
        const values = state.values as Record<string, unknown>;
        const meta = state.fieldMeta as Record<
          string,
          Parameters<typeof combinedFieldRootState>[0][number]
        >;
        return [values[startName], values[endName], meta[startName], meta[endName]] as const;
      }}
    >
      {([start, end, startMeta, endMeta]) => {
        const state = combinedFieldRootState([startMeta, endMeta]);
        const range = fromIsoDateRange({
          start: typeof start === 'string' ? start : '',
          end: typeof end === 'string' ? end : '',
        });
        const setRange = (next: Parameters<typeof toIsoDateRange>[0]) => {
          const iso = toIsoDateRange(next);
          form.setFieldValue(startName as never, iso.start as never);
          form.setFieldValue(endName as never, iso.end as never);
        };

        return (
          <Field invalid={state.invalid} className={fieldClassName}>
            <FieldLabel>{label}</FieldLabel>
            <DatePicker
              mode="range"
              locale={locale}
              disabled={disabled}
              placeholder={placeholder ?? t('placeholder')}
              clearLabel={t('clear')}
              value={range}
              onValueChange={setRange}
              onOpenChange={(open) => {
                if (!open) touch();
              }}
            />
            {presets && !disabled && (
              <div className="flex flex-wrap gap-1">
                {PRESETS.map((preset) => (
                  <Button
                    key={typeof preset === 'string' ? preset : JSON.stringify(preset)}
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setRange(dateRangeFromPreset(range.from ?? new Date(), preset));
                      touch();
                    }}
                  >
                    {typeof preset === 'string'
                      ? t(`presets.${preset}`)
                      : 'months' in preset
                        ? t('presets.months', { count: preset.months })
                        : t('presets.year')}
                  </Button>
                ))}
              </div>
            )}
            {description != null && <FieldDescription>{description}</FieldDescription>}
            <FieldError errors={state.errors} />
          </Field>
        );
      }}
    </form.Subscribe>
  );
}
