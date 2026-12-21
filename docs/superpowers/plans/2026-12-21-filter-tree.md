# Filter Trees Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let list queries carry nested AND/OR conditions as data, serialized to OData by default, including a fixed condition declared in `useListQuery`.

**Architecture:** A `FilterNode` tree type and a pure `toODataFilter` serializer in `list-query.ts`; today's flat filters become a tree through `filterTermsToNode`, so one serializer produces every `filter` string. `toListSearchParams` merges flat filters and `params.filter` and takes a replaceable serializer; `useListQuery` exposes a fixed `filter` option as `params.filter`.

**Tech Stack:** TypeScript source package, React 19, `node --test` on `.mjs` with a `.ts` resolve hook.

**Spec:** `docs/superpowers/specs/2026-12-21-filter-tree-design.md`

## Global Constraints

- Flat `filters` produce exactly today's strings; existing tests in `packages/core/tests/list-query.test.mjs` pass unchanged.
- Field names must match `/^[A-Za-z_]\w*(\.[A-Za-z_]\w*)*$/`; otherwise the OData serializer throws.
- No `not`, no URL storage of trees, no Whimclean-specific limits in core.
- Core hooks memoize by hand; the fixed `filter` is memoized on `JSON.stringify(filter)`.
- One patch changeset; verify with `pnpm check`, `node --test "packages/core/tests/*.test.mjs"`, `pnpm --filter starter build`, `pnpm --filter demo build`.

## Review Focus

- **Deeply nested same-kind groups** (`{ and: [{ and: [{ and: [t] }] }] }`): flattened to the bare term, no stray parentheses (Task 1 test).
- **Groups emptied by blank values** (`{ or: [{ field, operator, value: '' }] }` inside an `and`): disappear without leaving `()` or a dangling `and` (Task 1 test).
- **Quotes and injection through field names** (`"name) or (1"`): values escaped by doubling `'`; bad field names throw (Task 1 test).
- **Fixed filter recreated every render as a new object literal:** `list.params` keeps its identity while the JSON is unchanged (Task 2: memo on JSON; covered by a pure test of the merge helper and by code review).
- **Fixed filter plus user filters plus ranges:** all combined with a single top-level `and` (Task 1 test through `toListSearchParams`).

---

### Task 1: Filter tree and OData serializer

**Files:**
- Modify: `packages/core/src/list-query/list-query.ts`
- Test: `packages/core/tests/list-query.test.mjs`

**Interfaces:**
- Produces:
  - `type FilterGroup<F extends string = string> = { and: FilterNode<F>[] } | { or: FilterNode<F>[] }`
  - `type FilterNode<F extends string = string> = FilterTerm<F> | FilterGroup<F>`
  - `type FilterSerializer = (node: FilterNode) => string`
  - `filterTermsToNode(filters: readonly FilterTerm[]): FilterNode`
  - `toODataFilter(node: FilterNode): string`
  - `ListQueryParams` gains `filter?: FilterNode<TFilterField>`
  - `toListSearchParams(params, options?: { serializeFilter?: FilterSerializer }): URLSearchParams`

- [ ] **Step 1: Write the failing tests**

```js
test('toODataFilter writes nested groups with parentheses only where the kind changes', () => {
  assert.equal(
    toODataFilter({ or: [
      { field: 'status', operator: 'eq', value: 'Active' },
      { and: [{ field: 'name', operator: 'sw', value: 'A' }, { field: 'name', operator: 'ew', value: 'B' }] },
    ] }),
    "status eq 'Active' or (startswith(name,'A') and endswith(name,'B'))",
  );
  assert.equal(
    toODataFilter({ and: [{ and: [{ and: [{ field: 'a', operator: 'ge', value: '1' }] }] }, { field: 'b', operator: 'le', value: '2' }] }),
    "a ge '1' and b le '2'",
  );
});

test('toODataFilter drops blank terms and empty groups, and escapes quotes', () => {
  assert.equal(toODataFilter({ and: [] }), '');
  assert.equal(
    toODataFilter({ and: [{ or: [{ field: 'x', operator: 'eq', value: '' }] }, { field: 'name', operator: 'cn', value: "O'Brien" }] }),
    "contains(name,'O''Brien')",
  );
});

test('toODataFilter rejects field names that are not dotted identifiers', () => {
  for (const field of ['name) or (1', 'a b', '1abc', 'a..b', ''])
    assert.throws(() => toODataFilter({ field, operator: 'eq', value: 'x' }), Error, field);
  assert.equal(toODataFilter({ field: 'address.street', operator: 'eq', value: 'x' }), "address.street eq 'x'");
});

test('filterTermsToNode keeps today\'s expressions', () => {
  const filters = [
    { field: 'status', operator: 'eq', value: 'Todo' },
    { field: 'name', operator: 'cn', value: 'x' },
    { field: 'status', operator: 'eq', value: 'Done' },
    { field: 'status', operator: 'eq', value: 'Done' },
  ];
  assert.equal(toODataFilter(filterTermsToNode(filters)), toFilterExpression(filters));
  assert.equal(toFilterExpression(filters), "(status eq 'Todo' or status eq 'Done') and contains(name,'x')");
});

test('toListSearchParams joins flat filters and the tree with one "and", through a replaceable serializer', () => {
  const params = {
    filters: [{ field: 'status', operator: 'eq', value: 'Todo' }, { field: 'dueDate', operator: 'ge', value: '2026-01-01' }],
    filter: { or: [{ field: 'owner', operator: 'eq', value: 'me' }, { field: 'shared', operator: 'eq', value: 'true' }] },
  };
  assert.equal(
    toListSearchParams(params).get('filter'),
    "status eq 'Todo' and dueDate ge '2026-01-01' and (owner eq 'me' or shared eq 'true')",
  );
  assert.equal(toListSearchParams(params, { serializeFilter: () => 'custom' }).get('filter'), 'custom');
  assert.equal(toListSearchParams({ filter: { and: [] } }).has('filter'), false);
});
```

