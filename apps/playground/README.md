# Component playground

This app is a catalog of the older WhimUI reference components (data table, app shell, row
actions, dialogs…). It is not distributed. For application structure, the form fields on
Athene-X UI and a real CRUD reference, use [the starter](../starter/README.md).

```bash
pnpm dev
# http://localhost:3000/demo
pnpm --filter playground check
```

Each `/demo/<item>` page includes an interactive preview, a usage snippet, a props summary,
direct dependencies from registry.json and its source paths. Documentation
is English; locale controls switch the components' shared UI messages between English and Thai.
The dark-preview toggle applies to the document so portaled dialogs match too, and restores
the previous theme when leaving the preview.

## Ownership

- `src/components/` and `src/hooks/use-app-form.ts`: reference components, copied by apps by hand.
- `src/components/ui/`: playground-owned shadcn Base UI primitives.
- `src/demo/`: previews, schemas/fixtures and catalog documentation.
- `registry.json`: catalog manifest (items, files and dependencies shown on the demo pages).
- `src/app/demo/`: catalog routes, preview pages and the isolated demonstration logout POST.

## Adding or changing a component

New shared glue belongs in `apps/starter` on Athene-X UI primitives. Change a catalog component
here only while it still has no starter counterpart, then run `pnpm --filter playground check`.
