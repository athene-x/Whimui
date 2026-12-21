# WhimUI

The standard web kit for our Next.js apps (Health-Check-Up, Minato-Tracking, …): the parts
that every app copied from the previous one, kept in one place. Nothing here is wired into an
app yet; the apps adopt it piece by piece.

Three layers, and neither library depends on the other:

| Layer | Where | How an app gets it |
| --- | --- | --- |
| Logic with no markup: server-paged lists, API client + `ApiError`, form state and error mapping, date helpers, Keycloak BFF helpers, `ui` messages | `packages/core` → npm package `@athene-x/whimui` | `pnpm add @athene-x/whimui` + `transpilePackages` |
| UI primitives on Base UI + Tailwind v4 | [Athene-X UI](https://github.com/athene-x/ui) registry | `pnpm dlx shadcn add @athene-x/<name>` (copied into `components/athene-x`) |
| Glue: form fields and other app components that put primitives and core together | `apps/starter/src/components` (reference) | copied into the app and owned there |

Rule of thumb: markup or classes go in Athene-X UI or the app; logic without JSX that must match
the API goes in core; code that joins the two stays in the app, with the reference copy in
`apps/starter`. The former `@whimui` shadcn registry is no longer distributed.

## Layout

```text
packages/core/            @athene-x/whimui (TypeScript source, no build step)
  src/list-query/         useListQuery, useListTable, list-query state/params, pageRange
  src/api/                createApiClient, createServerApiClient, ApiError, session-expired store (Ky only)
  src/query/              TanStack Query glue: createQueryClient/getQueryClient defaults, invalidateOnSuccess
  src/form/               TanStack form contexts, field-state helpers, toSubmitError/describeError
  src/auth/               (server only) Keycloak URLs, back-channel logout (jose), revoked sessions, session cookie check
  src/i18n/               breadcrumbs, enum labels, date helpers, next-intl types
  src/hooks/              useMediaQuery, useIsMobile
  src/messages/           the `ui` namespace (en, th) used by the shared components
apps/starter/             reference app: Tasks CRUD, Athene-X primitives, form glue, /fields examples
  src/components/athene-x/  primitives copied from the Athene-X UI registry
  src/components/form/      form fields wiring the primitives to @athene-x/whimui/form
  src/components/{list,feedback,navigation,shell}/  table, status pages, links, app shell
apps/playground/          older catalog at /demo on shadcn primitives; not distributed
  registry.json           catalog manifest only
  src/demo/               isolated previews, fixtures and usage documentation
apps/demo/                test harness: API lab against a fake API + Keycloak login/logout (compose.yaml inside)
```

## Working on the kit

Versioning and release preparation are documented in [docs/releases.md](docs/releases.md).
Use `pnpm changeset` to record a core change and `pnpm release:version` to update versions and
changelogs.

For application structure, start with [apps/starter](apps/starter/README.md). It includes a
working Tasks CRUD example, the form fields on Athene-X UI (`/fields`), providers, app API
configuration, Thai/English messages and dependency-boundary checks. Run `pnpm dev:starter`
to try it at http://localhost:3001. Every glue component now lives in the starter; playground
keeps the older shadcn-based versions for reference only.

To check that the `api` and `auth` modules behave against a real Keycloak, use
[apps/demo](apps/demo/README.md): `pnpm --filter demo keycloak` starts Keycloak 26 with the demo
realm, `pnpm dev:demo` serves the harness at http://localhost:3002, and `pnpm --filter demo e2e`
runs the login, BFF, logout and back-channel-logout flow without a browser.

```bash
pnpm install
pnpm dev:starter      # starter at http://localhost:3001 (Tasks, /fields)
pnpm dev              # playground at http://localhost:3000/demo (catalog)
pnpm check            # lint + format + typecheck + boundary tests
```

## Using it in an app

1. `pnpm add @athene-x/whimui` and add `transpilePackages: ['@athene-x/whimui']` to
   `next.config.ts` (the package ships `.ts` source so `'use client'` boundaries survive).
2. Add the `ui` messages: `{ ...messages, ui: (await import('@athene-x/whimui/messages/en')).default }`
   per locale; the shared components read `useTranslations('ui')`.
3. Add `"@athene-x": "https://athene-x.github.io/ui/r/{name}.json"` to `registries` in
   `components.json` and install the primitives the app needs.
4. Copy `apps/starter/src/components/form` and `src/hooks/use-app-form.ts` (and any other glue)
   into the app, then adjust the markup to the app's design.

## What an app must provide

The kit is a base, not a complete app. The reference components assume these exist in the
consuming app; this is the whole contract between the kit and an app.

**Base UI primitives.** The glue uses the Base UI `render` prop and Base UI `Field`, which
wires labels, descriptions, errors and `aria-invalid` to the control. Primitives come from
Athene-X UI (`components/athene-x`); icons come from `@tabler/icons-react`.

**Packages.** `@athene-x/whimui` (see step 1 above), `next-intl`, and the npm packages the
copied primitives declare. The core package's peer dependencies pin the majors it was written against:
TanStack Table v9 (not v8; the `useTable`/`tableFeatures` API differs), TanStack Query v5,
TanStack Form v1, Zod v4, ky v2, React 19.

**Messages.** The `ui` namespace from `@athene-x/whimui/messages/<locale>` merged into the app's
messages for every locale (step 2 above). Components call `useTranslations('ui')` and fail at
runtime without it.

**Design tokens.** Athene-X UI writes its defaults into `globals.css` under `@layer base`;
the app overrides them in `:root` / `.dark` outside the layer.

**i18n files for `locale-switcher`.** `src/i18n/config.ts` exporting `locales`, `Locale` and
`src/i18n/actions.ts` exporting a `setLocale` server action, shaped like the playground's. The
other items do not need them.

**Routes the defaults point at.** `createApiClient` calls `/api/v1/*` (the app's BFF route that
adds the bearer token); `SessionExpiredDialog` links to `/api/auth/login?returnTo=…`;
`LogoutForm` posts to `/api/auth/logout`. Each is a prop or option if the app's routes differ.

**API configuration.** `createApiClient` accepts native Ky options, including headers,
credentials, timeouts, retries, and hooks. Retries default to `0` so React Query can own
the retry policy. Use `normalizeError(state)` to adapt another backend's error format;
the browser's `onUnauthorized` callback still runs first on a 401. App `beforeError`
hooks run after normalization. The default `ApiError.data` preserves the original HTTP
error response data. The default normalizer reads the envelope with `parseApiErrorBody`, which
accepts a missing `errors` or detail `field` as `null` (APIs that serialize with
`WhenWritingNull`) and drops details without a string `code` and `description`; only a body
without a string `code` and `description` becomes `Web.UnexpectedResponse`. `isApiErrorBody`
stays a strict type guard. The top-level `beforeRequest` option remains supported and runs
before `hooks.beforeRequest`.

**Paged query results.** When retaining previous results with React Query, pass its
`isPlaceholderData` flag to `useListTable` so previous results cannot correct the current
page. Correction runs after render and requires result page/size to match the list state.

```ts
const table = useListTable({
  list,
  columns,
  result: query.data,
  isPlaceholderData: query.isPlaceholderData,
});
```

**List state in the URL.** Pass `url: { searchParams, navigate }` to `useListQuery` (the
starter's `useListUrl()` wires Next's `useSearchParams` and `history`) to keep page, size, sort,
search, filters and ranges in the address: `?q=report&sort=-dueDate&page=2&status=Todo&status=Done&dueDate=2026-01-01..`.
Declare what the URL may carry with `sortFields`, `filterFields` and `rangeFields`; anything else
in the URL, an invalid `page` or `size`, or a malformed range is ignored, and an action on an
undeclared field throws. Defaults are left out of the URL; a cleared default is written empty
(`status=`). Page, size and sort changes add a history entry so Back steps through them; search,
filters, ranges, `reset` and `useListTable`'s page correction replace it. Query keys that are not
the list's (`tab`, `callbackUrl`, utm keys) are kept, and an action that changes nothing does
not navigate. `q`, `sort`, `page`
and `size` are reserved. `listStateFromSearchParams` reads the same state on the server. Without
`url` the list keeps its state in memory as before. Ranges: `setRange(field, { from, to })` and
`getRange(field)` send `ge`/`le`; declare a timestamp field as
`rangeFields: { createdAt: { endExclusive: true } }` to send `lt` the day after an ISO date `to`.

**Filter trees.** `ListQueryParams.filter` carries nested conditions as data, such as
`{ or: [{ field: 'status', operator: 'eq', value: 'Active' }, { and: [{ field: 'owner', operator: 'eq', value: 'me' }, { field: 'shared', operator: 'eq', value: 'true' }] }] }`,
and `toListSearchParams` writes it as `status eq 'Active' or (owner eq 'me' and shared eq 'true')`.
Flat `filters` and ranges keep their strings and are joined to the tree with one top-level `and`.
Pass `filter` to `useListQuery` for a fixed condition (a "mine or shared" rule): it appears in
`list.params`, never in the URL, and no action changes it; `params` keeps its identity while the
filter's content is the same. `toODataFilter` and `filterTermsToNode` are exported, field names must
be identifiers (dotted paths allowed) or the serializer throws, and `toListSearchParams(params, {
serializeFilter })` replaces the OData output for another dialect. On a Whimclean API, filtering
across `or` needs `AllowOrAcross` and `ApplyFilter`. A group has exactly one of `and` or `or`
(anything else throws `Invalid filter group`). A custom `serializeFilter` receives the raw tree:
blank values and empty groups are not yet removed and field names are not validated, so it must
handle those itself. A server prefetch must build its params with
`withFixedFilter(toListQueryParams(state, rangeOptions), filter)` so the query key matches the
client's.

**Server-only modules.** `@athene-x/whimui/auth` uses WebCrypto, `jose` and
`better-auth/cookies`; import it from route handlers and middleware only, and install `jose`
and `better-auth` if you import it at all. Login, token refresh and the front-channel logout
redirect are better-auth's job (`genericOAuth` with its `keycloak` provider and
`auth.api.getAccessToken`); the kit only adds what better-auth lacks.

