---
'@athene-x/whimui': patch
---

`./list-query` keeps list state in the URL and filters by ranges.

- `useListQuery` takes `url: { searchParams, navigate }` with `sortFields`, `filterFields` and `rangeFields`: page, size, sort, search, filters and ranges live in the page URL (`?q=…&sort=-dueDate&page=2&status=Todo&dueDate=2026-01-01..`). Page, size and sort changes push a history entry; search, filters, ranges, `reset` and `useListTable`'s page correction replace it. Query keys that are not the list's are kept. Unknown or invalid URL values are ignored; `q`, `sort`, `page`, `size` are reserved. Without `url` nothing changes.
- Ranges: `setRange(field, { from, to })`, `getRange(field)`, `ranges` in the defaults; sent as `ge`/`le`, or `lt` the next day for fields declared `{ endExclusive: true }`.
- New pure helpers: `listStateToSearchParams`, `listStateFromSearchParams` (usable on the server), `nextListUrl`, `listUrlMode`, `assertListUrlFields`, and `trackListUrl`/`applyListUrlAction`/`mergeListSearch` (the hook's URL bookkeeping).
- `setPagination` accepts `{ replace: true }`; `ListQueryState` gains `ranges` (a `reset` state without it is filled with `[]`).
