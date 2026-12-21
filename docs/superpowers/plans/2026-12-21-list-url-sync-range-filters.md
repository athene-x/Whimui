# List URL Sync and Range Filters Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let `useListQuery` keep its state in the page URL (Back steps through page, size and sort changes) and filter a field by a range, and show both in the starter's Tasks list.

**Architecture:** Range state and terms extend the pure reducer in `list-query-state.ts`. A new pure module `list-query-url.ts` converts state to and from URL search params and decides push vs replace per action. `useListQuery` takes an optional framework-free `ListUrlAdapter`; the starter supplies one built on Next's `useSearchParams` and native `history`.

**Tech Stack:** TypeScript source package, React 19, TanStack Query/Table, Next.js 16 (starter), `node --test` on `.mjs` files with a resolve hook for `.ts`.

**Spec:** `docs/superpowers/specs/2026-12-21-list-url-sync-range-filters-design.md`

## Global Constraints

- `@athene-x/whimui` must not import Next.js.
- Lists without `url` behave exactly as today; existing tests in `packages/core/tests/list-query.test.mjs` keep passing unchanged.
- Reserved URL keys: `q`, `sort`, `page`, `size`. Declaring a filter or range field with one of these names throws.
- Push for `page`, `size`, `pagination`, `sort`, `toggleSort`; replace for `search`, `filter`, `range`, `reset`.
- Range URL value `from..to`, either side may be empty; filter fields repeat their key per value.
- A cleared default is written as an empty value (`status=`, `sort=`).
- Unknown fields and invalid `page`/`size` in the URL are ignored; `size` is capped at `MAX_LIST_SIZE` (100).
- `endExclusive` range fields send `lt '<to + 1 day>'` when `to` matches `YYYY-MM-DD`; UTC arithmetic, no date-fns.
- Core hooks memoize by hand (`useMemo`/`useCallback`): React Compiler does not process the package.
- Every core change ships with tests in `packages/core/tests/*.test.mjs` and one patch changeset.
- Verification for the whole repo: `pnpm check`, `node --test "packages/core/tests/*.test.mjs"`, `pnpm --filter starter build`, `pnpm --filter demo build`.

## Review Focus

- **Back after typing a search:** the search box must show the URL's `q` after Back/Forward when no keystroke is pending, and must not be overwritten while one is (Task 3 test via the pure `syncSearchInput` helper).
- **Two actions in one tick** (TanStack Table calls `setSort` then `setPagination`): the second must build on the first, not on the stale URL (Task 3: hook keeps a latest-state ref; covered by `nextListUrl` chaining test).
- **Duplicate or empty URL values** (`status=Todo&status=Todo&status=`): deduplicated, empty values dropped unless all are empty (cleared default) (Task 2 test).
- **Malformed ranges** (`dueDate=2026-01-01`, `dueDate=1..2..3`, `dueDate=..`): ignored, falling back to the default range (Task 2 test).
- **`endExclusive` at month/year/leap boundaries** (`2026-12-31` → `2027-01-01`, `2028-02-28` → `2028-02-29`) and non-ISO `to` (falls back to `le`) (Task 1 test).

---

### Task 1: Range state and filter terms in core

**Files:**
- Modify: `packages/core/src/list-query/list-query-state.ts`
- Test: `packages/core/tests/list-query.test.mjs`

**Interfaces:**
- Produces:
  - `type SelectedRange<TRangeField extends string = string> = { field: TRangeField; from: string; to: string }` (`''` = open end)
  - `type RangeFieldOptions = { endExclusive?: boolean }`
  - `ListQueryState<TSort, TFilter, TRange = never>` gains `ranges: SelectedRange<TRange>[]`
  - `ListQueryDefaults` gains `ranges?: SelectedRange<TRange>[]`
  - `ListQueryAction` gains `{ type: 'range'; field: TRange; from: string; to: string }` (returns to `FIRST_PAGE`; both ends empty removes the range)
  - `toListQueryParams(state, rangeOptions?: Partial<Record<TRange, RangeFieldOptions>>)`
  - `rangeValue(state, field): { from: string; to: string }` (`{ from: '', to: '' }` when unset)

- [ ] **Step 1: Write the failing tests** (append to `list-query.test.mjs`)

