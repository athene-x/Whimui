'use client';

import type { ListQuery } from '@athene-x/whimui/list-query';

import { fromIsoDateRange, toIsoDateRange } from '@athene-x/whimui/i18n';
import { useLocale, useTranslations } from 'next-intl';

import { DatePicker } from '@/components/athene-x/date-picker';

export type ListDateRangeFilterProps<TField extends string> = {
  list: Pick<ListQuery<string, string, TField>, 'getRange' | 'setRange'>;
  field: TField;
  label: string;
  className?: string;
};

/** A date-range filter bound to a list's range field; ends are ISO dates, clearing opens both. */
export function ListDateRangeFilter<TField extends string>({
  list,
  field,
  label,
  className,
}: ListDateRangeFilterProps<TField>) {
  const t = useTranslations('ui.dateRange');
  const locale = useLocale();
  const { from, to } = list.getRange(field);

  return (
    <div className={className} role="group" aria-label={label}>
      <DatePicker
        mode="range"
        locale={locale}
        placeholder={label}
        clearLabel={t('clear')}
        value={fromIsoDateRange({ start: from, end: to })}
        onValueChange={(range) => {
          const { start, end } = toIsoDateRange(range);
          list.setRange(field, { from: start, to: end });
        }}
      />
    </div>
  );
}
