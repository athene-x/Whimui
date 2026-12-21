import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

registerHooks({
  resolve(specifier, context, nextResolve) {
    const local = specifier.startsWith('.') && !/\.[cm]?[jt]s$/.test(specifier);
    return nextResolve(local ? `${specifier}.ts` : specifier, context);
  },
});

const {
  FIRST_PAGE,
  MAX_LIST_SIZE,
  filterTermsToNode,
  nextPageParam,
  toFilterExpression,
  toListSearchParams,
  toODataFilter,
} = await import('../src/list-query/list-query.ts');
const {
  createListQueryState,
  filterValues,
  listQueryReducer,
  rangeValue,
  sortDirection,
  toListQueryParams,
  withFixedFilter,
} = await import('../src/list-query/list-query-state.ts');
const { toListPage, toPaginationState, toSortTerm, toSortingState } =
  await import('../src/list-query/list-query-table.ts');
const { pageRange } = await import('../src/list-query/page-range.ts');

const reduce = (state, ...actions) => actions.reduce(listQueryReducer, state);

test('toListSearchParams encodes the ListQueryRequest contract', () => {
  const params = toListSearchParams({
    searchTerm: '  hello ',
    sort: [{ field: 'title', descending: true }, { field: 'createdAt' }],
    filters: [
      { field: 'status', operator: 'eq', value: 'active' },
      { field: 'name', operator: 'cn', value: 'x' },
      { field: 'empty', operator: 'eq', value: '' },
    ],
    page: 2,
    size: 10,
  });
  assert.equal(params.get('searchTerm'), 'hello');
  assert.equal(params.get('sort'), '-title,createdAt');
  assert.equal(params.get('filter'), "status eq 'active' and contains(name,'x')");
  assert.equal(params.has('filters'), false);
  assert.equal(params.get('page'), '2');
  assert.equal(params.get('size'), '10');

  assert.equal(toListSearchParams({}).toString(), '');
  assert.equal(toListSearchParams({ searchTerm: '   ', sort: [], filters: [] }).toString(), '');
  assert.equal(toListSearchParams({ page: 0, size: 0 }).toString(), 'page=0&size=0');
});

test('nextPageParam stops at the last page', () => {
  const page = (current, totalPages) => ({ items: [], page: current, size: 1, totalItems: 0, totalPages });
  assert.equal(nextPageParam(page(1, 3)), 2);
  assert.equal(nextPageParam(page(3, 3)), undefined);
  assert.equal(nextPageParam(page(1, 0)), undefined);
});

test('createListQueryState applies defaults and normalizes the size', () => {
  assert.deepEqual(createListQueryState(), {
    searchTerm: '',
    sort: undefined,
    filters: [],
    ranges: [],
    page: FIRST_PAGE,
    size: 20,
  });
  const state = createListQueryState({
    sort: { field: 'name' },
    filters: [{ field: 'status', values: ['open'] }],
    size: 50,
  });
  assert.deepEqual(state.sort, { field: 'name' });
  assert.deepEqual(state.filters, [{ field: 'status', values: ['open'] }]);
  assert.equal(state.size, 50);

  for (const bad of [0, -1, 2.5, Number.NaN, Number.POSITIVE_INFINITY])
    assert.equal(createListQueryState({ size: bad }).size, 20, `size ${bad}`);
  assert.equal(createListQueryState({ size: MAX_LIST_SIZE + 1 }).size, MAX_LIST_SIZE);
});

test('search, sort, filter and size changes return to the first page; page changes do not', () => {
  const onPage3 = { ...createListQueryState(), page: 3 };

  assert.deepEqual(reduce(onPage3, { type: 'search', searchTerm: '  foo ' }), {
    ...onPage3,
    searchTerm: 'foo',
    page: 1,
  });
  assert.equal(reduce(onPage3, { type: 'sort', sort: { field: 'a' } }).page, 1);
  assert.equal(reduce(onPage3, { type: 'toggleSort', field: 'a' }).page, 1);
  assert.equal(reduce(onPage3, { type: 'filter', field: 'a', values: ['1'] }).page, 1);
  assert.equal(reduce(onPage3, { type: 'size', size: 10 }).page, 1);

  assert.equal(reduce(onPage3, { type: 'page', page: 7 }).page, 7);
  assert.equal(reduce(onPage3, { type: 'page', page: 0 }).page, 1);
  assert.equal(reduce(onPage3, { type: 'page', page: -4 }).page, 1);
});

