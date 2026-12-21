---
'@athene-x/whimui': patch
---

`./list-query` carries nested AND/OR conditions as data.

- `FilterNode` (a `FilterTerm`, `{ and: [...] }` or `{ or: [...] }`) and `ListQueryParams.filter`; `toODataFilter(node)` serializes it to OData and throws on a field name that is not an identifier path. `filterTermsToNode` turns flat filters into a node.
- `toListSearchParams(params, { serializeFilter })` joins flat filters and `params.filter` with one top-level `and`, and lets an app replace the serializer for another dialect.
- `useListQuery({ filter })` takes a fixed condition that appears in `list.params`, never in the URL.
- Flat `filters` produce exactly the strings they did before for identifier field names (`/^[A-Za-z_]\w*(\.[A-Za-z_]\w*)*$/`); other names, such as `first-name`, now throw.
- A group must have exactly one of `and` or `or`, holding an array; anything else throws `Invalid filter group`.