```js
test('range replaces the field, trims nothing, drops when both ends are empty, and returns to page 1', () => {
  let state = reduce(createListQueryState(), { type: 'page', page: 3 });
  state = reduce(state, { type: 'range', field: 'dueDate', from: '2026-01-01', to: '' });
  assert.deepEqual(state.ranges, [{ field: 'dueDate', from: '2026-01-01', to: '' }]);
  assert.equal(state.page, 1);
  state = reduce(state, { type: 'range', field: 'dueDate', from: '', to: '' });
  assert.deepEqual(state.ranges, []);
  assert.deepEqual(rangeValue(state, 'dueDate'), { from: '', to: '' });
});

test('toListQueryParams sends ranges as ge/le, and lt the next day for endExclusive ISO dates', () => {
  const state = { ...createListQueryState(), ranges: [
    { field: 'dueDate', from: '2026-01-01', to: '2026-03-31' },
    { field: 'createdAt', from: '', to: '2026-12-31' },
    { field: 'leap', from: '', to: '2028-02-28' },
    { field: 'amount', from: '', to: '99.5' },
  ] };
  const exclusive = { createdAt: { endExclusive: true }, leap: { endExclusive: true }, amount: { endExclusive: true } };
  assert.deepEqual(toListQueryParams(state, exclusive).filters, [
    { field: 'dueDate', operator: 'ge', value: '2026-01-01' },
    { field: 'dueDate', operator: 'le', value: '2026-03-31' },
    { field: 'createdAt', operator: 'lt', value: '2027-01-01' },
    { field: 'leap', operator: 'lt', value: '2028-02-29' },
    { field: 'amount', operator: 'le', value: '99.5' },
  ]);
});
```

- [ ] **Step 2: Run to verify failure**

Run: `node --test packages/core/tests/list-query.test.mjs`
Expected: the two new tests FAIL (`rangeValue` undefined / `ranges` missing).

- [ ] **Step 3: Implement** the types, the `range` reducer case (`replaceRange` mirrors `replaceFilter`), `createListQueryState` reading `defaults.ranges ?? []`, `rangeValue`, and range terms appended after filter terms in `toListQueryParams`. Next-day helper: parse `YYYY-MM-DD` with a regex, `new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10)`.

- [ ] **Step 4: Run to verify pass**

Run: `node --test packages/core/tests/list-query.test.mjs`
Expected: all tests PASS, including the pre-existing ones.

- [ ] **Step 5: Commit**

```bash
git add packages/core/src/list-query/list-query-state.ts packages/core/tests/list-query.test.mjs
git commit -m "feat(core): range filters in list query state"
```

### Task 2: URL converters

**Files:**
- Create: `packages/core/src/list-query/list-query-url.ts`
- Modify: `packages/core/src/list-query/index.ts` (export it)
- Test: `packages/core/tests/list-query.test.mjs`

**Interfaces:**
- Consumes: Task 1 types, `createListQueryState`, `listQueryReducer`.
- Produces:
  - `type ListUrlConfig<TSort, TFilter, TRange> = ListQueryDefaults<TSort, TFilter, TRange> & { sortFields?: readonly TSort[]; filterFields?: readonly TFilter[]; rangeFields?: readonly TRange[] }`
  - `assertListUrlFields(config): void` — throws `Error` naming the field when a filter or range field is `q`, `sort`, `page` or `size`.
  - `listStateToSearchParams(state, config): URLSearchParams`
  - `listStateFromSearchParams(searchParams: { get(k: string): string | null; getAll(k: string): string[] }, config): ListQueryState`
  - `listUrlMode(action: ListQueryAction): 'push' | 'replace'`

- [ ] **Step 1: Write the failing tests**

```js
const config = {
  size: 10, sort: { field: 'title' }, filters: [{ field: 'status', values: ['Todo'] }],
  sortFields: ['title', 'dueDate'], filterFields: ['status'], rangeFields: ['dueDate'],
};

test('an untouched list has an empty query string; changes are written readably', () => {
  const initial = createListQueryState(config);
  assert.equal(listStateToSearchParams(initial, config).toString(), '');
  const changed = reduce(initial,
    { type: 'search', searchTerm: 'report' }, { type: 'sort', sort: { field: 'dueDate', descending: true } },
    { type: 'filter', field: 'status', values: ['Todo', 'Done'] },
    { type: 'range', field: 'dueDate', from: '2026-01-01', to: '' }, { type: 'page', page: 2 });
  assert.equal(listStateToSearchParams(changed, config).toString(),
    'q=report&sort=-dueDate&page=2&status=Todo&status=Done&dueDate=2026-01-01..');
});

test('cleared defaults survive a round trip as empty values', () => {
  const cleared = reduce(createListQueryState(config),
    { type: 'filter', field: 'status', values: [] }, { type: 'sort', sort: undefined });
  const params = listStateToSearchParams(cleared, config);
  assert.equal(params.toString(), 'sort=&status=');
  assert.deepEqual(listStateFromSearchParams(params, config), cleared);
});

test('parsing ignores unknown fields, bad numbers, malformed ranges and duplicate values', () => {
  const state = listStateFromSearchParams(new URLSearchParams(
    'sort=secret&page=-1&size=500&status=Todo&status=Todo&status=&owner=me&dueDate=1..2..3'), config);
  assert.deepEqual(state.sort, { field: 'title' });
  assert.equal(state.page, 1);
  assert.equal(state.size, 100);
  assert.deepEqual(state.filters, [{ field: 'status', values: ['Todo'] }]);
  assert.deepEqual(state.ranges, []);
  for (const bad of ['2026-01-01', '..']) {
    assert.deepEqual(listStateFromSearchParams(new URLSearchParams({ dueDate: bad }), config).ranges, []);
  }
});

test('reserved names cannot be filter or range fields', () => {
  assert.throws(() => assertListUrlFields({ filterFields: ['page'] }), /page/);
  assert.throws(() => assertListUrlFields({ rangeFields: ['q'] }), /q/);
});

test('page, size and sort changes push; search, filter, range and reset replace', () => {
  for (const type of ['page', 'size', 'pagination', 'sort', 'toggleSort']) assert.equal(listUrlMode({ type }), 'push');
  for (const type of ['search', 'filter', 'range', 'reset']) assert.equal(listUrlMode({ type }), 'replace');
});
```