- [ ] **Step 2: Run to verify failure**

Run: `node --test packages/core/tests/list-query.test.mjs`
Expected: new tests FAIL (`toODataFilter` is not a function); existing tests PASS.

- [ ] **Step 3: Implement** in `list-query.ts`: the types, `filterTermsToNode` (reuse today's grouping loop to build nodes), a normalizer (drop blank terms, flatten same kind, drop empty, unwrap single child) and `toODataFilter` on its output; `toFilterExpression` delegates; `toListSearchParams` builds `{ and: [filterTermsToNode(filters ?? []), ...(filter ? [filter] : [])] }` and calls `options?.serializeFilter ?? toODataFilter`. The serializer passed in receives the combined tree unnormalized.

- [ ] **Step 4: Run to verify pass**

Run: `node --test packages/core/tests/list-query.test.mjs && (cd packages/core && npx tsc --noEmit)`
Expected: all PASS, no type errors.

- [ ] **Step 5: Commit**

```bash
git add packages/core/src/list-query/list-query.ts packages/core/tests/list-query.test.mjs
git commit -m "feat(core): filter trees with an OData serializer"
```

### Task 2: Fixed filter in `useListQuery`, docs and changeset

**Files:**
- Modify: `packages/core/src/list-query/use-list-query.ts`, `packages/core/src/list-query/list-query-state.ts`
- Modify: `README.md`, `~/.claude/skills/whimui/references/05-core-list-query.md` (Thai; commit in its own repo)
- Create: `.changeset/filter-tree.md`
- Test: `packages/core/tests/list-query.test.mjs`

**Interfaces:**
- Consumes: `FilterNode`, `ListQueryParams.filter` from Task 1.
- Produces: `ListQueryOptions.filter?: FilterNode<string>`; `withFixedFilter(params: ListQueryParams, filter: FilterNode | undefined): ListQueryParams` in `list-query-state.ts` (returns `params` unchanged when `filter` is undefined, otherwise `{ ...params, filter }`).

- [ ] **Step 1: Write the failing test**

```js
test('withFixedFilter adds the fixed condition to the params without touching user filters', () => {
  const params = toListQueryParams(reduce(createListQueryState(), { type: 'filter', field: 'status', values: ['Todo'] }));
  assert.equal(withFixedFilter(params, undefined), params);
  const fixed = { or: [{ field: 'owner', operator: 'eq', value: 'me' }, { field: 'shared', operator: 'eq', value: 'true' }] };
  const merged = withFixedFilter(params, fixed);
  assert.deepEqual(merged.filters, params.filters);
  assert.equal(merged.filter, fixed);
  assert.equal(
    toListSearchParams(merged).get('filter'),
    "status eq 'Todo' and (owner eq 'me' or shared eq 'true')",
  );
});
```

- [ ] **Step 2: Run to verify failure**

Run: `node --test packages/core/tests/list-query.test.mjs`
Expected: FAIL (`withFixedFilter` is not a function).

- [ ] **Step 3: Implement** `withFixedFilter`; in the hook, `const filterKey = options.filter ? JSON.stringify(options.filter) : ''`, memoize the parsed fixed filter on `filterKey`, and compute `params` as `withFixedFilter(toListQueryParams(state, rangeOptions), fixedFilter)` inside the existing `useMemo` with `fixedFilter` added to its deps. The fixed filter is never passed to the URL helpers.

- [ ] **Step 4: Verify**

Run: `node --test "packages/core/tests/*.test.mjs" && pnpm check && pnpm --filter starter build && pnpm --filter demo build`
Expected: all exit 0.

- [ ] **Step 5: Docs and changeset.** README: one paragraph, **Filter trees.**, with the `status eq 'Active' or (…)` example as data, `useListQuery({ filter })`, `serializeFilter`, and on Whimclean `AllowOrAcross` + `ApplyFilter`. Skill chapter 05: the same in Thai, marked 0.4.1+. Changeset (patch): `FilterNode`, `toODataFilter`, `filterTermsToNode`, `ListQueryParams.filter`, `serializeFilter`, `useListQuery({ filter })`, flat filters unchanged.

- [ ] **Step 6: Commit**

```bash
git add packages/core README.md .changeset/filter-tree.md
git commit -m "feat(core): fixed filter trees in useListQuery"
```
