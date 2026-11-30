import { addMonths, addYears, endOfQuarter, endOfYear, isValid, parseISO, subDays } from 'date-fns';

import { toIsoDate } from './dates';

export type IsoDateRange = { start: string; end: string };
export type DateRangeValue = { from: Date | undefined; to: Date | undefined };

export function fromIsoDate(value: string | null | undefined): Date | undefined {
  if (!value) return undefined;
  const date = parseISO(value);
  return isValid(date) ? date : undefined;
}

export function fromIsoDateRange(range: IsoDateRange): DateRangeValue {
  return { from: fromIsoDate(range.start), to: fromIsoDate(range.end) };
}

export function toIsoDateRange(range: Partial<DateRangeValue> | null | undefined): IsoDateRange {
  return {
    start: range?.from ? toIsoDate(range.from) : '',
    end: range?.to ? toIsoDate(range.to) : '',
  };
}

export type DateRangePreset = { months: number } | { years: number } | 'endOfQuarter' | 'endOfYear';

export function dateRangeFromPreset(from: Date, preset: DateRangePreset): DateRangeValue {
  if (preset === 'endOfQuarter') return { from, to: endOfQuarter(from) };
  if (preset === 'endOfYear') return { from, to: endOfYear(from) };
  const next = 'months' in preset ? addMonths(from, preset.months) : addYears(from, preset.years);
  return { from, to: next.getDate() === from.getDate() ? subDays(next, 1) : next };
}