`verifyLogoutToken` checks the signature against the realm's JWKS through `jose`, then the
back-channel logout profile: `events`, `sid`, no `nonce`, issued within the last five minutes
with 60 seconds of clock skew; `exp` is validated when present and `jti` replay detection is
not implemented. `handleBackchannelLogout` wraps it for the route handler and revokes the
session in a `RevokedSessionStore` (its `store` option). The default,
`memoryRevokedSessionStore`, is the same process-memory list that `revokeKeycloakSession` and
`isKeycloakSessionRevoked` use: it works for a single instance only and is emptied by every
restart, so a session ended before a deploy is accepted again after it. To keep revocations
across instances and restarts, pass a shared store and check sessions against that same store:

```ts
// Sketch for node-redis 4+ on Redis 7+ (untested; ioredis differs): the kit validates the TTL and passes an epoch-ms deadline; the store keeps the later one.
export const revokedSessions: RevokedSessionStore = {
  async revoke(sid, until) {
    const key = `revoked-sid:${sid}`;
    const ttl = Math.ceil((until - Date.now()) / 1000);
    await redis.multi().set(key, '1', { NX: true, EX: ttl }).expire(key, ttl, 'GT').exec();
  },
  isRevoked: async (sid) => (await redis.exists(`revoked-sid:${sid}`)) === 1,
};
```

TTLs must be positive and finite (`revocationDeadline` throws `RangeError`, checked before the
token is read), and a store must never shorten an existing deadline. A failing store propagates
out of `handleBackchannelLogout`, so Keycloak gets no 200 and `onLogout` does not run. `decodeJwtPayload` reads a payload without verifying it.
Run the core checks with Node 24 or later: `node --test "packages/core/tests/*.test.mjs"`.

The playground's `/demo/<item>` pages document each reference component's usage and
dependencies.

## Conventions

- Files kebab-case, components as named exports (shadcn style).
- Links use `AppLink`, never `next/link` directly, so a `BasePathProvider` can prefix a zone.
- Text in shared components comes from the `ui` namespace; apps never need to edit the kit to
  translate it, only to add a locale.
- Components import logic from `@athene-x/whimui/*`, never from each other's `lib/` copies.
