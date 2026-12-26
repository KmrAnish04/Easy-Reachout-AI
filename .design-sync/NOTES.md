# Design sync notes

- Status on 2026-12-26: built and checked, but never published. The artifact in `artifact.json` is empty, so the first publish sends everything.
- `apps/web` is an app, not a library, so `.design-sync/pkg/` packages `apps/web/src/components/ui` as `easyreachout-ui`. Run `node .design-sync/pkg/build.mjs` first whenever a component, `globals.css`, a preview, `safelist.css` or `icons.ts` changes: Tailwind only ships classes it finds there.
- `build.mjs` turns Base UI's `require('react')` into an import. Without that every preview is empty ("Dynamic require of "react" is not supported").
- 17 components have a card. The 48 parts (CardHeader, FieldLabel...) are null in `componentSrcMap`, so they have no card but still ship in the bundle. A new component's parts need the same, and a mention in the parent's file in `docs/`.
- `docs/<Name>.md` sets the group and is the usage text. `dtsPropsFor` holds props that the type extraction drops (normal HTML props, and handlers such as onOpenChange).
- `conventions.md` lists the classes in `pkg/safelist.css`. Keep the two in step.
- `pkg/fonts/` holds Inter, copied from the Next.js build output (`.next/static/media`).
- The render check uses the installed Chrome: set `DS_CHROMIUM_PATH` to chrome.exe.
- Windows: `npx prettier` and `npx tsc` don't work here. Use `node node_modules/prettier/bin/prettier.cjs` and `pnpm --filter web exec tsc`.
- AlertDialog and Progress use `cardMode: single`: the checker flags content placed outside a grid cell. Progress shows only its labelled example on the card.
- Known warning: 1 missing token of 103, below the threshold.

## Re-sync risks

- `dtsPropsFor` is written by hand and won't follow a changed variant or size in Button, Input, Textarea, NativeSelect, Label, AlertDialog, Switch or RadioGroup.
- `icons.ts` is a fixed list. An icon the app starts using must be added.
- `shadcn apply` or `add --overwrite` on field, button, textarea or input-group removes the project's own fixes (invalid, forwardRef, focus on addon click).
- Previews were checked in light mode only. Hover and open select menus can't be shown in a still picture.
- Inter was copied once and doesn't update with Next.js.
