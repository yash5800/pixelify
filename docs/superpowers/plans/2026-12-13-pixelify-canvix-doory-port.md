# Pixelify Canvix + Doory Port (Direction A) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Port Canvix's template library (122 hand-authored → 366 with computed variants, smart fields + bulk fill) and Doory's concepts (curated size-preset taxonomy, placeholder slots, print bleed/crop, structured export naming/ZIP) into Pixelify's existing Studio, plus local project organisation (folders/star/trash/versions) and CC0/MIT asset packs — with no backend, account, or stock-connector changes.

**Architecture:** Next.js/Fabric-custom `StudioLayer` renderer stays. A build-time Node converter turns vendored Canvix template data (MIT) into `StudioTemplateDefinition`s in Pixelify's normalized-coordinate layer model; pure TS modules (variants, field fill, filenames, print marks, page-size resolution) carry the logic and are unit-tested with the repo's node test harness. IndexedDB project storage moves DB v2→v3 additively. Waves are sequential gates: Wave 0's spike/audit can veto or re-scope later waves.

**Tech Stack:** Next.js 14.2.33, React 18.3.1, TypeScript 5.9, Tailwind 3.4, Fabric 6.7.1 (existing dep), `jspdf`/`gifenc`/`mp4-muxer` (existing), `fflate` (added in Task 13, MIT), IndexedDB (`pixelify-local-projects`), node `--test` via `scripts/ts-resolve-hooks.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-13-pixelify-canvix-doory-port-design.md`

## Global Constraints

- Stack frozen: Next 14.2.33 / React 18.3 / TS 5.9 on Vercel; no new backend, database, auth, or hosting target. Supabase stays limited to existing visitor/leaderboard/rewards/share-image routes.
- Theme (partner-approved 2026-12-13): all **new** UI in Tasks 5–9, 11, 12, 14, 17–21 must follow repo `DESIGN.md` tokens — canvas `#090909`, surface-1 `#141414`, surface-2 `#1c1c1c`, hairline `#262626`, ink-muted `#999999`, accent `#0099ff` for selection/focus/hyperlinks only (never a fill), primary white pill CTAs, radii lg 15px / xl 20px / pill 100px, 44px touch targets, 150–180ms ease-out transitions (pressed scale 0.97), `prefers-reduced-motion` honored. No wholesale restyle of existing surfaces; touched components conform, untouched ones stay.
- Local-first privacy: designs, uploads, fonts, templates stay in IndexedDB; no photo upload paths added; no accounts required for any feature in this plan.
- License: Canvix material MIT with © 2026 Ashiq Hussain Mir notice retained in repo. Doory code/templates (Attribution Assurance License) are **excluded** — no copied code, template documents, or preset JSON; CC0 corpora (shapes/graphics/audio/photos) may be reused. Every vendored asset lands with a manifest entry (source, license, files).
- Stock connectors are out (partner decision: local-only). No Pexels/Pixabay/Unsplash/Freesound keys, routes, or UI in this plan.
- Canvas caps unchanged: 64–8,192 px/side, ≤24 MP per page (`lib/studioFormats.ts`: `MAX_STUDIO_SIDE`, `MAX_STUDIO_PIXELS`).
- Bulk-fill cap: **100 rows** first release, with progress + cancel.
- PPTX is a **spike with go/no-go report** (Task 15), not a committed deliverable.
- No wholesale data dumps: preset taxonomy curated target ~300–500 entries, lazy-loaded; template variants computed at runtime, never shipped as 366 files; icon/pack data lazy.
- Existing projects must keep working: DB v3 migration is additive (new optional fields default-filled); project JSON export/import (`lib/studioBackup.ts`) stays compatible.
- Tests: pure logic uses `node --import ./scripts/ts-resolve-hooks.mjs --test scripts/<name>.test.mjs`; every wave ends with `npm run build` green. No new test framework.

## Review Focus

Inputs the spec implies but UI testing alone may miss — each is pinned by a named task test:

1. **Pre-v3 IndexedDB project opened after upgrade** (no folder/star/trash fields, no per-page size): must render identically and save back without losing layers — owner: Task 16 (`migrateProjectRecord` test, byte-identical layer assertion).
2. **Converted template containing table/chart/video/plugin elements**: must open with degrade-flagged placeholder elements, still export PNG/PDF, never crash the drawer — owner: Task 3 (converter degrade fixture) + Task 5 (drawer guard).
3. **CSV bulk fill with blank/duplicate rows and >100 rows**: must cap at 100, skip/report bad rows, keep already-created projects on cancel, never mutate the source template — owner: Task 7.
4. **Mixed-size multi-page export** (PNG/PDF/ZIP): each page at its own dimensions, filenames unique case-insensitively, no page bleeding into another — owner: Tasks 10 + 13 (filename + per-page size tests; export smoke in Task 13 Step 5).
5. **Smart template with repeated `{{key}}` across grouped layers**: fill must replace every occurrence, leave unmatched markers visible, and leave the template definition itself unmutated — owner: Task 6 (`fillTemplateFields` purity test).

## File Structure

Created:

- `scripts/convert-canvix-templates.mjs` — build-time converter (Canvix TemplateDef → StudioTemplateDefinition) + CLI.
- `scripts/convert-canvix-templates.test.mjs` — converter mapping/degrade fixtures.
- `Real_Assests/templates/canvix-source/` — vendored Canvix collection data files + `LICENSE.canvix` (MIT notice). Data only.
- `Real_Assests/templates/convertedCanvixTemplates.ts` — generated output (committed; header "generated by scripts/convert-canvix-templates.mjs").
- `lib/templateVariants.ts` — Aurora/Ink variant transforms over `StudioLayer[]` (pure).
- `scripts/template-variants.test.mjs`
- `lib/templateFields.ts` — field extraction + `{{key}}` fill (pure).
- `scripts/template-fields.test.mjs`
- `lib/csvBulkFill.ts` — CSV parse/validate/cap (pure; UI lives in Task 7).
- `scripts/csv-bulk-fill.test.mjs`
- `lib/sizePresetTaxonomy.ts` — curated grouped preset data + types (lazy-loaded).
- `scripts/size-presets.test.mjs` — slug uniqueness, caps, safe-zone kinds.
- `lib/studioPageSize.ts` — `resolvePageSize` + mixed-page helpers (pure).
- `scripts/studio-page-size.test.mjs`
- `lib/exportFilenames.ts` — simple/structured names, ZIP-ready uniqueness (pure).
- `scripts/export-filenames.test.mjs`
- `lib/printMarks.ts` — bleed/crop-mark geometry (pure).
- `scripts/print-marks.test.mjs`
- `lib/magicResize.ts` — relayout geometry (pure).
- `scripts/magic-resize.test.mjs`
- `Real_Assests/packs/manifest.json` — asset-pack license manifest (extended per pack).
- `scripts/ingest-asset-packs.mjs` + `scripts/asset-packs.test.mjs` — pack ingestion + manifest validation.
- `scripts/slot-layers.test.mjs` — slot flag helper tests (Task 11).
- `docs/audits/canvix-doory-port-wave0.md` — Wave 0 capability inventory + converter spike report + go/no-go.
- `docs/audits/pptx-spike.md` — Task 15 spike report.

Modified:

- `Real_Assests/templates/studioTemplates.ts` — extend `StarterTemplateId` with `` `canvix-${string}` ``; assembly spreads converted templates; uniqueness guard retained/extended.
- `components/editor/StudioSideDrawers.tsx` — TemplatesDrawer: converted categories/preview/fill dialog; ProjectsDrawer organisation UI (Task 17); asset-pack entries (Task 18).
- `components/StudioEditor.tsx` — apply-template fill flow, save-as-template, export menu wiring (SVG/ZIP/filenames/print), format picker grouping, Magic Resize dialog entry.
- `lib/studioTypes.ts` — `StudioPage.width/height/unit?`; `StudioLayer.slot?`; `StudioFolder` type; project organisation fields where typed.
- `lib/studioFormats.ts` — preset taxonomy consumed here (quick 43 unchanged ids).
- `lib/studioRenderer.ts` — per-page size resolution in thumbnails/exports; optional print options on `renderStudioPagesToPdfBlob`.
- `lib/localProjects.ts` — DB v2→v3: `folders`/`versions` stores, organisation APIs.
- `lib/studioBackup.ts` — carry new optional fields through export/import (additive).
- `package.json` — add `fflate` (Task 13); add test script entry for new suites.
- `THIRD_PARTY.md` (create if absent) — license notices (Canvix MIT, ISC, CC0, OFL).

Existing interfaces consumed unchanged (verified): `saveLocalProject<T>(project: LocalProjectPayload<T>): Promise<SaveProjectReceipt>`, `readLocalProject<T>(id)`, `listLocalProjects(kind?)`, `renderStudioPageToBlob(page, pageIndex, totalPages, width, height, format='png', quality=0.94)`, `renderStudioPageToSvgBlob(page, pageIndex, totalPages, width, height)`, `renderStudioPagesToPdfBlob(pages, width, height, onProgress?)`, `renderStudioPageThumbnail(page, pageIndex, totalPages, width, height, maxSide=320)`, `exportStudioProjectJson({name, state, docMode?, formatId?})`, `parseStudioProjectJson(file)`, `TemplatesDrawer({query, activeFormat, docMode, onQueryChange, onApplyTemplate})`, `StudioTemplateDefinition{id,title,bg,accent,eyebrow,headline,headlineFont,ink,previewImage?,category?,tags?,ratio?,platforms?,docContent?,palette?,fontDependencies?,assetSources?,layers}`.

---

### Wave 0 — Audit + converter spike

#### Task 1: Capability inventory and template dedupe audit

**Files:**
- Create: `docs/audits/canvix-doory-port-wave0.md`
- Create: `scripts/studio-inventory.test.mjs`
- Test: `scripts/studio-inventory.test.mjs`

**Interfaces:**
- Consumes: `STUDIO_TEMPLATES` (185: 27 + 8 doc + 12 motion + 18 platform + 100 generated + 20 premium), `STUDIO_FORMAT_PRESETS` (43), `studioTypes.ts` `StudioLayer` fields.
- Produces: `docs/audits/canvix-doory-port-wave0.md` inventory table (per capability: present/partial/absent with `file:line` evidence) that gates Tasks 19–21; dedupe key list (`slug|title|W×H`) used by Task 5.

- [ ] **Step 1: Write the inventory assertions**

```js
test('current library counts are pinned', () => {
  assert.equal(STUDIO_TEMPLATES.length, 185);
  assert.equal(new Set(STUDIO_TEMPLATES.map(t => t.id)).size, 185);
  assert.equal(STUDIO_FORMAT_PRESETS.length, 43);
});
test('layer capabilities present today are recorded', () => {
  // fields verified during spec: textCurve, gradientFill, imageMask, filters, chart, audio, groupId
  for (const f of ['textCurve','gradientFill','imageMask','filters','chart','audio','groupId'])
    assert.ok(LAYER_FIELDS.includes(f), f);
});
```

- [ ] **Step 2: Run tests to verify they fail/pass against reality**

Run: `node --import ./scripts/ts-resolve-hooks.mjs --test scripts/studio-inventory.test.mjs`
Expected: FAIL until inventory doc + field list are extracted from source (counts must match reality; fix the test only if a count is proven wrong by source reading, and record the correction in the audit doc).

- [ ] **Step 3: Produce the audit doc**

Inventory, with evidence lines: text (curve/rich spans/lists/effects/gradients), shapes/masks/filters, animation presets (`lib/studioAnimationMath.ts`), charts (`StudioLayer.chart` usage in renderer/editor), audio field usage, fonts (`components/bgremove/DesignAssets.ts` family count), export wiring in `StudioEditor.tsx` (SVG/ZIP/PPTX/print absent confirmed), comments/share scope. End with dedupe list vs Canvix 122 slugs/categories/sizes from the spec appendix.

