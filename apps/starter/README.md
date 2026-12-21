# App starter

Copy this app when starting a frontend on the WhimUI stack. UI primitives come from the
[Athene-X UI](https://github.com/athene-x/ui) registry and live in `src/components/athene-x`;
`src/components/form` holds the glue that wires them to `@athene-x/whimui/form`. Copy both
folders into a new app; neither library depends on the other.

```bash
pnpm install
pnpm --filter starter dev
# http://localhost:3001
pnpm --filter starter check
```

The app runs inside `AppShell` (sidebar, breadcrumb, language menu). The Tasks feature
demonstrates list/search/sort/pagination with `ListTable`, status and due-date range filters,
list state kept in the URL (`useListUrl`), row actions, a delete confirmation,
create/edit, Zod validation,
TanStack Form, React Query invalidation, placeholder-safe page correction and API error mapping.
Messages are Thai/English; switch language in the header. `/fields` shows every form field
(text, number, masked, combobox, checkbox group, radio group, switch, date range) with validation
and server error mapping.

## Structure and dependency direction

```text
src/
  app/                     routes, layouts and feature composition
  features/tasks/
    index.ts               public client-safe feature exports
    server.ts              server-only entry and demo route handlers
    api.ts                 HTTP adapter using the app client
    queries.ts             query keys/options and mutation invalidation
    schemas.ts             input validation and data types
    components/            feature screens and forms
  components/athene-x/     UI primitives copied from the Athene-X UI registry
  components/form/         form fields: Athene-X primitives wired to TanStack Form via core
  components/list/         ListTable (DataTable + pagination + ui messages), search, filters, date-range filter, row actions
  hooks/use-list-url.ts    keeps a useListQuery list in the URL (useSearchParams + history); render inside Suspense
  components/feedback/     LoadError, ErrorAlert, loading, status/error/not-found pages, session expired dialog
  components/navigation/   AppLink and BasePathProvider (links under a base path)
  components/shell/        AppShell, AppSidebar (+ nav, profile menu), breadcrumb, locale switcher, logout form
  lib/athene-x/            helpers the primitives need (cn, render, warn, mask)
  hooks/use-app-form.ts     app form configuration; register app fields here
  lib/api.ts               one configured browser API client
  providers/               app-wide providers
  i18n/                    locale resolution and language action
  messages/                core ui messages plus business messages
```

- `app` composes features through their public `index.ts`. Server app files may import a
  feature's `server.ts`; the server entry must import `server-only`.
- A feature may import its own internals. Imports from another feature use that feature's
  public index. Keep indexes small; expose only intentional contracts. Move genuinely shared
  business contracts to an explicitly owned module when needed, rather than a generic utils folder.
- Shared components, hooks, providers, lib, i18n and messages cannot import features or routes.
- Features cannot import `app`. Pass route-dependent values and navigation callbacks in.
- Browser requests live in feature `api.ts` adapters, using `@/lib/api`. Server integration
  belongs in the server adapter. Query options own keys/caching; mutations await invalidation.
- Use core subpath exports; import other workspaces by package name, not filesystem paths.
- Business text belongs in messages. Components use the `tasks` namespace; shared form
  components can use the already loaded `ui` namespace. Override core messages when composing each locale.

`pnpm lint` checks import/re-export/type-import/dynamic-import boundaries using the Babel
TypeScript syntax tree and catches common direct HTTP calls outside adapters. It is an architectural
guardrail, not a security boundary or a complete data-flow analysis. Renaming or wrapping
network APIs still needs code review. Nonliteral module imports are rejected so paths remain
checkable. Next's `server-only` check protects transitive server imports during compilation.

## Starting a real app

1. Copy this directory to `apps/<name>`, change the package name, title and development port,
   then run `pnpm install` at the repository root. Keep the checks and run root `pnpm check`.
2. Set the app's locale/timezone and configure `lib/api.ts` for its API. The default client
   calls same-origin `/api/v1`; the example routes implement that contract.
3. Replace the demo server entry/routes with your backend or authenticated BFF. The demo Map
   is shared within one process, resets on restart and is not durable or safe for multiple instances.
   There is no login, authorization, tenant isolation or session-expiry UI wired into this demo.
   Add server-side authorization to every protected operation; hiding UI is not authorization.
   When adding authentication, wire the 401/session-expired flow to the app's login routes.
4. Add more primitives with `pnpm dlx shadcn add @athene-x/<name>` (the registry is set in
   `components.json`). Override design tokens in `globals.css` outside `@layer base`. Keep UI
   primitives free of business dependencies.
5. Use Tasks as the reference for the first real feature, then remove the demo routes and messages.
   Add tests for the feature's actual behavior and a production build to the app's release checks.

Do not copy `node_modules`, `.next` or generated Next type files. The boundary checker travels
with the starter and derives its source root from its own location. This starter expects the
workspace core package; publishing core remains a separate task.
