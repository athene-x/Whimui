import type { FilterNode, FilterTerm, ListQueryParams, SortTerm } from './list-query';

import { FIRST_PAGE, MAX_LIST_SIZE } from './list-query';

const DEFAULT_SIZE = 20;

export type SortDirection = 'asc' | 'desc';

export type SelectedFilter<TFilterField extends string = string> = {
  field: TFilterField;
  values: string[];
};

/** A range on one field; `''` leaves that end open. */
export type SelectedRange<TRangeField extends string = string> = {
  field: TRangeField;
  from: string;
  to: string;
};

export type RangeValue = { from: string; to: string };

export type RangeFieldOptions = {
  /** Send the upper end as `lt` the next day when it is an ISO date (timestamp fields). */
  endExclusive?: boolean;
};

export type ListQueryState<
  TSortField extends string = string,
  TFilterField extends string = string,
  TRangeField extends string = never,
> = {
  searchTerm: string;
  sort: SortTerm<TSortField> | undefined;
  filters: SelectedFilter<TFilterField>[];
  ranges: SelectedRange<TRangeField>[];
  page: number;
  size: number;
};

export type ListQueryAction<
  TSortField extends string = string,
  TFilterField extends string = string,
  TRangeField extends string = never,
> =
  | { type: 'search'; searchTerm: string }
  | { type: 'toggleSort'; field: TSortField }
  | { type: 'sort'; sort: SortTerm<TSortField> | undefined }
  | { type: 'filter'; field: TFilterField; values: string[] }
  | { type: 'range'; field: TRangeField; from: string; to: string }
  | { type: 'page'; page: number }
  | { type: 'size'; size: number }
  /** `replace`: a correction (page past the end) that a URL-backed list should not add to history. */
  | { type: 'pagination'; page: number; size: number; replace?: boolean }
  | { type: 'reset'; state: ListQueryState<TSortField, TFilterField, TRangeField> };

export type ListQueryDefaults<
  TSortField extends string = string,
  TFilterField extends string = string,
  TRangeField extends string = never,
> = {
  sort?: SortTerm<TSortField>;
  filters?: SelectedFilter<TFilterField>[];
  ranges?: SelectedRange<TRangeField>[];
  size?: number;
};

export function createListQueryState<
  TSortField extends string,
  TFilterField extends string,
  TRangeField extends string = never,
>(
  defaults: ListQueryDefaults<TSortField, TFilterField, TRangeField> = {},
): ListQueryState<TSortField, TFilterField, TRangeField> {
  return {
    searchTerm: '',
    sort: defaults.sort,
    filters: defaults.filters ?? [],
    ranges: defaults.ranges ?? [],
    page: FIRST_PAGE,
    size: normalizeSize(defaults.size),
  };
}

export function listQueryReducer<
  TSortField extends string,
  TFilterField extends string,
  TRangeField extends string = never,
>(
  state: ListQueryState<TSortField, TFilterField, TRangeField>,
  action: ListQueryAction<TSortField, TFilterField, TRangeField>,
): ListQueryState<TSortField, TFilterField, TRangeField> {
  switch (action.type) {
    case 'search':
      return { ...state, searchTerm: action.searchTerm.trim(), page: FIRST_PAGE };
    case 'toggleSort':
      return { ...state, sort: toggleSort(state.sort, action.field), page: FIRST_PAGE };
    case 'sort':
      return { ...state, sort: action.sort, page: FIRST_PAGE };
    case 'filter':
      return {
        ...state,
        filters: replaceFilter(state.filters, action.field, action.values),
        page: FIRST_PAGE,
      };
    case 'range':
      return {
        ...state,
        ranges: replaceRange(state.ranges, action.field, action.from, action.to),
        page: FIRST_PAGE,
      };
    case 'size':
      return { ...state, size: normalizeSize(action.size), page: FIRST_PAGE };
    case 'page':
      return { ...state, page: Math.max(FIRST_PAGE, action.page) };
    case 'pagination': {
      const size = normalizeSize(action.size);
      return size === state.size
        ? { ...state, page: Math.max(FIRST_PAGE, action.page) }
        : { ...state, size, page: FIRST_PAGE };
    }
    case 'reset':
      // `ranges ?? []`: states built before ranges existed omit the key.
      return {
        ...action.state,
        ranges: action.state.ranges ?? [],
        size: normalizeSize(action.state.size),
      };
  }
}

