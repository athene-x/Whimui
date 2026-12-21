'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';

import type { ListQueryParams, SortTerm } from './list-query';
import type { ListPage } from './list-query-table';

import {
  type ListQueryAction,
  type ListQueryDefaults,
  type ListQueryState,
  type RangeFieldOptions,
  type RangeValue,
  type SortDirection,
  createListQueryState,
  filterValues,
  listQueryReducer,
  rangeValue,
  sortDirection,
  toListQueryParams,
} from './list-query-state';
import {
  type ListUrlAdapter,
  type ListUrlConfig,
  assertListUrlFields,
  listStateFromSearchParams,
  nextListUrl,
  syncSearchInput,
} from './list-query-url';

const DEFAULT_SEARCH_DELAY_MS = 300;

export type ListQueryOptions<
  TSortField extends string = string,
  TFilterField extends string = string,
  TRangeField extends string = never,
> = ListQueryDefaults<TSortField, TFilterField, TRangeField> & {
  searchDelayMs?: number;
  /** Sort fields a URL-backed list reads from and writes to the URL. */
  sortFields?: readonly TSortField[];
  /** Filter fields a URL-backed list reads from and writes to the URL. */
  filterFields?: readonly TFilterField[];
  /** Range fields, as a list or with options such as `{ createdAt: { endExclusive: true } }`. */
  rangeFields?: readonly TRangeField[] | Partial<Record<TRangeField, RangeFieldOptions>>;
  /** Keep the list's state in the page URL. Read once, on mount, like the defaults. */
  url?: ListUrlAdapter;
};

export type ListQuery<
  TSortField extends string = string,
  TFilterField extends string = string,
  TRangeField extends string = never,
> = {
  params: ListQueryParams<TSortField, TFilterField | TRangeField>;
  searchInput: string;
  sort: SortTerm<TSortField> | undefined;
  page: number;
  size: number;
  setSearchInput: (value: string) => void;
  setPage: (page: number) => void;
  setSize: (size: number) => void;
  /** `replace`: a correction that a URL-backed list should not add to history. */
  setPagination: (pagination: ListPage, options?: { replace?: boolean }) => void;
  setSort: (sort: SortTerm<TSortField> | undefined) => void;
  toggleSort: (field: TSortField) => void;
  sortDirection: (field: TSortField) => SortDirection | undefined;
  setFilter: (field: TFilterField, values: string[]) => void;
  getFilter: (field: TFilterField) => string[];
  setRange: (field: TRangeField, range: RangeValue) => void;
  getRange: (field: TRangeField) => RangeValue;
  reset: () => void;
};

type Config<TSortField extends string, TFilterField extends string, TRangeField extends string> = {
  url: ListUrlConfig<TSortField, TFilterField, TRangeField>;
  rangeOptions: Partial<Record<TRangeField, RangeFieldOptions>>;
};

function toConfig<
  TSortField extends string,
  TFilterField extends string,
  TRangeField extends string,
>(
  options: ListQueryOptions<TSortField, TFilterField, TRangeField>,
): Config<TSortField, TFilterField, TRangeField> {
  const { rangeFields = [], sortFields, filterFields, sort, filters, ranges, size } = options;
  const rangeOptions: Partial<Record<TRangeField, RangeFieldOptions>> = Array.isArray(rangeFields)
    ? {}
    : (rangeFields as Partial<Record<TRangeField, RangeFieldOptions>>);
  const rangeList = (
    Array.isArray(rangeFields) ? rangeFields : Object.keys(rangeFields)
  ) as readonly TRangeField[];
  const url = { sort, filters, ranges, size, sortFields, filterFields, rangeFields: rangeList };
  if (options.url) assertListUrlFields(url);
  return { url, rangeOptions };
}

type Pending<TSortField extends string, TFilterField extends string, TRangeField extends string> = {
  /** The URL search the pending state was computed from. */
  from: string;
  search: string;
  state: ListQueryState<TSortField, TFilterField, TRangeField>;
};

export function useListQuery<
  TSortField extends string = string,
  TFilterField extends string = string,
  TRangeField extends string = never,
