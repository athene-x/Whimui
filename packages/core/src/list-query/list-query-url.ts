import type { SortTerm } from './list-query';

import { FIRST_PAGE, MAX_LIST_SIZE } from './list-query';
import {
  type ListQueryAction,
  type ListQueryDefaults,
  type ListQueryState,
  type SelectedFilter,
  type SelectedRange,
  createListQueryState,
  listQueryReducer,
} from './list-query-state';

/** The keys a list URL uses for itself; filter and range fields cannot take these names. */
export const RESERVED_LIST_URL_KEYS = ['q', 'sort', 'page', 'size'] as const;

const RANGE_SEPARATOR = '..';

export type ListUrlFields<
  TSortField extends string = string,
  TFilterField extends string = string,
  TRangeField extends string = never,
> = {
  /** Sort fields read from the URL; others fall back to the default sort. */
  sortFields?: readonly TSortField[];
  /** Filter fields read from the URL, one repeated key per value. */
  filterFields?: readonly TFilterField[];
  /** Range fields read from the URL as `from..to`. */
  rangeFields?: readonly TRangeField[];
};

export type ListUrlConfig<
  TSortField extends string = string,
  TFilterField extends string = string,
  TRangeField extends string = never,
> = ListQueryDefaults<TSortField, TFilterField, TRangeField> &
  ListUrlFields<TSortField, TFilterField, TRangeField>;

export type ListUrlMode = 'push' | 'replace';

/**
 * How `useListQuery` reads and writes the page URL, without depending on a router. In Next.js,
 * pass `useSearchParams()` and call `history.pushState`/`replaceState` in `navigate`.
 */
export type ListUrlAdapter = {
  /** The current search params, e.g. `URLSearchParams` or Next's `ReadonlyURLSearchParams`. */
  searchParams: SearchParamsReader & { toString: () => string };
  /** Moves to `search` (no leading `?`; `''` for a clean URL) with a new or replaced entry. */
  navigate: (search: string, mode: ListUrlMode) => void;
};

type SearchParamsReader = {
  get: (key: string) => string | null;
  getAll: (key: string) => string[];
  has: (key: string) => boolean;
};

/** Throws when a filter or range field uses a key the list URL reserves for itself. */
export function assertListUrlFields(fields: ListUrlFields<string, string, string>): void {
  for (const field of [...(fields.filterFields ?? []), ...(fields.rangeFields ?? [])]) {
    if ((RESERVED_LIST_URL_KEYS as readonly string[]).includes(field)) {
      throw new Error(`"${field}" is reserved in list URLs and cannot be a filter or range field.`);
    }
  }
}

/** Page, size and sort changes add a history entry; search, filters, ranges and reset replace it. */
export function listUrlMode(
  action: Pick<ListQueryAction<string, string, string>, 'type'> & { replace?: boolean },
): ListUrlMode {
  if (action.replace) return 'replace';
  switch (action.type) {
    case 'page':
    case 'size':
    case 'pagination':
    case 'sort':
    case 'toggleSort':
      return 'push';
    default:
      return 'replace';
  }
}

/**
 * The URL search params for a list state. Values equal to the defaults are left out; a cleared
 * default is written with an empty value (`status=`, `sort=`) so it survives a reload.
 */
export function listStateToSearchParams<
  TSortField extends string,
  TFilterField extends string,
  TRangeField extends string = never,
>(
  state: ListQueryState<TSortField, TFilterField, TRangeField>,
  config: ListUrlConfig<TSortField, TFilterField, TRangeField>,
): URLSearchParams {
  const defaults = createListQueryState(config);
  const params = new URLSearchParams();

  if (state.searchTerm) params.set('q', state.searchTerm);
  if (!sameSort(state.sort, defaults.sort)) params.set('sort', sortValue(state.sort));
  if (state.page !== FIRST_PAGE) params.set('page', String(state.page));
  if (state.size !== defaults.size) params.set('size', String(state.size));

  for (const field of config.filterFields ?? []) {
    const values = filterOf(state.filters, field);
    if (sameValues(values, filterOf(defaults.filters, field))) continue;
    if (values.length === 0) params.append(field, '');
    for (const value of values) params.append(field, value);
  }

  for (const field of config.rangeFields ?? []) {
    const range = rangeOf(state.ranges, field);
    const fallback = rangeOf(defaults.ranges, field);
    if (range.from === fallback.from && range.to === fallback.to) continue;
    params.set(field, range.from || range.to ? `${range.from}${RANGE_SEPARATOR}${range.to}` : '');
  }

  return params;
}