- [ ] **Step 4: Run tests + build**

Run: `node --import ./scripts/ts-resolve-hooks.mjs --test scripts/studio-inventory.test.mjs && npm run build`
Expected: PASS; build green (doc-only change).

- [ ] **Step 5: Commit**

```bash
git add docs/audits/canvix-doory-port-wave0.md scripts/studio-inventory.test.mjs
git commit -m "docs: Wave 0 capability inventory + dedupe audit for Canvix/Doory port"
```

#### Task 2: Converter spike (5 templates, go/no-go)

**Files:**
- Create: `scripts/convert-canvix-templates.mjs` (core functions only at spike scope)
- Create: `scripts/convert-canvix-templates.test.mjs`
- Modify: `docs/audits/canvix-doory-port-wave0.md` (append spike report)

**Interfaces:**
- Consumes: Canvix `TemplateDef {slug,name,category,width,height,accent,badge?,fields?,pages}` + element union (from vendored source, Task 3 creates the vendored tree — spike reads copies placed by this task, later promoted).
- Produces: `convertCanvixPage(page, canvas: {width,height}): { layers: StudioLayer[]; degraded: string[] }`, `convertCanvixTemplate(def): StudioTemplateDefinition`; both reused unchanged by Task 3. Coordinate rule (decided here): Canvix absolute px → StudioLayer normalized 0..1 (`xPx/width` etc.); font sizes stay absolute px scaled by `fontScale = outputWidth/def.width` if a different output width is chosen.

- [ ] **Step 1: Write failing spike tests** (fixtures: one text-only, one shapes+gradient, one image+emoji-sticker, one group, one table)

```js
test('text element maps to normalized text layer', () => {
  const { layers } = convertCanvixPage(fixtureTextPage, { width: 1080, height: 1080 });
  const t = layers.find(l => l.kind === 'text');
  assert.equal(t.text, 'SALE');
  assert.ok(Math.abs(t.x - 100/1080) < 1e-6);
});
test('table degrades to flagged placeholder, never throws', () => {
  const { layers, degraded } = convertCanvixPage(fixtureTablePage, { width: 1080, height: 1080 });
  assert.ok(layers.length >= 1);
  assert.deepEqual(degraded, ['table']);
});
```

- [ ] **Step 2: Run to verify failure**

Run: `node --import ./scripts/ts-resolve-hooks.mjs --test scripts/convert-canvix-templates.test.mjs`
Expected: FAIL (functions not defined).

- [ ] **Step 3: Implement the two functions** for the fixture element classes only (text, rect/ellipse/triangle/star/polygon, line, path, image, sticker/emoji, group→`groupId` grouping preserved when renderer supports it, else flattened with layers kept addressable). Degrade list for: table, frame, chart, embed, audio, video, plugin.

- [ ] **Step 4: Visual diff + go/no-go**

Render the 5 converted templates via the Studio renderer to PNG (dev harness page or the existing thumbnail path) and diff against Canvix renders/screenshots; append report + decision (flatten-vs-group, font substitution list, degrade rules) to the Wave 0 doc. Run tests + `npm run build`. Expected: PASS; report contains explicit GO or NO-GO with reasons. **Gate: no-go stops Waves 1–2 until re-spec.**

- [ ] **Step 5: Commit**

```bash
git add scripts/convert-canvix-templates.mjs scripts/convert-canvix-templates.test.mjs docs/audits/canvix-doory-port-wave0.md
git commit -m "feat: template converter spike with visual diff report (Wave 0 go/no-go)"
```

### Wave 1 — Templates

#### Task 3: Converter full run + vendored Canvix source

**Files:**
- Create: `Real_Assests/templates/canvix-source/*` (8 collection files vendored as data + `LICENSE.canvix` with MIT text)
- Create: `Real_Assests/templates/convertedCanvixTemplates.ts` (generated)
- Modify: `scripts/convert-canvix-templates.mjs`, `scripts/convert-canvix-templates.test.mjs`
- Create: `THIRD_PARTY.md`

**Interfaces:**
- Produces: `CONVERTED_CANVIX_TEMPLATES: StudioTemplateDefinition[]` (122 base, ids `canvix-<slug>`, category from Canvix category, `palette` from accent/palette fields, `fontDependencies` collected); CLI `node scripts/convert-canvix-templates.mjs` regenerates the output deterministically.

- [ ] **Step 1: Extend tests** — all 19 Canvix element kinds covered by fixtures; assert 122 outputs, unique ids, every output layer normalized within [0,1] (allow ±0.02 bleed), degraded kinds reported per template in a manifest comment.

- [ ] **Step 2: Run to verify failure** (new kind fixtures fail).

- [ ] **Step 3: Vendor + implement** — copy collection data verbatim (no edits besides header license comment), generalize converter from Task 2, generate output. Add `THIRD_PARTY.md` entries: Canvix MIT (© 2026 Ashiq Hussain Mir), Google Fonts OFL note.

- [ ] **Step 4: Run tests + build.** Expected: PASS, 122 templates, build green; bundle delta recorded in commit body.

- [ ] **Step 5: Commit**

```bash
git add scripts/convert-canvix-templates.mjs scripts/convert-canvix-templates.test.mjs Real_Assests/templates/canvix-source Real_Assests/templates/convertedCanvixTemplates.ts THIRD_PARTY.md
git commit -m "feat: convert Canvix 122-template library to Studio format (MIT)"
```

#### Task 4: Aurora/Ink variant generator (pure)

**Files:**
- Create: `lib/templateVariants.ts`, `scripts/template-variants.test.mjs`

**Interfaces:**
- Produces: `applyAuroraVariant(layers: StudioLayer[]): StudioLayer[]`, `applyInkVariant(layers: StudioLayer[], fontMap: Record<string,string>): StudioLayer[]`, `withTemplateVariants<T extends {layers: StudioLayer[]}>(templates: T[]): T[]` (2 variants per base, slugs `<id>-aurora` / `<id>-ink` via id suffix at the template level in Task 5). Pure: inputs never mutated; white/black near-monochrome colors unchanged by Aurora.