- [ ] **Step 2: Run to verify failure**

Run: `node --test packages/core/tests/list-query.test.mjs`
Expected: new tests FAIL (module not found).

- [ ] **Step 3: Implement** `list-query-url.ts`. Write keys in the order `q`, `sort`, `page`, `size`, then filter fields in `filterFields` order, then range fields in `rangeFields` order. A value is written only when it differs from the default state (`createListQueryState(config)`); filter equality compares value sets. When parsing, a key that is absent means "default"; present with only empty values means "cleared". Without `sortFields`/`filterFields`/`rangeFields`, nothing of that kind is read from the URL.

- [ ] **Step 4: Run to verify pass**

Run: `node --test packages/core/tests/list-query.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/core/src/list-query/list-query-url.ts packages/core/src/list-query/index.ts packages/core/tests/list-query.test.mjs
git commit -m "feat(core): convert list state to and from URL search params"
```

### Task 3: `useListQuery` URL mode and ranges, docs and changeset

**Files:**
- Modify: `packages/core/src/list-query/use-list-query.ts`, `packages/core/src/list-query/list-query-url.ts`
- Modify: `README.md` (paragraph after **Paged query results.**)
- Create: `.changeset/list-url-and-ranges.md` (patch)
- Test: `packages/core/tests/list-query.test.mjs`

**Interfaces:**
- Consumes: Tasks 1–2.
- Produces:
  - `type ListUrlAdapter = { searchParams: { toString(): string }; navigate: (search: string, mode: 'push' | 'replace') => void }` (exported from `list-query-url.ts`; `search` has no leading `?`, `''` for a clean URL)
  - `nextListUrl(state, action, config): { state: ListQueryState; search: string; mode: 'push' | 'replace' }`
  - `syncSearchInput(current: string, urlTerm: string, pending: boolean): string` (returns `current` while pending, else `urlTerm`)
  - `ListQueryOptions` gains `sortFields`, `filterFields`, `rangeFields?: readonly TRange[] | Partial<Record<TRange, RangeFieldOptions>>`, `url?: ListUrlAdapter`
  - `ListQuery<TSort, TFilter, TRange = never>` gains `setRange(field: TRange, range: { from: string; to: string }): void` and `getRange(field: TRange): { from: string; to: string }`

- [ ] **Step 1: Write the failing tests**

```js
test('nextListUrl chains from the state it returns, not from the URL', () => {
  const first = nextListUrl(createListQueryState(config), { type: 'sort', sort: { field: 'dueDate' } }, config);
  const second = nextListUrl(first.state, { type: 'page', page: 2 }, config);
  assert.equal(first.mode, 'push');
  assert.equal(second.search, 'sort=dueDate&page=2');
});

test('the search box follows the URL unless a keystroke is pending', () => {
  assert.equal(syncSearchInput('repo', 'report', true), 'repo');
  assert.equal(syncSearchInput('report', '', false), '');
});
```

- [ ] **Step 2: Run to verify failure**

Run: `node --test packages/core/tests/list-query.test.mjs`
Expected: new tests FAIL.

- [ ] **Step 3: Implement** `nextListUrl` and `syncSearchInput` in `list-query-url.ts`, then the hook. Normalize `rangeFields` (array or record) into field list + `RangeFieldOptions` once. Call `assertListUrlFields` once on mount when `url` is given. URL mode: derive state with `useMemo` on `url.searchParams.toString()`; keep a ref to the latest state, reset to the derived state whenever the URL string changes; each action runs `nextListUrl` on the ref, stores the result in the ref, and calls `url.navigate(search, mode)`. Without `url`, keep the reducer. Search input: when the URL's `q` changes, apply `syncSearchInput` with `pending` = a debounce timer is set. Memoize `params` (on state + range options), `sortDirection`, `getFilter`, `getRange` and the returned object. `params` uses `toListQueryParams(state, rangeOptions)`.