/**
 * The list state a URL describes. Absent keys mean the default; undeclared fields, unknown sort
 * fields, invalid numbers and malformed ranges are ignored so a hand-edited link cannot reach
 * the API. Safe on the server.
 */
export function listStateFromSearchParams<
  TSortField extends string,
  TFilterField extends string,
  TRangeField extends string = never,
>(
  searchParams: SearchParamsReader,
  config: ListUrlConfig<TSortField, TFilterField, TRangeField>,
): ListQueryState<TSortField, TFilterField, TRangeField> {
  const defaults = createListQueryState(config);

  const filterFields = new Set<string>(config.filterFields ?? []);
  const filters: SelectedFilter<TFilterField>[] = defaults.filters.filter(
    (filter) => !filterFields.has(filter.field) || !searchParams.has(filter.field),
  );
  for (const field of config.filterFields ?? []) {
    if (!searchParams.has(field)) continue;
    const values = [...new Set(searchParams.getAll(field).filter(Boolean))];
    if (values.length > 0) filters.push({ field, values });
  }

  const rangeFields = new Set<string>(config.rangeFields ?? []);
  const ranges: SelectedRange<TRangeField>[] = defaults.ranges.filter(
    (range) => !rangeFields.has(range.field) || !readsRange(searchParams.get(range.field)),
  );
  for (const field of config.rangeFields ?? []) {
    const value = searchParams.get(field);
    if (!readsRange(value)) continue;
    const range = parseRange(value);
    if (range) ranges.push({ field, ...range });
  }

  return {
    searchTerm: searchParams.get('q')?.trim() ?? '',
    sort: parseSort(searchParams.get('sort'), config.sortFields, defaults.sort),
    filters,
    ranges,
    page: positiveInteger(searchParams.get('page')) ?? FIRST_PAGE,
    size: Math.min(positiveInteger(searchParams.get('size')) ?? defaults.size, MAX_LIST_SIZE),
  };
}

function sortValue(sort: SortTerm | undefined): string {
  if (!sort) return '';
  return sort.descending ? `-${sort.field}` : sort.field;
}

function sameSort(a: SortTerm | undefined, b: SortTerm | undefined): boolean {
  return sortValue(a) === sortValue(b);
}

function parseSort<TSortField extends string>(
  value: string | null,
  sortFields: readonly TSortField[] | undefined,
  fallback: SortTerm<TSortField> | undefined,
): SortTerm<TSortField> | undefined {
  if (value === null || !sortFields) return fallback;
  if (value === '') return undefined;
  const descending = value.startsWith('-');
  const field = (descending ? value.slice(1) : value) as TSortField;
  if (!sortFields.includes(field)) return fallback;
  return descending ? { field, descending: true } : { field };
}

function filterOf(filters: readonly SelectedFilter[], field: string): string[] {
  return filters.find((filter) => filter.field === field)?.values ?? [];
}

function sameValues(a: readonly string[], b: readonly string[]): boolean {
  const left = new Set(a);
  const right = new Set(b);
  return left.size === right.size && [...left].every((value) => right.has(value));
}

function rangeOf(ranges: readonly SelectedRange<string>[], field: string) {
  const range = ranges.find((selected) => selected.field === field);
  return { from: range?.from ?? '', to: range?.to ?? '' };
}

/** A range key counts when it is cleared (`''`) or well formed; malformed values are ignored. */
function readsRange(value: string | null): value is string {
  return value !== null && (value === '' || parseRange(value) !== undefined);
}

function parseRange(value: string): { from: string; to: string } | undefined {
  if (value === '') return undefined;
  const parts = value.split(RANGE_SEPARATOR);
  if (parts.length !== 2) return undefined;
  const [from, to] = parts;
  return from || to ? { from, to } : undefined;
}

function positiveInteger(value: string | null): number | undefined {
  if (value === null || !/^\d+$/.test(value)) return undefined;
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= FIRST_PAGE ? number : undefined;
}

/**
 * Applies an action for a URL-backed list: the next state, its search string and whether it
 * adds a history entry. Chain from the returned `state` when several actions run before the URL
 * updates. Throws for a field the URL does not declare, since the change would be dropped.
 */
export function nextListUrl<
  TSortField extends string,
  TFilterField extends string,
  TRangeField extends string = never,
>(
  state: ListQueryState<TSortField, TFilterField, TRangeField>,
  action: ListQueryAction<TSortField, TFilterField, TRangeField>,
  config: ListUrlConfig<TSortField, TFilterField, TRangeField>,
): {
  state: ListQueryState<TSortField, TFilterField, TRangeField>;
  search: string;
  mode: ListUrlMode;
} {
  assertDeclared(action, config);
  const next = listQueryReducer(state, action);
  return {
    state: next,
    search: listStateToSearchParams(next, config).toString(),
    mode: listUrlMode(action),
  };
}