>(
  options: ListQueryOptions<TSortField, TFilterField, TRangeField> = {},
): ListQuery<TSortField, TFilterField, TRangeField> {
  const searchDelayMs = options.searchDelayMs ?? DEFAULT_SEARCH_DELAY_MS;
  const url = options.url;

  const [config] = useState(() => toConfig(options));
  const [initialState] = useState(() =>
    createListQueryState<TSortField, TFilterField, TRangeField>(config.url),
  );
  const [memoryState, dispatch] = useReducer(
    listQueryReducer<TSortField, TFilterField, TRangeField>,
    initialState,
  );

  const search = url ? url.searchParams.toString() : undefined;
  const urlState = useMemo(
    () =>
      search === undefined
        ? undefined
        : listStateFromSearchParams(new URLSearchParams(search), config.url),
    [search, config],
  );
  const state = urlState ?? memoryState;

  // Event handlers read the adapter and the URL's state through refs, so actions keep stable
  // identities. `pending` holds the state an action produced until the URL catches up, so two
  // actions in one tick (sort, then pagination from TanStack Table) build on each other.
  const urlRef = useRef(url);
  const syncedRef = useRef({ search: search ?? '', state });
  const pendingRef = useRef<Pending<TSortField, TFilterField, TRangeField> | undefined>(undefined);
  useLayoutEffect(() => {
    urlRef.current = url;
    syncedRef.current = { search: search ?? '', state };
  });

  const apply = useCallback(
    (action: ListQueryAction<TSortField, TFilterField, TRangeField>) => {
      const adapter = urlRef.current;
      if (!adapter) {
        dispatch(action);
        return;
      }
      const synced = syncedRef.current;
      const pending = pendingRef.current?.from === synced.search ? pendingRef.current : undefined;
      const base = pending ?? synced;
      const result = nextListUrl(base.state, action, config.url);
      if (result.search === base.search) return;
      pendingRef.current = { from: synced.search, search: result.search, state: result.state };
      adapter.navigate(result.search, result.mode);
    },
    [config],
  );

  const [searchInput, setSearchInputValue] = useState(() => urlState?.searchTerm ?? '');
  const searchTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(searchTimer.current), []);

  // Back/Forward or a link changed `q`: show it, unless the user is mid-typing.
  const urlTerm = urlState?.searchTerm;
  useEffect(() => {
    if (urlTerm === undefined) return;
    setSearchInputValue((current) =>
      syncSearchInput(current, urlTerm, searchTimer.current !== undefined),
    );
  }, [urlTerm]);

  const setSearchInput = useCallback(
    (value: string) => {
      setSearchInputValue(value);
      clearTimeout(searchTimer.current);
      searchTimer.current = setTimeout(() => {
        searchTimer.current = undefined;
        apply({ type: 'search', searchTerm: value });
      }, searchDelayMs);
    },
    [apply, searchDelayMs],
  );

  const reset = useCallback(() => {
    clearTimeout(searchTimer.current);
    searchTimer.current = undefined;
    setSearchInputValue('');
    apply({ type: 'reset', state: initialState });
  }, [apply, initialState]);

  // `apply` is stable, so these keep their identity for the life of the list; `useListTable`
  // and memoized toolbars can depend on them without re-running every render.
  const actions = useMemo(
    () => ({
      setPage: (page: number) => apply({ type: 'page', page }),
      setSize: (size: number) => apply({ type: 'size', size }),
      setPagination: ({ page, size }: ListPage, options?: { replace?: boolean }) =>
        apply({ type: 'pagination', page, size, replace: options?.replace }),
      setSort: (sort: SortTerm<TSortField> | undefined) => apply({ type: 'sort', sort }),
      toggleSort: (field: TSortField) => apply({ type: 'toggleSort', field }),
      setFilter: (field: TFilterField, values: string[]) =>
        apply({ type: 'filter', field, values }),
      setRange: (field: TRangeField, { from, to }: RangeValue) =>
        apply({ type: 'range', field, from, to }),
    }),
    [apply],
  );

  const params = useMemo(() => toListQueryParams(state, config.rangeOptions), [state, config]);

  return useMemo(
    () => ({
      params,
      searchInput,
      sort: state.sort,
      page: state.page,
      size: state.size,
      setSearchInput,
      ...actions,
      sortDirection: (field: TSortField) => sortDirection(state, field),
      getFilter: (field: TFilterField) => filterValues(state, field),
      getRange: (field: TRangeField) => rangeValue(state, field),
      reset,
    }),
    [params, searchInput, state, setSearchInput, actions, reset],
  );
}