- [ ] **Step 1: Write failing tests** — hue rotation on a pure red text color; near-white unchanged; font swap only for mapped families; input object identity unchanged (deep freeze input in test).

- [ ] **Step 2: Run to verify failure.**

- [ ] **Step 3: Implement** — hex↔HSL helpers inside the module; walk layer color fields (`color`, `gradientFill` stops, `strokeColor`, `bgPill`, table fills if present); Ink swaps `fontFamily` via map only.

- [ ] **Step 4: Run tests + build.** PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/templateVariants.ts scripts/template-variants.test.mjs
git commit -m "feat: Aurora/Ink template variant generator (pure)"
```

#### Task 5: Templates drawer integration

**Files:**
- Modify: `Real_Assests/templates/studioTemplates.ts` (assembly + `` `canvix-${string}` `` in `StarterTemplateId` + uniqueness guard extended to converted ids minus dedupe list from Task 1)
- Modify: `components/editor/StudioSideDrawers.tsx` (`TemplatesDrawer`)
- Modify: `components/StudioEditor.tsx` (apply handler unchanged signature; degraded-element notice)

**Interfaces:**
- Consumes: `CONVERTED_CANVIX_TEMPLATES`, `withTemplateVariants`, `renderStudioPageThumbnail` for previews.
- Produces: drawer sections by category (social/print/document/presentation/thumbnail/logo + existing), preview modal, Apply → new project/pages exactly as existing templates; converted templates with `degraded` entries show a non-blocking "simplified elements" notice.

- [ ] **Step 1: Write failing tests** — assembly test: total unique ids = 185 + converted-not-duplicate; converted template with degraded table element still resolves to layers (Review Focus #2).

- [ ] **Step 2: Run to verify failure.**

- [ ] **Step 3: Implement** — extend id union + assembly (variants appended via Task 4 at module load, not stored); drawer category chips include converted categories; lazy thumbnails via existing thumbnail renderer; keep existing 185 untouched.

- [ ] **Step 4: Run tests + `npm run build`.** PASS. Manual check: open one converted template per category, edit text, export PNG.

- [ ] **Step 5: Commit**

```bash
git add Real_Assests/templates/studioTemplates.ts components/editor/StudioSideDrawers.tsx components/StudioEditor.tsx
git commit -m "feat: Canvix templates + variants in Templates drawer"
```

#### Task 6: Smart template fields + fill dialog

**Files:**
- Create: `lib/templateFields.ts`, `scripts/template-fields.test.mjs`
- Modify: `components/editor/StudioSideDrawers.tsx`, `components/StudioEditor.tsx`

**Interfaces:**
- Produces: `extractTemplateFields(layers: StudioLayer[]): TemplateField[]` (`{key,label,example?}[]`, order-stable, deduped by key), `fillTemplateFields(layers: StudioLayer[], values: Record<string,string>): StudioLayer[]`. Field labels/examples come from the template definition's `fields` when present (converted smart templates carry them through Task 3), else key-derived.

- [ ] **Step 1: Write failing tests** — repeated `{{name}}` in two layers + one inside a grouped layer all replaced; unknown key left visible; missing value leaves marker; frozen input unmutated (Review Focus #5).

- [ ] **Step 2: Run to verify failure.**

- [ ] **Step 3: Implement** pure module (deep-clone layers, replace in `text` and table cell strings) + fill dialog (fields form with example placeholders, Apply → filled copy as new project; template definition never written back).

- [ ] **Step 4: Run tests + build.** PASS. Manual: fill a converted certificate template, verify all markers replaced.

- [ ] **Step 5: Commit**

```bash
git add lib/templateFields.ts scripts/template-fields.test.mjs components/editor/StudioSideDrawers.tsx components/StudioEditor.tsx
git commit -m "feat: smart template {{fields}} extraction, fill dialog"
```

#### Task 7: CSV bulk fill (≤100) + save-as-template

**Files:**
- Create: `lib/csvBulkFill.ts`, `scripts/csv-bulk-fill.test.mjs`
- Modify: `lib/localProjects.ts` (user-template kind via existing `LocalProjectKind` — exact kind string set by Task 1 inventory; add `'user-template'` if absent)
- Modify: `components/editor/StudioSideDrawers.tsx`, `components/StudioEditor.tsx`

**Interfaces:**
- Produces: `parseBulkCsv(text: string, fields: TemplateField[], cap = 100): { rows: Record<string,string>[]; errors: {row:number; message:string}[]; truncated: boolean }`, `bulkFillProjects(template, rows, save: (p)=>Promise<unknown>, onProgress?): Promise<{created:number; failed:{row,message}[]}>` (created via `saveLocalProject`); `saveAsUserTemplate(name, state)` / `listUserTemplates()` helpers in `lib/localProjects.ts` storing page JSON under the user-template kind (Small: page snapshots only, assets referenced by upload ids as today).

- [ ] **Step 1: Write failing tests** — 150-row CSV → `rows.length === 100`, `truncated === true`; blank/duplicate-header rows → per-row errors, valid rows kept; cancel after 3 created → 3 projects exist, result reports `cancelled` (Review Focus #3).

- [ ] **Step 2: Run to verify failure.**

- [ ] **Step 3: Implement** — CSV parser (quoted fields, CRLF), header must provide every field key else hard error listing missing keys; sequential save with progress callback + cancel flag; Projects drawer gains "Bulk fill from CSV" entry on smart templates and "Save as template" in the editor File menu.

- [ ] **Step 4: Run tests + build.** PASS. Manual: 3-row certificate CSV → 3 projects open correctly.

- [ ] **Step 5: Commit**

```bash
git add lib/csvBulkFill.ts scripts/csv-bulk-fill.test.mjs lib/localProjects.ts components/editor/StudioSideDrawers.tsx components/StudioEditor.tsx
git commit -m "feat: CSV bulk fill (100-row cap) + save-as-template"
```

### Wave 2 — Formats + page model

#### Task 8: Curated size-preset taxonomy data

**Files:**
- Create: `lib/sizePresetTaxonomy.ts`, `scripts/size-presets.test.mjs`
- Modify: `lib/studioFormats.ts` (re-export/consume; existing 43 ids unchanged)

**Interfaces:**
- Produces: `SIZE_PRESET_GROUPS: { slug: string; label: string; presets: StudioFormatPreset[] }[]` (~300–500 curated across: presentations, paper, cards, flyers/posters, photo/passport, documents, books, video/screens, UI, web/email, merch, logos, social-extended, ads, stores, calls), each preset `{id,title,shortTitle?,platform,category,width,height,ratio,description,colors,badge,featured?,safeZone?,docMode?}` with `id` unique and disjoint from the 43. Sources rebuilt from Doory's cited-source list concept (facts of standard sizes) — **no copied JSON**.

- [ ] **Step 1: Write failing tests** — unique ids across taxonomy ∪ 43; every preset within 64–8192 and ≤24 MP; `safeZone` ∈ existing `StudioSafeZoneKind` set; ratio string matches W×H within rounding.

- [ ] **Step 2: Run to verify failure.**

- [ ] **Step 3: Implement data** — grouped arrays in the module (data-only file, lazy `import()` from the picker in Task 9); mark ≤10 `featured`. Document source basis in a header comment (standard platform/paper specs).

- [ ] **Step 4: Run tests + build.** PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/sizePresetTaxonomy.ts lib/studioFormats.ts scripts/size-presets.test.mjs
git commit -m "feat: curated grouped size-preset taxonomy (~300-500)"
```

