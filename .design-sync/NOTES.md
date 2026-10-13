# design-sync notes — Visual Theory

## How this repo is synced
- Not a published package and no Storybook: `package` shape over a **generated package**.
  `node .design-sync/build-pkg.mjs` (cfg.buildCmd) writes `.design-sync/.cache/pkg/`:
  `index.js` re-exports the barrel `src/design-system/index.ts`, `types/` comes from `tsc --emitDeclarationOnly`,
  `styles.css` is KaTeX + `src/styles/{global,content,exercises,lab}.css` **concatenated** (the converter does not
  follow `@import` and rejects CSS outside the package), KaTeX fonts copied to `fonts/`.
- The synced surface is exactly the barrel: 10 lab-kit components + `Quiz` (= `QuizIsland.tsx`). To add a component,
  export it from `src/design-system/index.ts` and author `.design-sync/previews/<Name>.tsx`.
- Excluded on purpose: `CodeRunner` (needs the Pyodide web worker + CDN, cannot run in Claude Design) and every
  `.astro` component (Callout, Example, lesson layout): not React. Their CSS classes still ship (`.callout*`, `.prose`).
- Build command sequence (from the repo root, Git Bash):
  `node .design-sync/build-pkg.mjs` → `node .ds-sync/resync.mjs --config .design-sync/config.json --node-modules ./node_modules --out ./ds-bundle [--remote .design-sync/.cache/remote-sync.json]`

## Decisions recorded with the user (2026-10-13)
- **Fonts: system fonts, like the site.** The site ships no webfonts (Inter / Iowan Old Style only if installed,
  else Segoe UI / Georgia...). `[FONT_MISSING]` for Inter, Iowan Old Style, Palatino*, Source Serif 4, Book Antiqua,
  Cascadia Code is expected and accepted. KaTeX fonts DO ship (fonts/).
- **Superseded by the redesign of 2026-10-13 (not yet re-synced):** the site now self-hosts Source Serif 4,
  Instrument Serif and JetBrains Mono through `@fontsource*` packages imported in `BaseLayout.astro`. Before the
  next re-sync, `build-pkg.mjs` must also concatenate those `@font-face` files into `styles.css` and copy their
  `.woff2` files into `fonts/`, otherwise the cards fall back to Georgia/monospace.
- Preview scope: authored previews for all 11 components.

## Known render warns
- `[FONT_MISSING]` (see above).
- Readout `Divergence` cell: the `∞` glyph is small in the mono font — same as on the site.

## Re-sync risks
- `styles.css` is a concatenated copy of `src/styles/*.css`: any change to the site CSS needs `build-pkg.mjs` + resync.
- Previews hard-code realistic data copied from the labs (gradient-descent, probability-information, overfitting);
  they do not import lab code, so they will not break, but can drift from the lessons' wording.
- `Surface3D` renders through WebGL in headless Chromium (SwiftShader) — if a future Chromium drops software GL
  the card can go blank; check the sheet.
- tsc declaration emit depends on the root `tsconfig.json` (extends astro/tsconfigs/strict); an Astro upgrade that
  changes it can break `build-pkg.mjs`.
- `tsconfig.json` excludes `.ds-sync`, `ds-bundle`, `.design-sync` (and `MachineLearingTheory`): with them included
  `astro check` ran out of memory scanning `.ds-sync/node_modules` and the 2 MB bundle. `build-pkg.mjs` lists its
  file explicitly, so the exclude does not affect it.

## Re-sync recipe
1. `cp -r <skill-base-dir>/{package-build,package-validate,package-capture,resync}.mjs <skill-base-dir>/{lib,storybook} .ds-sync/`
   and, on a fresh clone, `(cd .ds-sync && npm i esbuild ts-morph @types/react)`.
2. Fetch `_ds_sync.json` from project d47bff44-3790-49c9-b3e4-feab08a91392 → `.design-sync/.cache/remote-sync.json`.
3. `node .design-sync/build-pkg.mjs`, then the resync driver with `--remote .design-sync/.cache/remote-sync.json`.
