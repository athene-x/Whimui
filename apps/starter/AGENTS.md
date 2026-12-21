# Frontend conventions

Read README.md before changing application structure. This app is the reference starter:
UI primitives come from the Athene-X UI registry (`components/athene-x`), the glue between
primitives and `@athene-x/whimui` lives in `components/form`. Keep it independent of playground.

- Keep routes/layouts thin and compose features through their public entries.
- Keep HTTP adapters, query options, schemas and feature components in their named files/folders.
- Use the configured app API client in feature api.ts. Keep query keys and invalidation in queries.ts.
- Shared layers cannot import features or routes; features cannot import routes or another feature's internals.
- Keep server code behind a server-only entry; do not export it from a client-safe feature index.
- Use message keys for UI text and preserve the core error, pagination and placeholder contracts.
- Do not introduce generic abstractions for a single feature. Each app owns its copied components.
- Logic without markup that must match the API (field state, error mapping, date conversion) belongs
  in `@athene-x/whimui`, not in `components/form`. Glue files stay markup over primitives.
- After changes, run pnpm --filter starter check. Verify runtime behavior when handlers or UI flows change.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
