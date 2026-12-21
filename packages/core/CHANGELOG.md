# @athene-x/whimui

## 0.4.2

### Patch Changes

- 104a282: `./list-query` carries nested AND/OR conditions as data.
  
  - `FilterNode` (a `FilterTerm`, `{ and: [...] }` or `{ or: [...] }`) and `ListQueryParams.filter`; `toODataFilter(node)` serializes it to OData and throws on a field name that is not an identifier path. `filterTermsToNode` turns flat filters into a node.
  - `toListSearchParams(params, { serializeFilter })` joins flat filters and `params.filter` with one top-level `and`, and lets an app replace the serializer for another dialect.
  - `useListQuery({ filter })` takes a fixed condition that appears in `list.params`, never in the URL.
  - Flat `filters` produce exactly the strings they did before for identifier field names (`/^[A-Za-z_]\w*(\.[A-Za-z_]\w*)*$/`); other names, such as `first-name`, now throw.
  - A group must have exactly one of `and` or `or`, holding an array; anything else throws `Invalid filter group`.
- ea282ce: `./list-query` keeps list state in the URL and filters by ranges.
  
  - `useListQuery` takes `url: { searchParams, navigate }` with `sortFields`, `filterFields` and `rangeFields`: page, size, sort, search, filters and ranges live in the page URL (`?q=…&sort=-dueDate&page=2&status=Todo&dueDate=2026-01-01..`). Page, size and sort changes push a history entry; search, filters, ranges, `reset` and `useListTable`'s page correction replace it. Query keys that are not the list's are kept. Unknown or invalid URL values are ignored; `q`, `sort`, `page`, `size` are reserved. Without `url` nothing changes.
  - Ranges: `setRange(field, { from, to })`, `getRange(field)`, `ranges` in the defaults; sent as `ge`/`le`, or `lt` the next day for fields declared `{ endExclusive: true }`.
  - New pure helpers: `listStateToSearchParams`, `listStateFromSearchParams` (usable on the server), `nextListUrl`, `listUrlMode`, `assertListUrlFields`, and `trackListUrl`/`applyListUrlAction`/`mergeListSearch` (the hook's URL bookkeeping).
  - `setPagination` accepts `{ replace: true }`; `ListQueryState` gains `ranges` (a `reset` state without it is filled with `[]`).

## 0.4.1

### Patch Changes

- f20aa4b: `toApiError` reads the API's error envelope with the new `parseApiErrorBody`, which treats a missing `errors` or detail `field` as `null` and drops details without a string `code` and `description`. Before, an API that omits null properties (`JsonIgnoreCondition.WhenWritingNull`) turned every error without validation details into `Web.UnexpectedResponse`, hiding its code from `describeError` and `toSubmitError`. `isApiErrorBody` is unchanged and stays a strict type guard.
- ca3dd58: `./auth` adds `RevokedSessionStore` and a `store` option on `handleBackchannelLogout`, so revoked Keycloak sessions can live in a shared store (Redis, the database) that survives restarts and is seen by every instance. The default `memoryRevokedSessionStore` is the existing process-memory list, so `revokeKeycloakSession` and `isKeycloakSessionRevoked` behave as before. `revocationDeadline(ttlSeconds)` exposes the TTL check; the handler now runs it before reading the token, and a store failure propagates (no 200, no `onLogout`).

## 0.4.0

### Minor Changes

- List filters are sent as one `filter` expression in the OData `$filter` subset of `ListQueryRequest` (Athenex.Whimclean 2.1), replacing the repeated `filters=field:op:value` parameter: `filter=(status eq 'Todo' or status eq 'Done') and contains(name,'x')`. Terms of different fields are joined with `and`; `eq` terms of the same field are joined with `or`, so a field set to several values matches any of them. The `in` operator is gone from `FilterOperator`, and `FilterTerm.value` is always a single string. `toFilterExpression` is exported for building the expression directly. The API must run Whimclean 2.1 or later, and an endpoint must allow `or` for a field before several values are sent for it.

### Patch Changes

- f4c0813: Add `withBasePath`, `stripBasePath` and `isActivePath` to `./i18n` for links, breadcrumbs and navigation under a base path (such as `/t/<tenant>`).
- 84500c4: Add `useFieldState`, `fieldRootState` and `combinedFieldRootState` to `./form` for wiring TanStack field meta into a Base UI `Field` (`invalid`, `touched`, `dirty`) and `FieldError` (`errors`), plus `resolveSelectedOption` and `groupOptions`. Add `fromIsoDate`, `fromIsoDateRange`, `toIsoDateRange` and `dateRangeFromPreset` to `./i18n`; a month or year preset ends the day before the same date repeats, or on the month end when that date does not exist (31 Jan + 1 month ends 28 Feb).

## 0.3.0

### Minor Changes

- 6fcf83d: `useFieldControl` and `FormFieldProps` move from the registry's `form-field.tsx` into
  `@athene-x/whimui/form`, so the id and aria wiring of every field component comes from the kit.
  `form-field.tsx` keeps re-exporting both; field components need no change, but the `form`
  registry item now requires a kit version that ships them.
  
  The `feedback` item's `load-error.tsx` now reads its message with `describeError` from
  `@athene-x/whimui/api` instead of `toSubmitError(...).message`; the rendered text is unchanged.

### Patch Changes

- 6fcf83d: Form and API error helpers:
  
  - `./form` gains `applySubmitError(formApi, result)`: puts the field errors from `toSubmitError`
    on the form as `onSubmit` errors and returns the form-level message, so every app applies API
    errors to a form the same way.
  - `describeError` moves to `./api` next to `ApiError`, with a new `apiErrorCodes(error)` helper.
    `./form` still re-exports `describeError` (deprecated); update imports when convenient.
- f5b8fa7: Hooks and list-query:
  
  - `useMediaQuery` now uses `useSyncExternalStore` over a `matchMediaStore(query)` pair, so it
    reads `matchMedia` synchronously on the client, reports `false` during SSR and hydration, and
    no longer sets state from an effect after mount.
  - `useListQuery` keeps stable identities for `setPage`, `setSize`, `setPagination`, `setSort`,
    `toggleSort`, `setFilter`, `setSearchInput` and `reset`, so `useListTable`'s page clamp and
    memoized toolbars no longer re-run on every render.
  - Page sizes are capped at `MAX_LIST_SIZE` (100), matching the API's `ListQueryRequest` limit,
    instead of being sent through unchanged.

## 0.2.0

### Minor Changes

- New `./query` entry for the TanStack Query glue: `invalidateOnSuccess` and `STALE_TIME_MS`
  move there from `./api`, joined by `createQueryClient`, `getQueryClient` and `shouldRetry`.
  `./api` now depends on Ky alone and gains `createServerApiClient` and `authorizeWith` for
  server components and route handlers. `onUnauthorized` fires once per 401 instead of twice.
- `./auth` verifies back-channel logout tokens with `jose` (new optional peer dependency)
  instead of hand-written JWKS and WebCrypto code, and adds `handleBackchannelLogout`, which
  verifies the token, revokes its session and answers per the OIDC spec. `parseJwt` is gone;
  `decodeJwtPayload` stays. Login, refresh and front-channel logout are left to better-auth.
