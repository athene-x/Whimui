# Filter trees (AND/OR groups) in list queries

Date: 2026-12-21. Status: approved. Stacked on `list-url-sync-range-filters`.

## Why

`toFilterExpression` only joins different fields with `and` and the `eq` values of one field
with `or`. A list cannot ask for `status eq 'Active' or (name sw 'A' and name ew 'B')`, although
Whimclean accepts it (`AllowOrAcross`, `ApplyFilter`). Writing such strings by hand in each app
would spread backend syntax and quote escaping through app code. Step 1 of the long-term plan:
conditions become data in core, serialized by one tested function; later steps (named presets in
the URL, a user query builder) build on it.

## Goals

- Apps express nested AND/OR conditions as data and send them safely.
- A list can declare a fixed condition in `useListQuery({ filter })`, combined with the user's
  filters by `and`.
- Core stays backend-agnostic: the OData serializer is the default, replaceable per call.

## Non-goals

- `not`; storing trees in the URL; named presets; a query builder UI; a starter demo (its fake
  API understands a small subset only).

## Anti-goals

- No breaking change: flat `filters` keep working and produce exactly today's strings.
- No Whimclean-specific limits in core (term counts and the like stay the API's job).

## Approaches

1. **Filter tree as data + OData serializer, optional per call** (chosen).
2. A raw `filter` string in `ListQueryParams`: smallest, but leaves escaping and syntax to each
   app, cannot combine with the list's own filters, ties apps to OData.
3. A fluent builder API (`f.or(f.eq(...), ...)`): nicer to type but a second way to say the same
   data; can be added later on top of the tree.

## Design (`@athene-x/whimui/list-query`)

- Types: `FilterGroup<F> = { and: FilterNode<F>[] } | { or: FilterNode<F>[] }`,
  `FilterNode<F> = FilterTerm<F> | FilterGroup<F>`.
- `filterTermsToNode(filters: FilterTerm[]): FilterNode` builds today's shape: an `and` of, per
  field, an `or` of its distinct `eq` values, and each non-`eq` term on its own, in first-seen
  order.
- `toODataFilter(node): string` (`''` when nothing remains):
  - drops terms with an empty value and groups left empty; unwraps single-child groups;
    flattens a group nested in a group of the same kind;
  - wraps a child group in parentheses only when its kind differs from its parent's; the top
    level is never wrapped;
  - `cn`/`sw`/`ew` as `contains`/`startswith`/`endswith(field,'v')`, others as `field op 'v'`;
    `'` in values doubled;
  - throws for a field name that is not a dotted identifier (`/^[A-Za-z_]\w*(\.[A-Za-z_]\w*)*$/`).
- `toFilterExpression(filters)` stays and equals `toODataFilter(filterTermsToNode(filters))`.
- `ListQueryParams` gains `filter?: FilterNode<TFilterField>`. `toListSearchParams(params,
  options?: { serializeFilter?: (node: FilterNode) => string })` sends
  `{ and: [filterTermsToNode(filters), filter] }` through the serializer (OData by default) and
  sets `filter` when the result is not empty.
- `useListQuery` options gain `filter?: FilterNode<TFilterField | TRangeField | string>`; it is read
  on every render (memoized on its JSON), appears as `list.params.filter`, and is never written to
  the URL.

## Docs and release

- Tests in `packages/core/tests/list-query.test.mjs`; existing expression tests unchanged.
- README paragraph (tree, fixed filter, `serializeFilter`; on Whimclean: `AllowOrAcross` and
  `ApplyFilter`), `whimui` skill chapter 05, one patch changeset.

## Left to the builder

- Internal helper names; exact error message for an invalid field name.