/** Invalid sizes fall back to the default; positive integers are kept, capped at `MAX_LIST_SIZE`. */
function normalizeSize(size: number | undefined): number {
  if (size === undefined || !Number.isInteger(size) || size <= 0) return DEFAULT_SIZE;
  return Math.min(size, MAX_LIST_SIZE);
}

export function toListQueryParams<
  TSortField extends string,
  TFilterField extends string,
  TRangeField extends string = never,
>(
  state: ListQueryState<TSortField, TFilterField, TRangeField>,
  rangeOptions: Partial<Record<TRangeField, RangeFieldOptions>> = {},
): ListQueryParams<TSortField, TFilterField | TRangeField> {
  return {
    searchTerm: state.searchTerm || undefined,
    sort: state.sort ? [state.sort] : [],
    filters: [
      ...state.filters.flatMap(toFilterTerm),
      ...state.ranges.flatMap((range) => toRangeTerms(range, rangeOptions[range.field])),
    ],
    page: state.page,
    size: state.size,
  };
}

/** Adds a fixed condition, which no user action changes, to the params. It never reaches the URL. */
export function withFixedFilter<TSortField extends string, TFilterField extends string>(
  params: ListQueryParams<TSortField, TFilterField>,
  filter: FilterNode<TFilterField> | undefined,
): ListQueryParams<TSortField, TFilterField> {
  return filter ? { ...params, filter } : params;
}

export function sortDirection(
  state: ListQueryState<string, string, string>,
  field: string,
): SortDirection | undefined {
  if (state.sort?.field !== field) return undefined;
  return state.sort.descending ? 'desc' : 'asc';
}

export function filterValues(
  state: ListQueryState<string, string, string>,
  field: string,
): string[] {
  return state.filters.find((filter) => filter.field === field)?.values ?? [];
}

const OPEN_RANGE: RangeValue = { from: '', to: '' };

export function rangeValue(
  state: ListQueryState<string, string, string>,
  field: string,
): RangeValue {
  const range = state.ranges.find((selected) => selected.field === field);
  return range ? { from: range.from, to: range.to } : OPEN_RANGE;
}

function toggleSort<TSortField extends string>(
  sort: SortTerm<TSortField> | undefined,
  field: TSortField,
): SortTerm<TSortField> | undefined {
  if (sort?.field !== field) return { field, descending: false };
  return sort.descending ? undefined : { field, descending: true };
}

function replaceFilter<TFilterField extends string>(
  filters: SelectedFilter<TFilterField>[],
  field: TFilterField,
  values: string[],
): SelectedFilter<TFilterField>[] {
  const others = filters.filter((filter) => filter.field !== field);
  return values.length > 0 ? [...others, { field, values }] : others;
}

function toFilterTerm<TFilterField extends string>({
  field,
  values,
}: SelectedFilter<TFilterField>): FilterTerm<TFilterField>[] {
  return values.filter(Boolean).map((value) => ({ field, operator: 'eq', value }));
}

function replaceRange<TRangeField extends string>(
  ranges: SelectedRange<TRangeField>[],
  field: TRangeField,
  from: string,
  to: string,
): SelectedRange<TRangeField>[] {
  const others = ranges.filter((range) => range.field !== field);
  return from || to ? [...others, { field, from, to }] : others;
}

function toRangeTerms<TRangeField extends string>(
  { field, from, to }: SelectedRange<TRangeField>,
  options: RangeFieldOptions | undefined,
): FilterTerm<TRangeField>[] {
  const terms: FilterTerm<TRangeField>[] = [];
  if (from) terms.push({ field, operator: 'ge', value: from });
  if (to) {
    const nextDay = options?.endExclusive ? nextIsoDate(to) : undefined;
    terms.push(
      nextDay ? { field, operator: 'lt', value: nextDay } : { field, operator: 'le', value: to },
    );
  }
  return terms;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** The calendar day after an ISO date (`YYYY-MM-DD`), in UTC; `undefined` for anything else. */
function nextIsoDate(value: string): string | undefined {
  const match = ISO_DATE.exec(value);
  if (!match) return undefined;
  const [, year, month, day] = match.map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}