#### Task 9: Grouped format picker UI

**Files:**
- Modify: `components/CreateHub.tsx`, `components/StudioEditor.tsx` (format picker), `lib/studioFormats.ts` if a grouping helper is needed

**Interfaces:**
- Consumes: `SIZE_PRESET_GROUPS`, existing `STUDIO_FORMAT_PRESETS` (quick row unchanged), `buildStudioEditorUrlParams`/`findStudioFormatById` (existing).
- Produces: grouped picker (quick chips first, then collapsible groups with search); selecting any preset behaves exactly like today's 43 (URL params, `docMode:'auto'` where set).

- [ ] **Step 1: Write failing test** — pure helper test if grouping/search is extracted (`filterPresetGroups(query)` in `lib/studioFormats.ts`): query matches label/id/tags; empty query returns quick group first.

- [ ] **Step 2: Run to verify failure.**

- [ ] **Step 3: Implement** — picker UI only; taxonomy module loaded via `dynamic`/`import()` so the 43-preset first paint is unchanged.

- [ ] **Step 4: Run tests + build.** PASS. Manual: pick a passport-size and a merch preset → editor opens at correct dims.

- [ ] **Step 5: Commit**

```bash
git add components/CreateHub.tsx components/StudioEditor.tsx lib/studioFormats.ts
git commit -m "feat: grouped size-preset picker (quick set preserved)"
```

#### Task 10: Per-page sizes + migration

**Files:**
- Create: `lib/studioPageSize.ts`, `scripts/studio-page-size.test.mjs`
- Modify: `lib/studioTypes.ts` (`StudioPage.width?/height?/unit?`), `lib/studioRenderer.ts`, `lib/studioBackup.ts`, `components/StudioEditor.tsx`, `components/editor/StageCanvas.tsx`

**Interfaces:**
- Produces: `resolvePageSize(page: StudioPage, project: {width:number;height:number}): {width:number;height:number}` (page override else project), `validatePageSize(size): boolean` (64–8192, ≤24 MP). Renderer rule: `renderStudioPageToCanvas/ToBlob/ToSvgBlob`, thumbnails, PDF/GIF/video exports call `resolvePageSize` per page; project width/height remain the default for new pages. Backup format gains optional per-page fields (old files parse unchanged).

- [ ] **Step 1: Write failing tests** — page without override resolves to project size; override wins; 9000px and 30MP sizes rejected; mixed pages serialize/deserialize via backup JSON round-trip.

- [ ] **Step 2: Run to verify failure.**

- [ ] **Step 3: Implement** — types, resolver, renderer/export call sites, page-size UI (current-page size popover in PageBar area + "apply to all pages"), additive backup fields.