- [ ] **Step 4: Run to verify pass, then the whole check**

Run: `node --test "packages/core/tests/*.test.mjs" && pnpm check`
Expected: all PASS; `tsc` clean in core and starter.

- [ ] **Step 5: Write docs and changeset.** README: one paragraph, **List state in the URL.**, naming `url`, the allowed-field options, push/replace rule, reserved keys, range URL form and `endExclusive`. Changeset (patch) summarizing: ranges (`setRange`/`getRange`, `endExclusive`), URL mode, `listStateToSearchParams`/`listStateFromSearchParams`, no change without `url`.

- [ ] **Step 6: Commit**

```bash
git add packages/core README.md .changeset/list-url-and-ranges.md
git commit -m "feat(core): keep list state in the URL and filter by ranges"
```

### Task 4: Starter Tasks list with URL sync, status and due-date filters

**Files:**
- Create: `apps/starter/src/hooks/use-list-url.ts`, `apps/starter/src/components/list/list-date-range-filter.tsx`
- Modify: `apps/starter/src/features/tasks/schemas.ts`, `apps/starter/src/features/tasks/server.ts`, `apps/starter/src/features/tasks/components/tasks-screen.tsx`, `apps/starter/src/app/page.tsx`, `apps/starter/src/messages/en.ts`, `apps/starter/src/messages/th.ts`, `apps/starter/README.md`
- Modify (outside repo): `~/.claude/skills/whimui/references/05-core-list-query.md` (section 2, Thai)

**Interfaces:**
- Consumes: `ListUrlAdapter`, `useListQuery` options and `setRange`/`getRange` from Task 3; `ListFilterSelect` (existing, binds `getFilter`/`setFilter`).
- Produces: `useListUrl(): ListUrlAdapter`; `ListDateRangeFilter<TField>({ list, field, label })` bound to `getRange`/`setRange`.

- [ ] **Step 1: Fake API.** `Task` gains `dueDate: string | null` (not part of `TaskInput`; PUT keeps the stored value, POST sets `null`); seed due dates `2026-12-24`, `2027-01-15`, `2027-03-01`, mark the second seeded task completed. `listTasksResponse` accepts `sort` ∈ `title`, `-title`, `dueDate`, `-dueDate` (nulls last) and a `filter` that splits on ` and ` into clauses, each either `(completed eq 'true' or completed eq 'false')`-style alternatives or `dueDate ge|le '<YYYY-MM-DD>'`; any other clause returns 400 `Tasks.InvalidFilter`.

- [ ] **Step 2: `useListUrl`.** `useSearchParams()` + `usePathname()`; `navigate(search, mode)` calls `window.history[mode === 'push' ? 'pushState' : 'replaceState'](null, '', search ? `${pathname}?${search}` : pathname)`.

- [ ] **Step 3: `ListDateRangeFilter`.** Same `DatePicker` primitive and `fromIsoDateRange`/`toIsoDateRange` as `components/form/date-range-field.tsx`, without the form context; clearing sets both ends to `''`.

- [ ] **Step 4: Tasks screen.** `useListQuery<'title' | 'dueDate', 'completed', 'dueDate'>({ size: 10, sort: { field: 'title' }, sortFields: ['title', 'dueDate'], filterFields: ['completed'], rangeFields: ['dueDate'], url: useListUrl() })`; add a sortable due-date column, a status `ListFilterSelect` (`true`/`false` options) and `ListDateRangeFilter` above the table. Wrap `<TasksScreen />` in `Suspense` in `app/page.tsx`. Add `en`/`th` messages (`dueDate`, `status filter`, `all`).

- [ ] **Step 5: Verify**

Run: `pnpm check && pnpm --filter starter build && pnpm --filter demo build`
Expected: all exit 0.

- [ ] **Step 6: Verify in the browser** (`pnpm dev:starter`, http://localhost:3001): set a status, a range, sort by due date, go to page 2 with size 1 (or fewer seeds per page); the URL shows each; reload keeps the view; Back undoes page then sort but not filter changes; a hand-edited `?sort=secret&page=x` renders the defaults without an error alert.

- [ ] **Step 7: Docs.** Starter README: one line on `use-list-url.ts` and the range filter in the list folder. Skill chapter 05 section 2: options `url`, allowed fields, `setRange`/`getRange`, `endExclusive`, push/replace rule, reserved keys, Suspense requirement, available from 0.4.1.

- [ ] **Step 8: Commit** (repo files only; commit the skill change in its own repo)

```bash
git add apps/starter
git commit -m "feat(starter): tasks list keeps its state in the URL with status and due-date filters"
```
