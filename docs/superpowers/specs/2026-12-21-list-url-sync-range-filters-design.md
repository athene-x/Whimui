# List state in the URL, and range filters

Date: 2026-12-21. Status: approved.

## Why

Lists built on `useListQuery` keep page, sort, search and filters in memory only, so a refresh,
the browser's Back button or a shared link always lands on the defaults. Lists also cannot
filter by a range (a date window, a number band) although `ListQueryRequest`'s `filter`
expression supports `ge`/`le`. Both should be fixed in the kit before more apps copy the
starter's list pattern.

## Goals

- A list can opt into keeping its state in the page URL: refresh, Back/Forward and shared links
  restore page, size, sort, search, filters and ranges.
- Back steps through page and sort changes (and page size); typing in search, changing a filter
  or a range and `reset` replace the current entry instead of adding one.
- Lists can filter a field by a range with either end open.
- The starter's Tasks example shows both.

## Non-goals

- Server-side prefetch of the list (the pure parser makes it possible; wiring it is later work).
- More than one URL-synced list on the same page (no key prefix).
- Editing the due date in the starter's task form.
- Operators other than equality and ranges in the list hook (`cn`, `sw`, `ew` stay for direct
  use of `toFilterExpression`).

## Anti-goals

- A hand-edited or stale link must never produce an API error: unknown or invalid URL values are
  ignored, not forwarded.
- A list that does not opt in behaves exactly as today (patch release, no breaking change).
- `@athene-x/whimui` must not import Next.js.

## Approaches

1. **Pure converters in core + an adapter option on `useListQuery`; the starter wires Next**
   (chosen). Core stays framework-free and fully testable; the hook derives its state from the
   URL when an adapter is given. Apps copy a ~20-line hook from the starter.
2. Core calls `window.history` and reads `location.search` itself. No glue, but core would own
   routing behaviour, could not read search params during SSR, and is hard to test.
3. Depend on a URL-state library (e.g. nuqs). Adds a dependency and its own conventions for
   something that is two pure functions and one adapter.

## Design

### URL format

Readable keys; values equal to the list's defaults are left out, so an untouched list has a
clean URL.

```text
/tasks?q=report&sort=-dueDate&page=2&size=50&status=Todo&status=Done&dueDate=2026-01-01..2026-03-31
```

- `q` search term, `sort` one field (`-` prefix = descending), `page`, `size`.
- A filter field repeats its key once per value. A range is `from..to`; either side may be empty
  (`2026-01-01..`, `..2026-03-31`).
- When a default is cleared (a default filter emptied, a default sort toggled off), the key is
  written with an empty value (`status=`, `sort=`) so the cleared state survives a reload.
- `q`, `sort`, `page`, `size` are reserved; declaring a filter or range field with one of these
  names throws when the list is created.

### Parsing rules

- Each list declares its allowed fields: `sortFields`, `filterFields`, `rangeFields`. Values for
  undeclared fields are ignored.
- `page` must be a positive integer, `size` a positive integer (capped at `MAX_LIST_SIZE`);
  otherwise the default is used. A page past the end is still corrected by `useListTable`.
- Malformed ranges (no `..`) are ignored. Values are otherwise passed through as strings; the
  API validates them.

### Core API (`@athene-x/whimui/list-query`)

- State gains `ranges: SelectedRange[]` (`{ field, from, to }`, `''` = open end) and the action
  `{ type: 'range', field, from, to }`, which returns to the first page like other filters.
- `ListQueryDefaults` gains `ranges`.
- `toListQueryParams` sends a range as `field ge 'from'` and/or `field le 'to'`. A range field
  declared with `{ endExclusive: true }` (timestamp fields) sends `field lt '<to + 1 day>'`
  instead when `to` is an ISO date (`YYYY-MM-DD`); plain UTC calendar arithmetic, no date-fns.
- New pure functions: `listStateToSearchParams(state, config)` and
  `listStateFromSearchParams(searchParams, config)`, where `config` holds the defaults and the
  allowed fields. They are usable on the server too.
- `useListQuery` options gain `sortFields`, `filterFields`, `rangeFields` (array, or for ranges a
  record of field → `{ endExclusive?: boolean }`) and `url?: ListUrlAdapter`:

  ```ts
  type ListUrlAdapter = {
    searchParams: { toString(): string }; // URLSearchParams or Next's ReadonlyURLSearchParams
    navigate: (search: string, mode: 'push' | 'replace') => void;
  };
  ```

  With `url`, state is derived from `searchParams` on every render (memoized on its string) and
  each action computes the next state and calls `navigate`: `push` for `page`, `size`,
  `pagination`, `sort`, `toggleSort`; `replace` for `search`, `filter`, `range`, `reset`.
  Without `url`, the hook keeps its reducer as today.
- The search box stays debounced; its text starts from `q` and follows external URL changes
  (Back/Forward) when no keystroke is pending.
- New hook members: `setRange(field, { from, to })`, `getRange(field)`. A third generic,
  `TRangeField` (default `never`), keeps existing types working.
- Returned values keep stable identities (`useMemo`/`useCallback`), as core is not compiled by
  React Compiler.

### Starter

- `src/hooks/use-list-url.ts`: `useSearchParams()` + `usePathname()`, `navigate` calls
  `window.history.pushState`/`replaceState` (Next keeps `useSearchParams` in sync with native
  history). The page that uses it renders inside `Suspense` as Next requires.
- Tasks gain `dueDate: string | null` (ISO date); seeded tasks have due dates, new tasks `null`.
  The list shows a due date column (sortable), a status filter (`ListFilterSelect`) and a
  due-date range filter, and uses `useListUrl()`.
- A list range filter component, `components/list/list-date-range-filter.tsx`, built on the same
  Athene-X primitive as `DateRangeField`, bound to `getRange`/`setRange`.
- The fake API accepts `sort` on `title` and `dueDate`, and a `filter` made of
  `completed eq '…'` alternatives and `dueDate ge/le '…'` terms joined by `and`; anything else is
  still a 400.

### Docs and release

- Tests for the converters, the range action and terms, and URL-mode push/replace in
  `packages/core/tests/list-query.test.mjs`.
- README list section and the `whimui` skill chapter 05 describe URL sync and ranges.
- One patch changeset.

## Left to the builder

- Exact component markup and messages for the range filter and the status filter labels.
- Internal structure of the hook (for example a ref holding the latest state so two actions in
  one tick do not read a stale URL).