test('toggleSort cycles ascending, descending, off; sort replaces outright', () => {
  const start = createListQueryState();
  const asc = reduce(start, { type: 'toggleSort', field: 'name' });
  assert.deepEqual(asc.sort, { field: 'name', descending: false });
  assert.equal(sortDirection(asc, 'name'), 'asc');
  assert.equal(sortDirection(asc, 'other'), undefined);

  const desc = reduce(asc, { type: 'toggleSort', field: 'name' });
  assert.deepEqual(desc.sort, { field: 'name', descending: true });
  assert.equal(sortDirection(desc, 'name'), 'desc');

  const off = reduce(desc, { type: 'toggleSort', field: 'name' });
  assert.equal(off.sort, undefined);

  const switched = reduce(desc, { type: 'toggleSort', field: 'other' });
  assert.deepEqual(switched.sort, { field: 'other', descending: false });

  assert.equal(reduce(desc, { type: 'sort', sort: undefined }).sort, undefined);
});

test('filter replaces the values for a field and drops it when empty', () => {
  const start = createListQueryState({ filters: [{ field: 'a', values: ['1'] }] });
  const both = reduce(start, { type: 'filter', field: 'b', values: ['x', 'y'] });
  assert.deepEqual(filterValues(both, 'a'), ['1']);
  assert.deepEqual(filterValues(both, 'b'), ['x', 'y']);
  assert.deepEqual(filterValues(both, 'c'), []);

  const replaced = reduce(both, { type: 'filter', field: 'a', values: ['2'] });
  assert.deepEqual(replaced.filters, [
    { field: 'b', values: ['x', 'y'] },
    { field: 'a', values: ['2'] },
  ]);
  assert.deepEqual(reduce(both, { type: 'filter', field: 'a', values: [] }).filters, [
    { field: 'b', values: ['x', 'y'] },
  ]);
});

test('pagination keeps the page when only the page changes and restarts when the size changes', () => {
  const start = { ...createListQueryState({ size: 10 }), page: 4 };
  assert.deepEqual(reduce(start, { type: 'pagination', page: 2, size: 10 }), { ...start, page: 2 });
  assert.deepEqual(reduce(start, { type: 'pagination', page: 2, size: 50 }), {
    ...start,
    page: 1,
    size: 50,
  });
  assert.equal(reduce(start, { type: 'pagination', page: 2, size: 0 }).size, 20);
  assert.equal(reduce(start, { type: 'size', size: 1000 }).size, MAX_LIST_SIZE);
});

test('reset fills in ranges for a state built without them', () => {
  const { ranges: _omitted, ...legacy } = createListQueryState();
  assert.deepEqual(reduce(createListQueryState(), { type: 'reset', state: legacy }).ranges, []);
});

test('reset restores the given state with a normalized size', () => {
  const initial = createListQueryState({ size: 5 });
  const dirty = reduce(initial, { type: 'search', searchTerm: 'x' }, { type: 'page', page: 3 });
  assert.deepEqual(reduce(dirty, { type: 'reset', state: initial }), initial);
  assert.equal(reduce(dirty, { type: 'reset', state: { ...initial, size: -1 } }).size, 20);
});

test('toListQueryParams sends one sort term, "eq" filters, and omits an empty search', () => {
  const state = reduce(
    createListQueryState({ sort: { field: 'name', descending: true }, size: 10 }),
    { type: 'filter', field: 'status', values: ['a'] },
    { type: 'page', page: 2 },
  );
  assert.deepEqual(toListQueryParams(state), {
    searchTerm: undefined,
    sort: [{ field: 'name', descending: true }],
    filters: [{ field: 'status', operator: 'eq', value: 'a' }],
    page: 2,
    size: 10,
  });
  assert.deepEqual(toListQueryParams(createListQueryState()).sort, []);
  assert.equal(toListQueryParams(reduce(state, { type: 'search', searchTerm: 'q' })).searchTerm, 'q');
});