function assertDeclared<
  TSortField extends string,
  TFilterField extends string,
  TRangeField extends string,
>(
  action: ListQueryAction<TSortField, TFilterField, TRangeField>,
  config: ListUrlFields<TSortField, TFilterField, TRangeField>,
): void {
  const [field, declared, kind] =
    action.type === 'filter'
      ? [action.field, config.filterFields, 'filterFields']
      : action.type === 'range'
        ? [action.field, config.rangeFields, 'rangeFields']
        : action.type === 'toggleSort'
          ? [action.field, config.sortFields, 'sortFields']
          : action.type === 'sort' && action.sort
            ? [action.sort.field, config.sortFields, 'sortFields']
            : [undefined, undefined, ''];
  if (field !== undefined && !(declared as readonly string[] | undefined)?.includes(field)) {
    throw new Error(`"${field}" is not in ${kind}, so a URL-backed list would drop it.`);
  }
}

/**
 * The search box text after the URL's `q` changes: kept while a keystroke is pending or when it
 * already matches (so a trailing space being typed survives), otherwise the URL's term.
 */
export function syncSearchInput(current: string, urlTerm: string, pending: boolean): string {
  return pending || current.trim() === urlTerm ? current : urlTerm;
}

/**
 * The list's own keys for `state`, followed by the keys in `current` that are not the list's
 * (a `tab`, a `callbackUrl`, utm keys), in their original order.
 */
export function mergeListSearch<
  TSortField extends string,
  TFilterField extends string,
  TRangeField extends string = never,
>(
  state: ListQueryState<TSortField, TFilterField, TRangeField>,
  current: string,
  config: ListUrlConfig<TSortField, TFilterField, TRangeField>,
): string {
  const owned = new Set<string>([
    ...RESERVED_LIST_URL_KEYS,
    ...(config.filterFields ?? []),
    ...(config.rangeFields ?? []),
  ]);
  const params = listStateToSearchParams(state, config);
  for (const [key, value] of new URLSearchParams(current)) {
    if (!owned.has(key)) params.append(key, value);
  }
  return params.toString();
}

/**
 * What a URL-backed list knows between renders: the URL it last rendered and the state an
 * action produced that the URL has not shown yet.
 */
export type ListUrlTracker<
  TSortField extends string = string,
  TFilterField extends string = string,
  TRangeField extends string = never,
> = {
  search: string;
  state: ListQueryState<TSortField, TFilterField, TRangeField>;
  pending?: { search: string; state: ListQueryState<TSortField, TFilterField, TRangeField> };
};

/**
 * Records the URL a render saw. A changed URL (the action landed, Back/Forward, a link) drops
 * the pending state, so an action after Back never revives a state the user undid.
 */
export function trackListUrl<
  TSortField extends string,
  TFilterField extends string,
  TRangeField extends string = never,
>(
  tracker: ListUrlTracker<TSortField, TFilterField, TRangeField> | undefined,
  search: string,
  state: ListQueryState<TSortField, TFilterField, TRangeField>,
): ListUrlTracker<TSortField, TFilterField, TRangeField> {
  if (tracker && tracker.search === search) return { ...tracker, state };
  return { search, state };
}

/**
 * Applies an action to a URL-backed list: builds on the pending state when the URL has not
 * caught up yet (two actions in one tick), keeps foreign keys, and returns no navigation when
 * the URL would not change.
 */
export function applyListUrlAction<
  TSortField extends string,
  TFilterField extends string,
  TRangeField extends string = never,
>(
  tracker: ListUrlTracker<TSortField, TFilterField, TRangeField>,
  action: ListQueryAction<TSortField, TFilterField, TRangeField>,
  config: ListUrlConfig<TSortField, TFilterField, TRangeField>,
): {
  tracker: ListUrlTracker<TSortField, TFilterField, TRangeField>;
  navigation?: { search: string; mode: ListUrlMode };
} {
  const base = tracker.pending ?? { search: tracker.search, state: tracker.state };
  const result = nextListUrl(base.state, action, config);
  const before = mergeListSearch(base.state, base.search, config);
  const search = mergeListSearch(result.state, base.search, config);
  if (search === before) return { tracker };
  return {
    tracker: { ...tracker, pending: { search, state: result.state } },
    navigation: { search, mode: result.mode },
  };
}