- [ ] **Step 4: Run tests + build.** PASS. Manual: 3-page doc, resize page 2 to story size, export PDF → page 2 at story dims (Review Focus #1/#4 partial).

- [ ] **Step 5: Commit**

```bash
git add lib/studioPageSize.ts scripts/studio-page-size.test.mjs lib/studioTypes.ts lib/studioRenderer.ts lib/studioBackup.ts components/StudioEditor.tsx components/editor/StageCanvas.tsx
git commit -m "feat: per-page sizes with additive migration"
```

#### Task 11: Placeholder photo slots

**Files:**
- Modify: `lib/studioTypes.ts` (`StudioLayer.slot?: { fit: 'cover'|'contain'; placeholderSrc?: string }`)
- Modify: `lib/studioRenderer.ts` (slot layers render `src` if present else placeholder/rendered frame), `components/editor/ElementsDrawer.tsx` (insert slot w/ preset frames), `components/StudioEditor.tsx` (replace/reset actions)
- Test: `scripts/slot-layers.test.mjs` (pure flag helpers `isSlotLayer`, `resetSlotLayer` in `lib/studioTypes.ts`)

- [ ] **Step 1: Write failing tests** — `resetSlotLayer` returns copy with `src` cleared, frame/fit kept, input unmutated; slot with no src still has dims for hit-testing helpers.

- [ ] **Step 2: Run to verify failure.**

- [ ] **Step 3: Implement** — flag + helpers, renderer branch, Elements insert ("Photo slot" frames from existing frame presets), inspector actions (Replace photo / Reset to placeholder) reusing upload flow; converted Canvix frame elements map to slots where Task 3 flagged them (only if spike showed frame fidelity — else skip mapping, slots are net-new UI).

- [ ] **Step 4: Run tests + build.** PASS. Manual: insert slot → add photo → replace → reset.

- [ ] **Step 5: Commit**

```bash
git add lib/studioTypes.ts lib/studioRenderer.ts components/editor/ElementsDrawer.tsx components/StudioEditor.tsx scripts/slot-layers.test.mjs
git commit -m "feat: placeholder photo slots (frame stays, photo swaps)"
```

### Wave 3 — Export/print

#### Task 12: SVG export in menu + export quality/transparency audit wiring

**Files:**
- Modify: `components/StudioEditor.tsx` (export menu), `lib/studioRenderer.ts` (only if audit finds gaps)
- Test: extend `scripts/studio-inventory.test.mjs` export-wiring assertions

**Interfaces:**
- Consumes: `renderStudioPageToSvgBlob(page, pageIndex, totalPages, width, height): Promise<Blob>` (existing).
- Produces: per-page / all-pages SVG downloads following the same naming as Task 13; audit note in Wave 0 doc updated: which formats already support transparency/quality (PNG via `renderStudioPageToBlob(..., 'png', quality)`, WebP) vs gaps closed here (menu entries + quality presets Low 0.6 / Balanced 0.8 / Best 0.94 mirrored in dialog, size estimate text).

- [ ] **Step 1: Write failing test** — inventory test asserts SVG handler referenced from StudioEditor export menu (source assertion, same style as Task 1).

- [ ] **Step 2: Run to verify failure.**

- [ ] **Step 3: Implement** menu wiring + quality preset state (no renderer changes unless audit proved one; if so, smallest change + test).

- [ ] **Step 4: Run tests + build.** PASS. Manual: export SVG of a text+shape page, open in browser, text renders.

- [ ] **Step 5: Commit**

```bash
git add components/StudioEditor.tsx lib/studioRenderer.ts scripts/studio-inventory.test.mjs
git commit -m "feat: SVG export wired into Studio export menu"
```

#### Task 13: Export filenames + multi-page ZIP

**Files:**
- Create: `lib/exportFilenames.ts`, `scripts/export-filenames.test.mjs`
- Modify: `package.json` (add `fflate`), `components/StudioEditor.tsx`

**Interfaces:**
- Produces: `simpleExportStem(title: string): string` (sanitized, Windows-reserved-name-safe, truncated), `structuredExportName({title, platform?, preset?, width, height, pageIndex?, totalPages?, ext, timestamp?}): string`, `uniqueExportNames(names: string[]): string[]` (case-insensitive dedupe with ` (2)` suffixes), `zipExportFiles(files: {name:string; blob:Blob}[]): Promise<Blob>` (fflate). Defaults: simple style, no timestamp (plan choice; settings toggle only if UI space allows).

- [ ] **Step 1: Write failing tests** — reserved names (`CON`, `aux.txt`) sanitized; two pages same title → unique names; structured name exact string for a fixed input; ZIP contains N entries with those names (fflate unzip in test via existing dep after install step — test written after Step 3a).

- [ ] **Step 2: Run to verify failure.**

- [ ] **Step 3a: Add dep** `npm i fflate` (MIT). **Step 3b: Implement** module + wire "Download all pages (.zip)" for PNG/PDF/SVG paths in StudioEditor.

- [ ] **Step 4: Run tests + build.** PASS. Manual: 3-page mixed-size export → ZIP entries unique, sizes per page (Review Focus #4).

- [ ] **Step 5: Commit**

```bash
git add lib/exportFilenames.ts scripts/export-filenames.test.mjs package.json package-lock.json components/StudioEditor.tsx
git commit -m "feat: export filenames (simple/structured) + multi-page ZIP"
```

#### Task 14: Print PDF bleed + crop marks (browser)

**Files:**
- Create: `lib/printMarks.ts`, `scripts/print-marks.test.mjs`
- Modify: `lib/studioRenderer.ts` (`renderStudioPagesToPdfBlob(pages, width, height, onProgress?, options?: { bleedPx?: number; cropMarks?: boolean })`)
- Modify: `components/StudioEditor.tsx` (export dialog print options)

**Interfaces:**
- Produces: `cropMarkSegments(page: {width,height}, bleedPx: number, markLenPx: number, offsetPx: number): {x1,y1,x2,y2}[]` (pure geometry, 8 marks), `pdfTrimBox(widthPx,heightPx,bleedPx,dpi=300): {trim:[number,number,number,number]; bleed:[...]}` in points. Default print profile: bleed 3mm at working DPI, marks offset beyond bleed. No CMYK (RGB only — UI copy says so).

- [ ] **Step 1: Write failing tests** — segment endpoints for a fixed rect; TrimBox/BleedBox math at 300dpi for A4; marks=false → no segments drawn (options pass-through).

- [ ] **Step 2: Run to verify failure.**

- [ ] **Step 3: Implement** — pure geometry + renderer options (background extended by bleed, marks stroked on the PDF page, TrimBox set, MediaBox = bleed box); dialog adds "Print PDF (bleed + crop marks)" choice distinct from screen PDF.

- [ ] **Step 4: Run tests + build.** PASS. Manual: export A4 print PDF, inspect TrimBox in a PDF reader/preflight by eye.

- [ ] **Step 5: Commit**

```bash
git add lib/printMarks.ts scripts/print-marks.test.mjs lib/studioRenderer.ts components/StudioEditor.tsx
git commit -m "feat: print PDF with bleed, crop marks, TrimBox"
```

#### Task 15: PPTX spike (go/no-go report, no ship)

**Files:**
- Create: `docs/audits/pptx-spike.md`
- Create (throwaway prototype, not shipped): `scripts/pptx-spike/` (deleted or moved under the audit dir before commit if useless)

**Interfaces:**
- Produces: fidelity report answering: can a zero-dependency OOXML writer (Canvix approach: native text/shapes/images + notes slides, PNG fallback for chart/table/curve/plugin) cover ≥90% of a 5-template sample incl. one converted Canvix deck, with LibreOffice conversion + pixel spot-checks passing?

- [ ] **Step 1: Prototype** the writer against the sample; convert output with LibreOffice headless (if available in dev env) and screenshot-compare 3 slides.

- [ ] **Step 2: Write report** with GO (→ separate follow-up plan) or NO-GO (drop PPTX from roadmap) recommendation, effort estimate, and license check (zero-dep constraint kept).

- [ ] **Step 3: Commit report only** (prototype deleted unless GO): `git commit -m "docs: PPTX spike fidelity report + go/no-go"`.

### Wave 4 — Projects + assets/audio

#### Task 16: IndexedDB v3 — folders, star, trash, versions

**Files:**
- Modify: `lib/localProjects.ts` (`DB_NAME='pixelify-local-projects'`, `DB_VERSION 2→3`; stores `projects`, `assets` existing + `folders`, `versions` new; `onupgradeneeded` additive)
- Create: `scripts/local-projects-migration.test.mjs` (pure `migrateProjectRecord` extracted in this task)

**Interfaces:**
- Produces: types `StudioFolder {id,name,parentId?:string,createdAt,updatedAt}`; record fields (all optional in storage, defaulted on read): `folderId?: string|null`, `starred?: boolean`, `trashedAt?: number|null`; functions: `migrateProjectRecord(rec): rec` (pure, exported for tests), `listFolders()`, `createFolder(name, parentId?)`, `renameFolder(id,name)`, `deleteFolder(id)` (unfiles projects, never deletes them), `moveProjectToFolder(id, folderId|null)`, `setProjectStarred(id, starred)`, `trashProject(id)`, `restoreProject(id)`, `purgeProject(id)`, `listVersions(projectId)`, `saveVersion(projectId, label, stateJson)`, `deleteVersion(id)`. Version cap: 30/design, auto-prune oldest auto (manual kept) — prune logic pure-tested via `pruneVersions(versions, cap=30)`.

- [ ] **Step 1: Write failing tests** — v2 record → migrated record gains defaults, layers byte-identical (Review Focus #1); `pruneVersions` keeps 30 with manuals preserved; `deleteFolder` semantics at pure level (projects' `folderId` → null).

- [ ] **Step 2: Run to verify failure.**

- [ ] **Step 3: Implement** — `openDb` upgrade path (create stores if absent; never delete existing stores), all APIs above on existing transactions style; `listLocalProjects` gains optional filter param (folder/starred/trashed) without breaking current callers.

- [ ] **Step 4: Run tests + build.** PASS. Manual browser migration check: seed a v2 project (current build), upgrade, open — identical render; backup JSON round-trip still works.

- [ ] **Step 5: Commit**

```bash
git add lib/localProjects.ts scripts/local-projects-migration.test.mjs
git commit -m "feat: IndexedDB v3 folders/star/trash/versions storage"
```

#### Task 17: Projects drawer organisation UI

**Files:**
- Modify: `components/editor/StudioSideDrawers.tsx` (`ProjectsDrawer`), `components/StudioEditor.tsx` (version history entry, save-on-change auto-version hook at most every 10 min while dirty — reuse existing autosave cadence)
- Test: covered by Task 16 pure tests + manual checklist (no UI test harness in repo)

**Interfaces:**
- Consumes: Task 16 APIs. Produces: folder chips with counts + create/rename/delete, Starred filter, Trash section (restore / delete forever / auto-purge ≥30d on list), bulk select (move/delete/star visible set), Version history dialog (labelled snapshots, restore = creates new current state via `saveLocalProject`, old state auto-versioned first).

- [ ] **Step 1: Manual verification script written into the task PR** (checklist in commit body): create folder → move project → trash → restore → star filter → save version → edit → restore version → export JSON.

- [ ] **Step 2: Implement UI** (drawer-only changes; no StudioEditor surgery beyond menu/dialog mounts).

- [ ] **Step 3: `npm run build`** green; checklist executed and pasted.

- [ ] **Step 4: Commit**

```bash
git add components/editor/StudioSideDrawers.tsx components/StudioEditor.tsx
git commit -m "feat: project organisation UI (folders/star/trash/versions)"
```

#### Task 18: Asset packs ingestion (Canvix MIT/ISC + Doory CC0) + audio library

**Files:**
- Create: `Real_Assests/packs/manifest.json` (+ per-pack data modules generated/added under `Real_Assests/packs/`)
- Modify: `Real_Assests/asset-manifest.json` (existing manifest gains pack entries), `components/editor/ElementsDrawer.tsx` (+ sticker/illustration/audio sections if not present per Task 1), `THIRD_PARTY.md`

**Interfaces:**
- Produces: manifest entries `{id, name, kind, license: {spdx, holder?}, source, files}` for: Canvix stickers (137, MIT), illustrations (48, MIT), lucide icon subset only where not already covered by the existing icon sync — dedupe against Task 1 inventory, add only missing packs; Doory CC0 generated shapes/graphics **outputs** (CC0, from repo data/generators output — AAL code exclusion applies to generator code, outputs are CC0; if provenance is ambiguous in a file, skip that file); audio: Canvix 16 CC0 SFX wavs + Doory 112 CC0 ogg tracks as data files with `audio_library`-style manifest (peaks/duration computed at ingest script time). No stock, no brand logos, no Freesound.

- [ ] **Step 1: Write manifest validation test** (`scripts/asset-packs.test.mjs`): every pack entry has SPDX; every referenced file exists; no pack lacks license; total added bytes reported.

- [ ] **Step 2: Run to verify failure** (manifest absent).

- [ ] **Step 3: Ingest** via script `scripts/ingest-asset-packs.mjs` (committed, rerunnable): copies/converts listed sources, writes manifest + drawer data modules; update `THIRD_PARTY.md` (Canvix MIT/AShIQ notice, lucide ISC, CC0 dedications).

- [ ] **Step 4: Run tests + build.** PASS; drawer shows packs; audio plays in preview path already used by animation export (or Step 3 documents why playback wiring is Task 19-scope if absent).

- [ ] **Step 5: Commit**

```bash
git add Real_Assests/packs Real_Assests/asset-manifest.json scripts/ingest-asset-packs.mjs scripts/asset-packs.test.mjs THIRD_PARTY.md components/editor/ElementsDrawer.tsx
git commit -m "feat: MIT/CC0 asset packs + CC0 audio library with manifests"
```

### Wave 5 — Editor depth + AI-in-canvas (audit-gated)

Wave 5 tasks are committed only for the gaps Task 1 proves. Each task below states its entry criterion; skip tasks whose criterion fails. Re-plan Wave 5 in detail after Wave 0 if the inventory contradicts assumptions.

#### Task 19: Magic Resize (pure geometry + dialog)

**Files:**
- Create: `lib/magicResize.ts`, `scripts/magic-resize.test.mjs`
- Modify: `components/StudioEditor.tsx` (Resize entry/dialog)

**Entry criterion:** none (spec-committed). Note normalized layers make positions scale-free; font sizes and stroke widths scale by `min(toW/fromW, toH/fromH)` clamp — spike decision in Task 2 report may refine.

**Interfaces:**
- Produces: `relayoutPages(pages: StudioPage[], from: {width,height}, to: {width,height}): StudioPage[]` (pure; scales `fontSize`, `strokeWidth`, `borderRadius`, mask sizes, table cell padding if present; `x/y/w/h` unchanged for full-bleed layers, re-centered for fixed-size layers per Task 2 rule), `MAGIC_RESIZE_PRESETS` (12 channel presets from spec evidence: story/reels/post/A4/poster/business-card… full list in task test).

- [ ] **Step 1: Write failing tests** — 1080×1080 → 1080×1920 keeps layers in bounds, headline font scales by expected factor, full-bleed background still covers.

- [ ] **Step 2: Run to verify failure.** **Step 3: Implement** pure module + dialog (resize-in-place / copy-and-resize via `saveLocalProject` copy). **Step 4: Tests + build; manual visual check on 2 templates.** **Step 5: Commit** `feat: Magic Resize relayout (copy or in-place)`.

#### Task 20: Brush-eraser UX over existing object remover

**Files:**
- Modify: `components/editor/PixelEraserPanel.tsx` / object-remover handoff in `components/StudioEditor.tsx` (exact seam from Task 1 inventory)
- Test: manual checklist + existing model-parts tests still green (`npm run test:model-parts`)

**Entry criterion:** Task 1 confirms the in-editor handoff to the object-remover tool exists (Apps drawer AI Studio already lists object-remover handoff — verified in spec). If the handoff API differs, first task step is a 1-page seam note appended to the Wave 0 doc, then UI proceeds.

**Interfaces:**
- Produces: brush ROI painting on the selected image layer (`eraseMaskSrc` field already on `StudioLayer`) → existing object-removal run → result replaces layer `src` with undo snapshot, mask cleared. No new model, no new worker.

- [ ] **Step 1:** Seam note + failing manual checklist (brush strokes recorded at 0..1 coords; oversized brush clamps).
- [ ] **Step 2: Implement** brush overlay + mask compositing (canvas 2D only).
- [ ] **Step 3: `npm run build` + `npm run test:model-parts`** green; run object removal on a portrait test image via checklist.
- [ ] **Step 4: Commit** `feat: brush-eraser ROI flow over existing object remover`.

#### Task 21: Conditional editor-depth batch (only proven gaps)

**Entry criteria (from Task 1 inventory, pick the failing rows only):**
- (a) Image masks: if `imageMask` renderer support is absent/incomplete → mask shape presets (circle/rounded/triangle/diamond/hexagon/star/heart/blob/arch beyond current) on image layers.
- (b) Filter gallery: if `filters` presets beyond current set are missing → preset list (grayscale/warm/cool/vintage/blur/sharpen/vignette + intensity) with thumbnails via existing renderer.
- (c) Curved text: `textCurve` field exists — only if renderer/editor parity is missing, wire the control (do not reimplement).
- (d) Charts: if `chart` field has no editor → static-insert charts (bar/line/pie/donut sample SVG, recoloured) before any live-data chart; live chart element only with a new design note.
- (e) Font catalog: expand data-only OFL family list in `DesignAssets` (license per family recorded), on-demand loading unchanged.

- [ ] **Step 1:** For each selected sub-item: failing pure test where logic is pure (mask geometry, filter spec), else manual visual checklist written before coding.
- [ ] **Step 2:** Implement selected items only, smallest diffs, existing drawer patterns.
- [ ] **Step 3:** `npm run build` + relevant suites green; visual checks pasted.
- [ ] **Step 4: Commit per sub-item** (`feat: image mask presets`, etc.) so selection stays reviewable.

## Self-Review Notes (author, pre-handoff)

- Spec coverage: Waves 0–5 map 1:1 to Tasks 1–21; Deferred items (collab, MCP/agent, accounts/cloud, plugins, CMYK, stock, design-translate, beat-sync, server export, booklet) have no tasks — by spec design. PPTX = Task 15 spike. Bulk-fill = Task 7 (100). AAL exclusion enforced in Tasks 8/18 + Global Constraints. Local-only stock enforced by absence + Task 18 scope.
- Type consistency: `StarterTemplateId` extension (Task 5), `StudioPage` optional fields (Task 10), `resolvePageSize` (Tasks 10/13/14), `migrateProjectRecord`/`pruneVersions` (Task 16), renderer option param position (Task 14) are used consistently downstream; `saveLocalProject`/`readLocalProject` signatures unchanged throughout.
- Review Focus coverage: #1→Task 16 test, #2→Tasks 3+5, #3→Task 7, #4→Tasks 10+13, #5→Task 6.
- Known plan risks stated in-spec: converter fidelity (Wave 0 gate), renderer coupling (export matrix checks in Tasks 12–14), bundle growth (lazy taxonomy Task 9, runtime variants Task 5), monolith growth (drawer-scoped tasks preferred).