test('TanStack Table state converts both ways', () => {
  assert.deepEqual(toSortingState(undefined), []);
  assert.deepEqual(toSortingState({ field: 'name' }), [{ id: 'name', desc: false }]);
  assert.deepEqual(toSortingState({ field: 'name', descending: true }), [{ id: 'name', desc: true }]);
  assert.equal(toSortTerm([]), undefined);
  assert.deepEqual(toSortTerm([{ id: 'name', desc: true }, { id: 'other', desc: false }]), {
    field: 'name',
    descending: true,
  });
  assert.deepEqual(toPaginationState({ page: 3, size: 20 }), { pageIndex: 2, pageSize: 20 });
  assert.deepEqual(toListPage({ pageIndex: 2, pageSize: 20 }), { page: 3, size: 20 });
});

test('pageRange keeps the ends, the siblings, and collapses gaps larger than one page', () => {
  assert.deepEqual(pageRange(1, 1), [1]);
  assert.deepEqual(pageRange(1, 5), [1, 2, 'ellipsis', 5]);
  assert.deepEqual(pageRange(3, 5), [1, 2, 3, 4, 5]);
  assert.deepEqual(pageRange(1, 7), [1, 2, 'ellipsis', 7]);
  assert.deepEqual(pageRange(4, 7), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(pageRange(5, 10), [1, 'ellipsis', 4, 5, 6, 'ellipsis', 10]);
  assert.deepEqual(pageRange(10, 10), [1, 'ellipsis', 9, 10]);
  assert.deepEqual(pageRange(5, 10, 0), [1, 'ellipsis', 5, 'ellipsis', 10]);
  assert.deepEqual(pageRange(5, 10, 2), [1, 2, 3, 4, 5, 6, 7, 'ellipsis', 10]);
});

test('pageRange tolerates out-of-range and non-finite input', () => {
  assert.deepEqual(pageRange(1, 0), []);
  assert.deepEqual(pageRange(1, Number.NaN), []);
  assert.deepEqual(pageRange(99, 3), [1, 2, 3]);
  assert.deepEqual(pageRange(-5, 3), [1, 2, 3]);
  assert.deepEqual(pageRange(Number.NaN, 3), [1, 2, 3]);
  assert.deepEqual(pageRange(2.7, 3.9), [1, 2, 3]);
  assert.deepEqual(pageRange(5, 10, Number.NaN), [1, 'ellipsis', 4, 5, 6, 'ellipsis', 10]);
});

test('toListQueryParams sends every value of a field as an "eq" term', () => {
  const state = reduce(createListQueryState(), {
    type: 'filter',
    field: 'role',
    values: ['r1', '', 'r2'],
  });
  assert.deepEqual(toListQueryParams(state).filters, [
    { field: 'role', operator: 'eq', value: 'r1' },
    { field: 'role', operator: 'eq', value: 'r2' },
  ]);
  assert.equal(
    toListSearchParams(toListQueryParams(state)).get('filter'),
    "(role eq 'r1' or role eq 'r2')",
  );
});

test('toFilterExpression joins fields with "and" and the values of one field with "or"', () => {
  assert.equal(toFilterExpression([]), '');
  assert.equal(toFilterExpression([{ field: 'status', operator: 'eq', value: '' }]), '');
  assert.equal(
    toFilterExpression([
      { field: 'status', operator: 'eq', value: 'Todo' },
      { field: 'assignee', operator: 'eq', value: '3f2504e0-4f89-11d3-9a0c-0305e82c3301' },
      { field: 'status', operator: 'eq', value: 'Done' },
      { field: 'status', operator: 'eq', value: 'Todo' },
    ]),
    "(status eq 'Todo' or status eq 'Done') and assignee eq '3f2504e0-4f89-11d3-9a0c-0305e82c3301'",
  );
  assert.equal(
    toFilterExpression([
      { field: 'status', operator: 'ne', value: 'Done' },
      { field: 'dueDate', operator: 'lt', value: '2026-01-31' },
      { field: 'dueDate', operator: 'ge', value: '2026-01-01' },
    ]),
    "status ne 'Done' and dueDate lt '2026-01-31' and dueDate ge '2026-01-01'",
  );
  assert.equal(
    toFilterExpression([
      { field: 'name', operator: 'cn', value: "O'Brien" },
      { field: 'type', operator: 'sw', value: 'image/' },
      { field: 'file', operator: 'ew', value: '.pdf' },
    ]),
    "contains(name,'O''Brien') and startswith(type,'image/') and endswith(file,'.pdf')",
  );
});

test('range replaces the field, drops when both ends are empty, and returns to page 1', () => {
  let state = reduce(createListQueryState(), { type: 'page', page: 3 });
  state = reduce(state, { type: 'range', field: 'dueDate', from: '2026-01-01', to: '' });
  assert.deepEqual(state.ranges, [{ field: 'dueDate', from: '2026-01-01', to: '' }]);
  assert.equal(state.page, 1);
  assert.deepEqual(rangeValue(state, 'dueDate'), { from: '2026-01-01', to: '' });
  state = reduce(state, { type: 'range', field: 'dueDate', from: '', to: '' });
  assert.deepEqual(state.ranges, []);
  assert.deepEqual(rangeValue(state, 'dueDate'), { from: '', to: '' });
});

test('toListQueryParams sends ranges as ge/le, and lt the next day for endExclusive ISO dates', () => {
  const state = {
    ...createListQueryState(),
    ranges: [
      { field: 'dueDate', from: '2026-01-01', to: '2026-03-31' },
      { field: 'createdAt', from: '', to: '2026-12-31' },
      { field: 'leap', from: '', to: '2028-02-28' },
      { field: 'amount', from: '', to: '99.5' },
    ],
  };
  const exclusive = {
    createdAt: { endExclusive: true },
    leap: { endExclusive: true },
    amount: { endExclusive: true },
  };
  assert.deepEqual(toListQueryParams(state, exclusive).filters, [
    { field: 'dueDate', operator: 'ge', value: '2026-01-01' },
    { field: 'dueDate', operator: 'le', value: '2026-03-31' },
    { field: 'createdAt', operator: 'lt', value: '2027-01-01' },
    { field: 'leap', operator: 'lt', value: '2028-02-29' },
    { field: 'amount', operator: 'le', value: '99.5' },
  ]);
});

const {
  assertListUrlFields,
  listStateFromSearchParams,
  listStateToSearchParams,
  listUrlMode,
  applyListUrlAction,
  nextListUrl,
  syncSearchInput,
  trackListUrl,
} = await import('../src/list-query/list-query-url.ts');

const urlConfig = {
  size: 10,
  sort: { field: 'title' },
  filters: [{ field: 'status', values: ['Todo'] }],
  sortFields: ['title', 'dueDate'],
  filterFields: ['status'],
  rangeFields: ['dueDate'],
};

test('an untouched list has an empty query string; changes are written readably', () => {
  const initial = createListQueryState(urlConfig);
  assert.equal(listStateToSearchParams(initial, urlConfig).toString(), '');
  const changed = reduce(
    initial,
    { type: 'search', searchTerm: 'report' },
    { type: 'sort', sort: { field: 'dueDate', descending: true } },
    { type: 'filter', field: 'status', values: ['Todo', 'Done'] },
    { type: 'range', field: 'dueDate', from: '2026-01-01', to: '' },
    { type: 'page', page: 2 },
  );
  const params = listStateToSearchParams(changed, urlConfig);
  assert.equal(
    params.toString(),
    'q=report&sort=-dueDate&page=2&status=Todo&status=Done&dueDate=2026-01-01..',
  );
  assert.deepEqual(listStateFromSearchParams(params, urlConfig), changed);
});

test('cleared defaults survive a round trip as empty values', () => {
  const cleared = reduce(
    createListQueryState(urlConfig),
    { type: 'filter', field: 'status', values: [] },
    { type: 'sort', sort: undefined },
  );
  const params = listStateToSearchParams(cleared, urlConfig);
  assert.equal(params.toString(), 'sort=&status=');
  assert.deepEqual(listStateFromSearchParams(params, urlConfig), cleared);
});

test('parsing ignores unknown fields, bad numbers, malformed ranges and duplicate values', () => {
  const state = listStateFromSearchParams(
    new URLSearchParams(
      'sort=secret&page=-1&size=500&status=Todo&status=Todo&status=&owner=me&dueDate=1..2..3',
    ),
    urlConfig,
  );
  assert.deepEqual(state.sort, { field: 'title' });
  assert.equal(state.page, 1);
  assert.equal(state.size, 100);
  assert.deepEqual(state.filters, [{ field: 'status', values: ['Todo'] }]);
  assert.deepEqual(state.ranges, []);
  for (const bad of ['2026-01-01', '..']) {
    const parsed = listStateFromSearchParams(new URLSearchParams({ dueDate: bad }), urlConfig);
    assert.deepEqual(parsed.ranges, [], bad);
  }
  assert.equal(
    listStateFromSearchParams(new URLSearchParams('page=2.5'), urlConfig).page,
    1,
    'non-integer page',
  );
});

test('without declared fields, nothing of that kind is read from the URL', () => {
  const state = listStateFromSearchParams(
    new URLSearchParams('sort=title&status=Todo&dueDate=1..2&q=x'),
    {},
  );
  assert.equal(state.sort, undefined);
  assert.deepEqual(state.filters, []);
  assert.deepEqual(state.ranges, []);
  assert.equal(state.searchTerm, 'x');
});

test('reserved names cannot be filter or range fields', () => {
  assert.throws(() => assertListUrlFields({ filterFields: ['page'] }), /page/);
  assert.throws(() => assertListUrlFields({ rangeFields: ['q'] }), /"q"/);
  assert.doesNotThrow(() => assertListUrlFields(urlConfig));
});

test('page, size and sort changes push; search, filter, range and reset replace', () => {
  for (const type of ['page', 'size', 'pagination', 'sort', 'toggleSort'])
    assert.equal(listUrlMode({ type }), 'push', type);
  for (const type of ['search', 'filter', 'range', 'reset'])
    assert.equal(listUrlMode({ type }), 'replace', type);
});

test('nextListUrl chains from the state it returns, not from the URL', () => {
  const first = nextListUrl(
    createListQueryState(urlConfig),
    { type: 'sort', sort: { field: 'dueDate' } },
    urlConfig,
  );
  const second = nextListUrl(first.state, { type: 'page', page: 2 }, urlConfig);
  assert.equal(first.mode, 'push');
  assert.equal(second.mode, 'push');
  assert.equal(second.search, 'sort=dueDate&page=2');
  assert.equal(nextListUrl(second.state, { type: 'search', searchTerm: 'x' }, urlConfig).mode, 'replace');
});

test('nextListUrl rejects fields the URL would drop', () => {
  const state = createListQueryState(urlConfig);
  assert.throws(
    () => nextListUrl(state, { type: 'filter', field: 'owner', values: ['me'] }, urlConfig),
    /owner/,
  );
  assert.throws(
    () => nextListUrl(state, { type: 'range', field: 'createdAt', from: '1', to: '' }, urlConfig),
    /createdAt/,
  );
  assert.throws(() => nextListUrl(state, { type: 'toggleSort', field: 'secret' }, urlConfig), /secret/);
  assert.doesNotThrow(() => nextListUrl(state, { type: 'sort', sort: undefined }, urlConfig));
});

test('the search box follows the URL unless a keystroke is pending', () => {
  assert.equal(syncSearchInput('repo', 'report', true), 'repo');
  assert.equal(syncSearchInput('report', '', false), '');
  assert.equal(syncSearchInput('foo ', 'foo', false), 'foo ', 'keeps a trailing space being typed');
});

test('a pagination correction replaces the URL entry instead of adding one', () => {
  assert.equal(listUrlMode({ type: 'pagination', replace: true }), 'replace');
  const state = { ...createListQueryState(urlConfig), page: 9 };
  const corrected = nextListUrl(state, { type: 'pagination', page: 2, size: 10, replace: true }, urlConfig);
  assert.equal(corrected.mode, 'replace');
  assert.equal(corrected.state.page, 2);
});

// Models the hook: trackListUrl runs on every render with the URL's search and state,
// applyListUrlAction runs in event handlers before the URL catches up.
const parse = (search) => listStateFromSearchParams(new URLSearchParams(search), urlConfig);
const track = (tracker, search) => trackListUrl(tracker, search, parse(search));

test('an action after Back builds on the URL, not on the undone pending state', () => {
  let tracker = track(undefined, '');
  const sorted = applyListUrlAction(tracker, { type: 'toggleSort', field: 'title' }, urlConfig);
  assert.equal(sorted.navigation.search, 'sort=-title');
  tracker = track(sorted.tracker, 'sort=-title'); // the URL commits
  tracker = track(tracker, ''); // Back
  const filtered = applyListUrlAction(
    tracker,
    { type: 'filter', field: 'status', values: ['Done'] },
    urlConfig,
  );
  assert.equal(filtered.navigation.search, 'status=Done');

  const again = applyListUrlAction(tracker, { type: 'toggleSort', field: 'title' }, urlConfig);
  assert.equal(again.navigation?.search, 'sort=-title', 'the same click works again after Back');
});

test('two actions before the URL updates chain; a no-op action does not navigate', () => {
  const tracker = track(undefined, '');
  const first = applyListUrlAction(tracker, { type: 'sort', sort: { field: 'dueDate' } }, urlConfig);
  const rendered = track(first.tracker, ''); // a render before the URL catches up keeps the pending
  const second = applyListUrlAction(rendered, { type: 'page', page: 2 }, urlConfig);
  assert.equal(second.navigation.search, 'sort=dueDate&page=2');
  assert.equal(applyListUrlAction(tracker, { type: 'page', page: 1 }, urlConfig).navigation, undefined);
});

test('keys that are not the list\'s survive every action', () => {
  const tracker = track(undefined, 'tab=archive&q=old&utm_source=mail');
  const result = applyListUrlAction(
    tracker,
    { type: 'filter', field: 'status', values: ['Done'] },
    urlConfig,
  );
  assert.equal(result.navigation.search, 'q=old&status=Done&tab=archive&utm_source=mail');
  const noop = applyListUrlAction(tracker, { type: 'page', page: 1 }, urlConfig);
  assert.equal(noop.navigation, undefined, 'foreign keys do not defeat the no-op check');
});

test('toODataFilter writes nested groups with parentheses only where the kind changes', () => {
  assert.equal(
    toODataFilter({
      or: [
        { field: 'status', operator: 'eq', value: 'Active' },
        {
          and: [
            { field: 'name', operator: 'sw', value: 'A' },
            { field: 'name', operator: 'ew', value: 'B' },
          ],
        },
      ],
    }),
    "status eq 'Active' or (startswith(name,'A') and endswith(name,'B'))",
  );
  assert.equal(
    toODataFilter({
      and: [
        { and: [{ and: [{ field: 'a', operator: 'ge', value: '1' }] }] },
        { field: 'b', operator: 'le', value: '2' },
      ],
    }),
    "a ge '1' and b le '2'",
  );
});

test('toODataFilter drops blank terms and empty groups, and escapes quotes', () => {
  assert.equal(toODataFilter({ and: [] }), '');
  assert.equal(
    toODataFilter({
      and: [
        { or: [{ field: 'x', operator: 'eq', value: '' }] },
        { field: 'name', operator: 'cn', value: "O'Brien" },
      ],
    }),
    "contains(name,'O''Brien')",
  );
});

test('toODataFilter rejects field names that are not dotted identifiers', () => {
  for (const field of ['name) or (1', 'a b', '1abc', 'a..b', ''])
    assert.throws(() => toODataFilter({ field, operator: 'eq', value: 'x' }), Error, field);
  assert.equal(
    toODataFilter({ field: 'address.street', operator: 'eq', value: 'x' }),
    "address.street eq 'x'",
  );
});

test("filterTermsToNode keeps today's expressions", () => {
  const filters = [
    { field: 'status', operator: 'eq', value: 'Todo' },
    { field: 'name', operator: 'cn', value: 'x' },
    { field: 'status', operator: 'eq', value: 'Done' },
    { field: 'status', operator: 'eq', value: 'Done' },
  ];
  assert.equal(toODataFilter(filterTermsToNode(filters)), toFilterExpression(filters));
  assert.equal(
    toFilterExpression(filters),
    "(status eq 'Todo' or status eq 'Done') and contains(name,'x')",
  );
});

test('toListSearchParams joins flat filters and the tree with one "and", through a replaceable serializer', () => {
  const params = {
    filters: [
      { field: 'status', operator: 'eq', value: 'Todo' },
      { field: 'dueDate', operator: 'ge', value: '2026-01-01' },
    ],
    filter: {
      or: [
        { field: 'owner', operator: 'eq', value: 'me' },
        { field: 'shared', operator: 'eq', value: 'true' },
      ],
    },
  };
  assert.equal(
    toListSearchParams(params).get('filter'),
    "status eq 'Todo' and dueDate ge '2026-01-01' and (owner eq 'me' or shared eq 'true')",
  );
  assert.equal(toListSearchParams(params, { serializeFilter: () => 'custom' }).get('filter'), 'custom');
  assert.equal(toListSearchParams({ filter: { and: [] } }).has('filter'), false);
});

test('toODataFilter unwraps lone groups below the root so parents can flatten them', () => {
  const t = (field) => ({ field, operator: 'eq', value: '1' });
  assert.equal(
    toODataFilter({ or: [{ and: [{ or: [t('a'), t('b')] }] }, t('c')] }),
    "a eq '1' or b eq '1' or c eq '1'",
  );
  assert.equal(
    toODataFilter({
      and: [
        t('w'),
        { or: [{ field: 'x', operator: 'eq', value: '' }, { and: [t('y'), t('z')] }] },
      ],
    }),
    "w eq '1' and y eq '1' and z eq '1'",
  );
});

test('withFixedFilter adds the fixed condition to the params without touching user filters', () => {
  const params = toListQueryParams(
    listQueryReducer(createListQueryState(), { type: 'filter', field: 'status', values: ['Todo'] }),
  );
  assert.equal(withFixedFilter(params, undefined), params);
  const fixed = {
    or: [
      { field: 'owner', operator: 'eq', value: 'me' },
      { field: 'shared', operator: 'eq', value: 'true' },
    ],
  };
  const merged = withFixedFilter(params, fixed);
  assert.deepEqual(merged.filters, params.filters);
  assert.equal(merged.filter, fixed);
  assert.equal(
    toListSearchParams(merged).get('filter'),
    "status eq 'Todo' and (owner eq 'me' or shared eq 'true')",
  );
});

test('toListSearchParams writes a tree-only filter without outer parentheses', () => {
  const t = (field, value = '1') => ({ field, operator: 'eq', value });
  assert.equal(
    toListSearchParams({ filter: { or: [t('a'), t('b')] } }).get('filter'),
    "a eq '1' or b eq '1'",
  );
  const example = {
    or: [
      { field: 'status', operator: 'eq', value: 'Active' },
      { and: [t('owner', 'me'), t('shared', 'true')] },
    ],
  };
  const expected = "status eq 'Active' or (owner eq 'me' and shared eq 'true')";
  assert.equal(toListSearchParams({ filter: example }).get('filter'), expected);
  assert.equal(toListSearchParams({ filters: [t('x', '')], filter: example }).get('filter'), expected);
  const seen = [];
  toListSearchParams({ filter: example }, { serializeFilter: (node) => (seen.push(node), 'c') });
  assert.deepEqual(seen, [example]);
});

test('malformed filter groups throw a clear error', () => {
  const t = { field: 'a', operator: 'eq', value: '1' };
  assert.throws(() => toODataFilter({ and: [t], or: [t] }), /Invalid filter group/);
  assert.throws(() => toODataFilter({}), /Invalid filter group/);
  assert.throws(() => toODataFilter({ or: undefined }), /Invalid filter group/);
  assert.throws(() => toODataFilter({ and: 'x' }), /Invalid filter group/);
  assert.throws(() => toODataFilter({ and: [{ or: [t], and: [t] }] }), /Invalid filter group/);
});
