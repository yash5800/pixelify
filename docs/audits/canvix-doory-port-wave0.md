# Wave 0 — Capability inventory + template dedupe audit (Canvix/Doory port)

Date: 2026-12-13 · Baseline: detached HEAD `aee6af5` (worktree `canvix-doory-port`)
Method: static source reading of Pixelify (this repo) + read-only reference
clones at `/tmp/opencode/research/canvix` and `/tmp/opencode/research/doory`.
No AAL material was copied into Pixelify by this task (audit only).
Authority: `docs/superpowers/specs/2026-12-13-pixelify-canvix-doory-port-design.md`
("Pixelify current state" + gap matrix). Where that spec or the Task 1 brief
disagrees with current source, the correction is recorded in §2 and the
source evidence is cited.

Verification test: `scripts/studio-inventory.test.mjs` pins the two counts
and the seven brief-listed `StudioLayer` fields (extracted from
`lib/studioTypes.ts` source, since `StudioLayer` is a compile-time interface
with no runtime export). Run:
`node --import ./scripts/ts-resolve-hooks.mjs --test scripts/studio-inventory.test.mjs`

## 1. Pinned counts (verified)

| Library | Expected (brief/spec) | Verified by source reading + test | Evidence |
|---|---|---|---|
| `STUDIO_TEMPLATES` | 185 | **185** | `Real_Assests/templates/studioTemplates.ts:775` (assembly), `:790-792` (unique-id + premium=20 guard) |
| — 27 in-file starters | 27 | **27** (= 185 − 8 − 12 − 18 − 100 − 20) | `studioTemplates.ts:168` `BASE_STUDIO_TEMPLATES`, spread at `:732-736` |
| — 8 doc templates | 8 | **8** | `Real_Assests/templates/docTemplates.ts` (`DOC_TEMPLATES.length === 8` at runtime) |
| — 12 motion templates | 12 | **12** | `Real_Assests/templates/motionTemplates.ts` |
| — 18 platform templates | 18 | **18** | `Real_Assests/templates/platformTemplates.ts` |
| — 100 generated (open-source set) | 100 | **100** | `Real_Assests/templates/openSourceTemplateSet.ts:343`, guard `:385` (`length !== 100` throws) |
| — 20 premium pilot | 20 | **20** | `Real_Assests/templates/premiumPilot.ts`, guard in `studioTemplates.ts:790` |
| Unique template ids | 185 | **185** (test asserts `Set` size) | `studio-inventory.test.mjs` |
| `STUDIO_FORMAT_PRESETS` | 43 | **43** | `lib/studioFormats.ts:67` |

Template breakdown was re-derived at runtime (Node import of the five
sub-libraries): doc 8, motion 12, platform 18, opensource 100, premium 20,
remainder 27 starters — total 185. **No count correction is needed.**

Format presets (43) by category: social 33, presentation 3, docs-resume 3,
photo 2, print 2 (`lib/studioFormats.ts:15-20` category type; counts by
runtime tally). By platform: instagram 6, facebook 6, linkedin 6,
youtube 5, x 4, pinterest 4, presentation 3, whatsapp 2, resume 2,
photo 2, print 2, docs 1 (`lib/studioFormats.ts:1-13`). Safe-zone kinds:
`youtube-banner`, `story-ui`, `circle-avatar`, `cover-avatar-left`,
`facebook-cover` (`lib/studioFormats.ts:22-27`). Scale caps: side ≤ 8192px,
≤ 24 MP (`lib/studioFormats.ts:49-50`).

Pixelify template ratios (runtime tally over the 185): `1:1` ×122,
`16:9` ×19, `4:5` ×10, `9:16` ×10, `doc` ×9, `A4` ×5, `2:3` ×3,
`940:788` ×2, `851:315` ×2, `4:1` ×2, `3:1` ×1. Ratio type:
`Real_Assests/templates/studioTemplates.ts:53`; `getTemplateAspectRatio`
at `:801-809` (`A4` → 2480×3508, `doc` → 816×1056, else `W:H` parse).
Note: 122 of 185 templates are square — heavily concentrated vs Canvix
(see §5).

Layer-kind usage across all 185 templates' layers (runtime tally,
1264 layers total): text 809, rect 237, circle 104, image 73,
element 22, line 19, **table 0**. Field usage in templates: `animation`
45 layers, `glow` 132, `chart` 2, `audio` 1; `textCurve`, `gradientFill`,
`imageMask`, `filters`, `groupId` are **not used by any shipped template**
(count 0) although the editor/renderer support them (see §3).

## 2. Corrections to spec/brief assertions

1. **Counts stand.** 185 templates / 43 presets are correct as written in
   both the brief and the spec; the inventory test passed on first run
   against reality (no RED failure to fix — see task report). No correction.
2. **SVG export IS wired in the UI** — contrary to the brief Step 3
   parenthetical "(SVG/ZIP/PPTX/print absent confirmed)" and to the spec's
   implication at `docs/superpowers/specs/2026-12-13-pixelify-canvix-doory-port-design.md:372-373`
   that only the renderer blob exists unwired. Evidence: export format union
   includes `'svg'` at `components/StudioEditor.tsx:2234` and
   `components/editor/EditorTopBar.tsx:52`; menu entry
   "SVG · Editable vectors" at `components/editor/EditorTopBar.tsx:585`;
   handler calls `renderStudioPageToSvgBlob` at
   `components/StudioEditor.tsx:2276-2277`; renderer implementation at
   `lib/studioRenderer.ts:826` (returns `image/svg+xml` blob at `:1030`).
   **ZIP, PPTX and print bleed/crop remain genuinely absent** (zero hits for
   ZIP/fflate/JSZip/PPTX/TrimBox in `components/`, `lib/`, `app/`; "bleed"
   hits are unrelated BG-removal padding / CSS comments). Wave 3 scope
   therefore shrinks: SVG-in-UI is done; do not re-spec it.
3. **Charts are not "table layer only"** (spec gap matrix,
   `…design.md:392`). A static chart-insert system already exists
   (§3, Charts row). The honest gap is *live-data editing*, not existence.
4. **Audio exists as a visual motif only**, not as a playable track
   (§3, Audio row) — neither "present" as in Canvix/Doory nor fully absent.

## 3. Capability inventory

Status key: **present** = implemented end-to-end (model + renderer +
editor path); **partial** = model/renderer exist but editor surface or
fidelity is limited, or a narrower subset than Canvix/Doory; **absent** =
no model support found in source.

| # | Capability | Status | Evidence (`file:line`) | Notes / wave implication |
|---|---|---|---|---|
| 1 | Layer kinds | present (7) | `lib/studioTypes.ts:71` — `'text'\|'rect'\|'circle'\|'element'\|'image'\|'table'\|'line'` | No `group`/`frame`/`video`/`audio`/`chart` *kind*; charts/audio/groups ride on `element`/`groupId` (rows 9, 13, 14). Converter must map Canvix's 19 kinds onto these 7 + `elementKind`/`shapeSpec`/`chart`/`audio` specs. |
| 2 | Text — plain styling | present | Fields `lib/studioTypes.ts:195-212` (`text`, `fontSize`, `fontFamily`, `fontWeight`, `bold`, `italic`, `underline`, `strikethrough`, `uppercase`, `letterSpacing`, `lineHeight`, `align`); toolbar toggles `components/editor/ContextualToolbar.tsx:636-674` (B/I/U/case), `:913-925` (strike); renderer `lib/studioRenderer.ts:761-790` | Whole-layer styling only. |
| 3 | Text — curved text | present (narrow) | Field `lib/studioTypes.ts:191-192` (`textCurve`, degrees); renderer arc path `lib/studioRenderer.ts:762-777` (single-line only: `lines.length === 1`); SVG path `:961-963`; editor slider 0–180° `components/editor/PositionDrawer.tsx:220` | Positive arc only, single line. Canvix allows −180°…180°; negative/reversed curve is a Wave 5 candidate gap. No shipped template uses it. |
| 4 | Text — rich spans (mixed styles in one box) | **absent** for canvas layers; present in Doc mode | Canvas `text` is a plain `string` (`lib/studioTypes.ts:195`) with layer-wide style fields; Doc mode has rich runs `lib/docExporter.ts:22-33` (`DocInlineRun`: bold/italic/color/highlight/font…) parsed from Tiptap marks `:52-58` | Canvix rich spans (with curved-text caveat) have no canvas-layer equivalent. Template conversion must flatten or split spans into multiple text layers. Doc mode is a separate surface, not a layer model. |
| 5 | Text — lists (bullets/numbered) in canvas | **absent**; present in Doc mode | No list/bullet field on `StudioLayer`; renderer draws plain wrapped lines (`lib/studioRenderer.ts:778-788`). Doc blocks: `bulletList`/`orderedList`/`taskList` at `lib/docExporter.ts:39-41`, exported to DOCX/MD/HTML/PDF `:311,440,668,773` | Canvas lists would need converter-side fake bullets (prefix glyphs / separate layers). |
| 6 | Text — effects | present | `textShadow` (`lib/studioTypes.ts:208`), `depth`/`depthColor` (`:209-210`), `glow`/`shadow` (`:183-184`), `bgPill` (`:207`); renderer shadow/glow `:750-759`; DepthText presets `components/editor/TextDrawer.tsx:353-416`, `components/editor/ContextualToolbar.tsx:1982-2020` (Effects & Depth popover), bg-pill `:1832-1861` | Closest Canvix analogue to its "10 text effects" is a smaller set: shadow, glow, depth-extrude, pill background, gradient fill, curve, stroke outline (`:780-787`). No hollow/echo/neon-outline named effects per se. |
| 7 | Text — gradient fill | present | Field `lib/studioTypes.ts:189-190`; renderer `gradientForRect` for shapes `:522` and text fill `:761`, SVG defs `:874,:960`; editor free-CSS input `components/editor/PositionDrawer.tsx:219`, preset picker `components/editor/ContextualToolbar.tsx:1435-1564` | Accepts arbitrary CSS `linear-gradient(...)` strings — converter can pass Canvix gradients through if syntax-compatible; verify in spike. |
| 8 | Shapes (basic + vector packs) | present | Kinds `rect`/`circle`/`line` (`lib/studioTypes.ts:71`); `StudioLineSpec` variants straight/curved/elbow + dash + arrow/dot caps (`lib/studioTypes.ts:117-122`); vector shape spec `StudioShapeSpec` sources basic/coolshapes/shaape/contentshapes/svgshapes/blobs/illustration (`lib/studioTypes.ts:26-54,:236`); shape markup builder `lib/studioShapes.ts:383,479` | Path/freeform shapes arrive as SVG `element`/`shapeSpec`, not as editable node paths. Corner radius via `borderRadius` (`lib/studioTypes.ts:180`). |
| 9 | Image masks | partial | Field `imageMask?: 'none'\|'circle'\|'rounded'\|'hexagon'` (`lib/studioTypes.ts:251`); canvas clip `lib/studioRenderer.ts:562-571`; SVG clip `:935-939`; editor select `components/editor/PositionDrawer.tsx:221` (4 options incl. none) | 3 real masks vs Canvix's 10 shapes + parametric. Star/arch/organic/frame masks absent — Wave 5 candidate (spec §Design 5). No shipped template uses `imageMask`. |
| 10 | Image filters / adjustments | partial | `ImageFilters` brightness/contrast/saturate/blur only (`lib/studioTypes.ts:124-136`); renderer `ctx.filter` assembly `lib/studioRenderer.ts:551-558`; editor sliders `components/editor/ContextualToolbar.tsx:2090-2108` (brightness 40–180, contrast 40–180, saturation 0–200, blur 0–20) | No hue-rotate, grayscale, sepia, vignette, or preset gallery (Doory has hue/blur/vignette/grayscale/sepia). No shipped template uses `filters`. |
| 11 | Tables (canvas) | present | Kind `table` (`lib/studioTypes.ts:71`); `StudioTableData`/`TableCellData` with per-cell bold/italic/underline/strike/uppercase/color/font (`lib/studioTypes.ts:86-115,:218`); cell toolbar `components/editor/ContextualToolbar.tsx:416-454` | Per-cell styling is the nearest canvas analogue to rich spans. No shipped template uses a table layer (tally §1) despite full support. |
| 12 | Animation presets (layer) | partial | Type `ElementAnimation` = fade/float/pulse/spin/bounce/slide/blink — 7 values (`components/bgremove/elementSpecs.ts:95-102`); math `computeLayerMotionTransform` `lib/studioAnimationMath.ts:15-75`; preview-only CSS classes `ANIMATION_CLASS` (`components/bgremove/elementSpecs.ts:820-829`, comment "export is static"); editor picker `components/editor/ContextualToolbar.tsx:2030-2039`; GIF/video exporter consumes it (`lib/studioAnimationExporter.ts`, wired at `components/StudioEditor.tsx:2252-2269`) | 7 loop-style presets, no enter/exit/emphasis taxonomy (Doory: 27 enter/exit + 12 emphasis; Canvix: page transitions + beat sync). 45 template layers carry `animation`. Page transitions: none found on `StudioPage` (`lib/studioTypes.ts:255-264` has `durationSec` only). |
| 13 | Charts | partial (static insert) | `ChartSpec` 8 kinds column/bar/line/area/pie/donut/progress/kpi (`components/bgremove/elementSpecs.ts:11-29`); 9 chart shelf presets (`components/bgremove/ElementShelves.ts:13-167`); artwork `chartArt` (`elementSpecs.ts:222`); renderer preload via `elementArtwork({chart: layer.chart…})` (`lib/studioRenderer.ts:193-201`); insertion pass-through `components/StudioEditor.tsx:1531`, `components/editor/StageCanvas.tsx:1167` | **No live-data chart editor found** in `components/editor/*` (no values/labels editing UI — presets insert fixed `values`/`labels`; grep for `chart` in editor returns only pass-through/drop handling). 2 template layers use `chart`. Matches Doory's static-insert model; Canvix's spreadsheet editor is absent. Wave 5: static first (already true), live only if templates demand. |
| 14 | Audio | partial (visual only) | `AudioSpec {motif, caption}` 8 motifs waveform/equalizer/note/vinyl/mic/headphones/sound-on/sound-off (`components/bgremove/elementSpecs.ts:80-93`); artwork `audioArt` (`:673`); shelf/renderer pass-through (row 13 refs) | **No playback, track, trim, fade, or beat-sync**: no `<audio>` element or `new Audio(` in studio code (only unrelated `AudioContext` in `utils/notifications.ts:19`). 1 template layer uses `audio` (motion podcast cover, visual waveform). Wave 4 CC0 audio needs a real track field + export mux decision. |
| 15 | Groups | present | `groupId` field (`lib/studioTypes.ts:165-166`); selection expansion `components/editor/StageCanvas.tsx:432-433`; group/ungroup actions `components/StudioEditor.tsx:591,612,645,654`; font-combination auto-group `:1212-1251` | Group = shared id, no nested groups/frames found. Converter may flatten Canvix groups or emit `groupId`. No shipped template layer uses `groupId` (multi-line combos group at insert time). |
| 16 | Fonts | present (small catalog) | `FONT_FAMILIES: FontPreset[]` = **33 families** (`components/bgremove/DesignAssets.ts:190-233` — 11 sans, 7 serif, 7 display, 4 script, 4 mono); `FONT_COMBINATIONS` = **27** (`:255`); custom-font upload persisted in IndexedDB (`lib/localProjects.ts:277-310`, `listStudioFonts`/`saveStudioFont`/`deleteStudioFont`); per-template `fontDependencies` (`studioTemplates.ts:786`) | 33 bundled vs Canvix 370 catalog / Doory 253 sync. Wave 5 = data-only catalog expansion, keep upload path. |
| 17 | Page model / sizes | partial (project-level only) | `StudioPage` has no width/height (`lib/studioTypes.ts:255-264`); single `width`/`height` on project state (`:310-311`); caps 64–8192px / 24MP (`lib/studioFormats.ts:49-50`) | Mixed per-page sizes absent — Wave 2 adds optional per-page size defaulting to project size (spec §Design 2). Placeholders/slots: no `slot` field on `StudioLayer` (full field list §4); frames exist only as `image` + `imageMask`/`borderRadius` composition (see §3 row 9) — audit confirms slots cannot be expressed today beyond that, supporting the Wave 2 `slot?` flag. |
| 18 | Export — raster | present | `handleExport('png'\|'jpeg'\|'webp'\|'svg'\|'pdf'\|'gif'\|'mp4')` `components/StudioEditor.tsx:2234`; raster via `renderStudioPageToBlob` (`:2279`, MIME map `lib/studioRenderer.ts:817`); quality/transparency: canvas `toBlob(mime, quality)` only — no quality presets or size estimate in dialog found | WebP present (spec Wave 3 "audit" may downgrade to verify-only). |
| 19 | Export — SVG | **present (wired)** | See §2 correction 2. Renderer `lib/studioRenderer.ts:826,1030`; UI `components/editor/EditorTopBar.tsx:585` | Spec Wave 3 item "wire SVG into export menu" is already done — remove/rescope. Fidelity limits (raster fallbacks for icons) noted in renderer preload `:128-210`. |
| 20 | Export — PDF | present (raster pages) | `renderStudioPagesToPdfBlob` `lib/studioRenderer.ts:1034`; pages rasterized as JPEG 0.94 (`:1047`) into jsPDF; wired `components/StudioEditor.tsx:2272` | Not vector PDF; no TrimBox/bleed/crop marks (row 22). |
| 21 | Export — GIF / video | present | `exportStudioPagesToGifBlob` / `exportStudioPagesToVideoBlob` `components/StudioEditor.tsx:2252-2269`; encoder `lib/studioAnimationMath.ts:77-110` (gifenc) | Animated-icon layers participate; audio mux for MP4 not evidenced (audio is visual-only, row 14). |
| 22 | Export — ZIP batch / PPTX / print | **absent** | Zero hits for ZIP/fflate/JSZip/PPTX in `components/`, `lib/`, `app/`; print-production hits unrelated (§2). Doc exports exist separately: DOCX/MD/HTML/PDF via `handleExportDoc` `components/StudioEditor.tsx:2296-2321` → `lib/docExporter.ts` | Wave 3 scope stands for ZIP + filenames + print PDF; PPTX spike-only per partner decision. |
| 23 | Export — project JSON | present | `exportStudioProjectJson`/`parseStudioProjectJson` (`lib/studioBackup.ts`, wired `components/StudioEditor.tsx:2364-2386`) | Escape hatch for migrations; `.pixelify.json`. |
| 24 | Comments | present (local) | `StudioComment {pageId, layerId?, x, y, author, text, resolved, replies[]}` `lib/studioTypes.ts:266-285`; project state `comments?` `:314`; normalized copy `:906` | Stored in project state (IndexedDB), page/layer-anchored, threaded replies + resolve. No presence/cursors/realtime — matches spec "keep local comments". |
| 25 | Share | partial (image slug) | Public view-only image link: "Stores a finished render and returns a public, view-only link" `app/api/share/route.ts:17-20`; PNG/JPEG/WebP ≤8MB `:30-37`; owner-token stats/delete `app/api/share/[slug]/route.ts:31-60`; routes `app/share/[slug]`, `app/api/share/[slug]/image`, `…/view` | No roles/password/expiry-edit/realtime co-editing (Doory/Canvix models absent). Deferred per spec — needs backend decision. |
| 26 | Smart/field templates + bulk fill | **absent** | No `fields`/`{{key}}` fill mechanism found on `StudioTemplateDefinition` or in template application (grep `fillTemplate`/`TemplateField` in `Real_Assests/templates/`, `lib/studioTypes.ts` → no matches); special text exists only as `dynamicToken` page-number/page-of-total (`lib/studioTypes.ts:73,:211`) | Wave 1 must add fields + fill dialog + CSV bulk. Canvix reference: 12 smart templates (`collection-v17-fields.ts`). |
| 27 | User save-as-template | **absent** | No `saveAsTemplate`/`userTemplate` persistence in `lib/localProjects.ts` (projects/uploads/fonts only: `:88,232,279`) | Wave 1 adds IndexedDB user templates. |

## 4. `StudioLayer` field inventory (source-extracted)

Extracted from `export interface StudioLayer` at `lib/studioTypes.ts:161-253`
(the test re-extracts the same list mechanically):

`id, kind, name, groupId, x, y, w, h, rotation, opacity, flipX, flipY,
locked, visible, aspectLocked, borderRadius, strokeColor, strokeWidth,
shadow, glow, animation, color, gradientFill, textCurve, text, fontSize,
fontFamily, fontWeight, bold, italic, underline, strikethrough, uppercase,
letterSpacing, lineHeight, align, bgPill, textShadow, depth, depthColor,
dynamicToken, isStickyNote, lineSpec, table, elementType, elementKey,
elementKind, badgeText, path, signatureViewBox, chart, grid, form, sheet,
mockup, audio, stroke, animatedIcon, studioIcon, shapeSpec, imageDataUrl,
imageAspectRatio, imageContributor, imageAttributionRequired, src,
originalSrc, eraseMaskSrc, blob, uploadId, naturalWidth, naturalHeight,
objectFit, imageMask, filters`

The seven brief-pinned fields are all present: `textCurve` (`:192`),
`gradientFill` (`:190`), `imageMask` (`:251`), `filters` (`:252`),
`chart` (`:227`), `audio` (`:232`), `groupId` (`:166`).

## 5. Template dedupe vs Canvix (122 base templates)

Spec appendix (Canvix `src/lib/templates/`, 122 hand-authored → 366 with
Aurora/Ink variants): by category social 36, print 28, document 22,
presentation 17, thumbnail 12, logo 7 — **same counts re-derived here**
from the reference clone (`collection-*.ts` slug/category extraction,
122 slugs). Dominant Canvix sizes: 1240×1754 (A4 portrait) ×26,
1080×1080 ×17, 1920×1080 ×17, 1280×720 ×12, 1080×1920 ×8, 1080×1350 ×8,
1050×600 (business card) ×7.

Dedupe key (used by Task 5): **`slug|title|W×H`**, where for Pixelify
`W×H` is the template `ratio` ("W:H" form, since Pixelify templates carry
no literal pixel size — size comes from the chosen format preset), and for
Canvix it is the literal `width×height`. Slug = `id` (Pixelify) / `slug`
(Canvix); title = `title` (Pixelify) / `name` (Canvix).

Findings (exact-key comparison over all 185 × 122 pairs):

- **Exact slug collisions: 0.** No Canvix slug equals any Pixelify `id`.
- **Exact title collisions: 1 title, 2 Canvix slugs** —
  "Project Proposal": Canvix `project-proposal-doc|Project Proposal|1240x1754`
  and `project-proposal|Project Proposal|1240x1754` (the latter two also
  collide *with each other* on title+size, differing only by slug) vs
  Pixelify `doc-proposal|Project Proposal|doc`. Same design intent
  (proposal document) — flag for Task 5 palette/layout diff, not an
  exact-key hit because slug and W×H representation differ.
- **Exact key (`slug|title|W×H`) collisions: 0.** Task 5 can import all
  122 without renaming for key-uniqueness; only the Project Proposal
  title needs a human same/different-layout call.
- **Semantic near-duplicate clusters** (same intent + overlapping size,
  distinct keys — review layout/palette before importing, do not expect
  the key check to catch these):
  - Resumes: Pixelify `resume-a4-modern`, `resume-a4-serif-editorial` (A4)
    vs Canvix `minimal-resume`, `resume-executive`, `resume-creative`
    (all 1240×1754).
  - Invoices: Pixelify `doc-invoice` (doc) vs Canvix `clean-invoice`,
    `invoice-studio` (1240×1754), `invoice-smart` (1240×1754, smart/fields).
  - Proposals (above): `doc-proposal` vs the two Canvix Project Proposals.
  - Pitch decks: Pixelify `deck-16-9-pitch`, `deck-16-9-case-study`,
    `presentation-cover` (16:9) vs Canvix `startup-pitch`,
    `pitch-deck-noir`, `investor-pitch`, `product-launch-deck` (1920×1080).
  - Quote posts: Pixelify `minimal-quote` (×1:1) vs Canvix
    `minimal-quote-post` (1080×1080), `dream-bigger`,
    `quote-post-elegant`, `monday-motivation`.
  - Sale/promo posts: Pixelify `promo-sale`, `dark-launch` (1:1) vs
    Canvix `mega-sale`, `black-friday-post`, `flash-sale-story`.
  - Event flyers: Pixelify `event-flyer` (4:5) vs Canvix `event-flyer-modern`
    (1240×1754), `gym-flyer` (1240×1754), `wedding-invitation` (1080×1350).
  - Thumbnails: Pixelify `yt-thumbnail-creator`, `yt-thumb-*` (16:9) vs
    Canvix `ai-tools-thumb`, `gaming-thumbnail`, `yt-gaming-thumb`, etc.
    (1280×720).
  - Business cards: **no Pixelify card template** (closest:
    `atelier-identity`, `creative-agency` at 1:1) vs Canvix 7× 1050×600
    (`business-card`, `dark-luxe-card`, `wedding-thank-you`,
    `modern-business-card`, + 3 smart `business-card-*`). Net-new category.
  - Certificates: **no Pixelify certificate template** vs Canvix
    `elegant-certificate` + 4 smart certificates (1754×1240). Net-new.
  - Logos: **no Pixelify logo templates** vs Canvix 7 (500×500…800×800,
    both portrait). Net-new category.
- **Size-overlap warning (not dedupe):** 17 Canvix templates are
  1080×1080 and 122 Pixelify templates are `1:1` — same canvas, different
  designs. Dedupe must key on slug/title/layout, never size alone.
- **Variant note:** Canvix `-aurora`/`-ink` variants (244 computed) are
  *not* listed below (base 122 only, per spec appendix). Task 5's variant
  generator appends them at runtime; dedupe keys for variants are
  `<slug>-aurora` / `<slug>-ink` by construction and cannot collide with
  Pixelify ids (no Pixelify id ends in `-aurora`/`-ink`).

### 5a. Pixelify existing keys (185) — `slug|title|W×H` (W×H = ratio)

- `dark-launch|Pixelify Launch|1:1`
- `product-spotlight|Product Spotlight|1:1`
- `event-flyer|City Event Poster|4:5`
- `creator-cover|Creator Cover|1:1`
- `promo-sale|Weekend Drop|1:1`
- `minimal-quote|Editorial Note|1:1`
- `food-story|Food Story|1:1`
- `presentation-cover|Presentation Cover|16:9`
- `atelier-identity|Atelier Identity|1:1`
- `sunday-market|Sunday Market|1:1`
- `studio-profile|Studio Profile Card|1:1`
- `gallery-opening|Gallery Opening|4:5`
- `soft-ritual|Soft Ritual|1:1`
- `color-pop|Color Pop Poster|1:1`
- `fashion-editorial|Fashion Editorial|1:1`
- `creative-agency|Creative Agency Card|1:1`
- `yt-thumbnail-creator|YouTube Thumbnail · Bold Reveal|16:9`
- `yt-banner-studio|YouTube Channel Banner|16:9`
- `fb-post-launch|Facebook Community Post|940:788`
- `fb-cover-brand|Facebook Cover Landscape|851:315`
- `wa-status-daily|WhatsApp Status · Flash Note|9:16`
- `x-post-announcement|X (Twitter) Feature Card|16:9`
- `pin-editorial-guide|Pinterest Pin · Checklist|2:3`
- `li-banner-exec|LinkedIn Background Banner|4:1`
- `deck-16-9-pitch|Presentation 16:9 · Pitch Deck|16:9`
- `resume-a4-modern|Resume A4 · Modern Two-Column|A4`
- `doc-auto-brief|Project Brief · Auto-Grow Doc|doc`
- `doc-blank|Blank Document|doc`
- `doc-one-pager|Executive One Pager|doc`
- `doc-invoice|Client Invoice|doc`
- `doc-proposal|Project Proposal|doc`
- `doc-thank-you|Thank You Letter|doc`
- `doc-meeting-notes|Meeting Notes & Checklist|doc`
- `doc-career-plan|Career Development Plan|doc`
- `doc-status-report|Quarterly Status Report|doc`
- `motion-lower-third-broadcast|Broadcast Lower Third|16:9`
- `motion-kinetic-promo|Kinetic Drop Promo|1:1`
- `motion-hud-telemetry|Sci-Fi HUD Telemetry|16:9`
- `motion-animated-kpi-deck|Animated KPI Chart|16:9`
- `motion-story-countdown|Story Launch Countdown|9:16`
- `motion-youtube-outro-endcard|YouTube Outro Endcard|16:9`
- `motion-weather-forecast-card|Weather Forecast Motion|9:16`
- `motion-quote-kinetic-reel|Animated Editorial Quote|9:16`
- `motion-breaking-news-ticker|Breaking Update Ticker|16:9`
- `motion-product-feature-callout|Product Feature Callout|4:5`
- `motion-podcast-wave-cover|Podcast Audio Motion Clip|1:1`
- `motion-saas-changelog-card|SaaS Changelog Release|16:9`
- `ig-post-coffee-editorial|Instagram Post · Morning Roast|1:1`
- `ig-post-botanical-sale|Instagram Post · Clean Skincare Drop|1:1`
- `ig-portrait-lookbook|Instagram 4:5 · Architecture Lookbook|4:5`
- `ig-story-product-drop|Instagram Story · Sneaker Release|9:16`
- `yt-thumb-before-after|YouTube Thumbnail · 8× AI Upscale Compare|16:9`
- `yt-thumb-gear-review|YouTube Thumbnail · Camera Gear Review|16:9`
- `yt-shorts-tips|YouTube Shorts · 3 Design Hacks|9:16`
- `fb-post-event-invite|Facebook Post · Weekend Workshop|940:788`
- `fb-cover-coffee-shop|Facebook Cover · Artisan Roastery|851:315`
- `wa-status-open-hours|WhatsApp Status · Weekend Special|9:16`
- `x-post-quote-card|X Post · Founder Insight Quote|16:9`
- `x-header-creator-bio|X Header Banner · Developer & Designer|3:1`
- `pin-interior-moodboard|Pinterest Pin · Warm Loft Styling|2:3`
- `pin-floral-styling|Pinterest Pin · Seasonal Bouquet Guide|2:3`
- `li-banner-founder|LinkedIn Banner · Engineering & AI Lead|4:1`
- `li-carousel-framework|LinkedIn Carousel Slide · 4-Step Framework|4:5`
- `deck-16-9-case-study|Presentation 16:9 · Product Case Study|16:9`
- `resume-a4-serif-editorial|Resume A4 · Classic Editorial CV|A4`
- `opensource-1|Linen Editorial / Editorial Split|1:1`
- `opensource-2|Linen Editorial / Image Band|1:1`
- `opensource-3|Linen Editorial / Oversized Poster|1:1`
- `opensource-4|Linen Editorial / Photo Feature|1:1`
- `opensource-5|Linen Editorial / Wordmark Study|1:1`
- `opensource-6|Linen Editorial / Market Menu|1:1`
- `opensource-7|Linen Editorial / Quote Card|1:1`
- `opensource-8|Linen Editorial / Studio Profile|1:1`
- `opensource-9|Linen Editorial / Layered Collage|1:1`
- `opensource-10|Linen Editorial / Slide Cover|1:1`
- `opensource-11|Cobalt Modern / Editorial Split|1:1`
- `opensource-12|Cobalt Modern / Image Band|1:1`
- `opensource-13|Cobalt Modern / Oversized Poster|1:1`
- `opensource-14|Cobalt Modern / Photo Feature|1:1`
- `opensource-15|Cobalt Modern / Wordmark Study|1:1`
- `opensource-16|Cobalt Modern / Market Menu|1:1`
- `opensource-17|Cobalt Modern / Quote Card|1:1`
- `opensource-18|Cobalt Modern / Studio Profile|1:1`
- `opensource-19|Cobalt Modern / Layered Collage|1:1`
- `opensource-20|Cobalt Modern / Slide Cover|1:1`
- `opensource-21|After Hours / Editorial Split|1:1`
- `opensource-22|After Hours / Image Band|1:1`
- `opensource-23|After Hours / Oversized Poster|1:1`
- `opensource-24|After Hours / Photo Feature|1:1`
- `opensource-25|After Hours / Wordmark Study|1:1`
- `opensource-26|After Hours / Market Menu|1:1`
- `opensource-27|After Hours / Quote Card|1:1`
- `opensource-28|After Hours / Studio Profile|1:1`
- `opensource-29|After Hours / Layered Collage|1:1`
- `opensource-30|After Hours / Slide Cover|1:1`
- `opensource-31|Citrus Press / Editorial Split|1:1`
- `opensource-32|Citrus Press / Image Band|1:1`
- `opensource-33|Citrus Press / Oversized Poster|1:1`
- `opensource-34|Citrus Press / Photo Feature|1:1`
- `opensource-35|Citrus Press / Wordmark Study|1:1`
- `opensource-36|Citrus Press / Market Menu|1:1`
- `opensource-37|Citrus Press / Quote Card|1:1`
- `opensource-38|Citrus Press / Studio Profile|1:1`
- `opensource-39|Citrus Press / Layered Collage|1:1`
- `opensource-40|Citrus Press / Slide Cover|1:1`
- `opensource-41|Rose Editorial / Editorial Split|1:1`
- `opensource-42|Rose Editorial / Image Band|1:1`
- `opensource-43|Rose Editorial / Oversized Poster|1:1`
- `opensource-44|Rose Editorial / Photo Feature|1:1`
- `opensource-45|Rose Editorial / Wordmark Study|1:1`
- `opensource-46|Rose Editorial / Market Menu|1:1`
- `opensource-47|Rose Editorial / Quote Card|1:1`
- `opensource-48|Rose Editorial / Studio Profile|1:1`
- `opensource-49|Rose Editorial / Layered Collage|1:1`
- `opensource-50|Rose Editorial / Slide Cover|1:1`
- `opensource-51|Terracotta Market / Editorial Split|1:1`
- `opensource-52|Terracotta Market / Image Band|1:1`
- `opensource-53|Terracotta Market / Oversized Poster|1:1`
- `opensource-54|Terracotta Market / Photo Feature|1:1`
- `opensource-55|Terracotta Market / Wordmark Study|1:1`
- `opensource-56|Terracotta Market / Market Menu|1:1`
- `opensource-57|Terracotta Market / Quote Card|1:1`
- `opensource-58|Terracotta Market / Studio Profile|1:1`
- `opensource-59|Terracotta Market / Layered Collage|1:1`
- `opensource-60|Terracotta Market / Slide Cover|1:1`
- `opensource-61|Quiet Stone / Editorial Split|1:1`
- `opensource-62|Quiet Stone / Image Band|1:1`
- `opensource-63|Quiet Stone / Oversized Poster|1:1`
- `opensource-64|Quiet Stone / Photo Feature|1:1`
- `opensource-65|Quiet Stone / Wordmark Study|1:1`
- `opensource-66|Quiet Stone / Market Menu|1:1`
- `opensource-67|Quiet Stone / Quote Card|1:1`
- `opensource-68|Quiet Stone / Studio Profile|1:1`
- `opensource-69|Quiet Stone / Layered Collage|1:1`
- `opensource-70|Quiet Stone / Slide Cover|1:1`
- `opensource-71|Olive Night / Editorial Split|1:1`
- `opensource-72|Olive Night / Image Band|1:1`
- `opensource-73|Olive Night / Oversized Poster|1:1`
- `opensource-74|Olive Night / Photo Feature|1:1`
- `opensource-75|Olive Night / Wordmark Study|1:1`
- `opensource-76|Olive Night / Market Menu|1:1`
- `opensource-77|Olive Night / Quote Card|1:1`
- `opensource-78|Olive Night / Studio Profile|1:1`
- `opensource-79|Olive Night / Layered Collage|1:1`
- `opensource-80|Olive Night / Slide Cover|1:1`
- `opensource-81|Butter Ink / Editorial Split|1:1`
- `opensource-82|Butter Ink / Image Band|1:1`
- `opensource-83|Butter Ink / Oversized Poster|1:1`
- `opensource-84|Butter Ink / Photo Feature|1:1`
- `opensource-85|Butter Ink / Wordmark Study|1:1`
- `opensource-86|Butter Ink / Market Menu|1:1`
- `opensource-87|Butter Ink / Quote Card|1:1`
- `opensource-88|Butter Ink / Studio Profile|1:1`
- `opensource-89|Butter Ink / Layered Collage|1:1`
- `opensource-90|Butter Ink / Slide Cover|1:1`
- `opensource-91|Cloud Modern / Editorial Split|1:1`
- `opensource-92|Cloud Modern / Image Band|1:1`
- `opensource-93|Cloud Modern / Oversized Poster|1:1`
- `opensource-94|Cloud Modern / Photo Feature|1:1`
- `opensource-95|Cloud Modern / Wordmark Study|1:1`
- `opensource-96|Cloud Modern / Market Menu|1:1`
- `opensource-97|Cloud Modern / Quote Card|1:1`
- `opensource-98|Cloud Modern / Studio Profile|1:1`
- `opensource-99|Cloud Modern / Layered Collage|1:1`
- `opensource-100|Cloud Modern / Slide Cover|1:1`
- `premium-grid-noise|Grid Noise|4:5`
- `premium-type-system|Type System|16:9`
- `premium-red-index|Red Index|A4`
- `premium-quiet-grid|Quiet Grid|1:1`
- `premium-ctrl-alt|CTRL / ALT|4:5`
- `premium-cut-and-paste|Cut / Paste|1:1`
- `premium-loud-type|Loud Type|9:16`
- `premium-anti-ad|Anti Ad|16:9`
- `premium-atelier|Atelier No. 8|4:5`
- `premium-scent-study|Scent Study|1:1`
- `premium-gallery-note|Gallery Note|A4`
- `premium-slow-living|Slow Living|9:16`
- `premium-future-form|Future Form|16:9`
- `premium-dream-sequence|Dream Sequence|1:1`
- `premium-chrome-club|Chrome Club|9:16`
- `premium-pixel-radio|Pixel Radio|4:5`
- `premium-shape-language|Shape Language|4:5`
- `premium-orbit-study|Orbit Study|16:9`
- `premium-color-theory|Color Theory|A4`
- `premium-good-energy|Good Energy|1:1`

### 5b. Canvix base keys (122) — `slug|title|W×H` (category in parens)

- `mega-sale|Mega Sale Post|1080x1080` (social)
- `dream-bigger|Inspirational Quote|1080x1080` (social)
- `coffee-brew|Coffee Promo|1080x1080` (social)
- `sunset-fest|Music Festival|1080x1080` (social)
- `new-drop-story|New Drop Story|1080x1920` (social)
- `no-excuses|Workout Story|1080x1920` (social)
- `startup-pitch|Startup Pitch Deck|1920x1080` (presentation)
- `live-music|Live Music Poster|1240x1754` (print)
- `yoga-calm|Yoga Class Flyer|1240x1754` (print)
- `nova-logo|Minimal Logo|500x500` (logo)
- `ai-tools-thumb|Tech YouTube Thumbnail|1280x720` (thumbnail)
- `prompt-playground|Prompt Playground|1080x1080` (social)
- `notes-app-chic|Notes App Chic|1080x1080` (social)
- `texture-check|Texture Check|1920x1080` (presentation)
- `opt-out-era|Opt Out Era|1920x1080` (presentation)
- `granny-wave|Granny Wave|1080x1080` (social)
- `minimal-resume|Minimal Resume|1240x1754` (document)
- `elegant-certificate|Certificate of Achievement|1754x1240` (document)
- `clean-invoice|Clean Invoice|1240x1754` (document)
- `monthly-calendar|Monthly Calendar|1240x1754` (document)
- `business-card|Business Card|1050x600` (document)
- `flash-sale-story|Flash Sale Story|1080x1920` (social)
- `minimal-quote-post|Minimal Quote Post|1080x1080` (social)
- `restaurant-pasta|Trattoria Special|1080x1350` (social)
- `real-estate-open|Open House Post|1080x1350` (social)
- `fitness-bootcamp|Bootcamp Challenge|1080x1350` (social)
- `webinar-announce|Webinar Announcement|1200x630` (social)
- `podcast-cover-art|Podcast Cover|1400x1400` (social)
- `birthday-bash-story|Birthday Bash Story|1080x1920` (social)
- `travel-guide-story|Wanderlust Story|1080x1920` (social)
- `linkedin-pro-banner|LinkedIn Pro Banner|1584x396` (social)
- `pitch-deck-noir|Pitch Deck Noir|1920x1080` (presentation)
- `quarterly-report-deck|Quarterly Report|1920x1080` (presentation)
- `webinar-101-deck|Webinar 101 Deck|1920x1080` (presentation)
- `course-welcome-deck|Course Welcome|1920x1080` (presentation)
- `roadmap-2027|Product Roadmap|1920x1080` (presentation)
- `meet-the-team-deck|Meet the Team|1920x1080` (presentation)
- `gig-poster-neon|Neon Gig Poster|1240x1754` (print)
- `charity-fundraiser-flyer|Charity Fundraiser|1275x1650` (print)
- `artisan-menu|Artisan Cafe Menu|1240x1754` (print)
- `spa-voucher|Spa Gift Voucher|1240x874` (print)
- `open-house-yard-sign|Open House Sign|1224x612` (print)
- `dark-luxe-card|Luxe Dark Card|1050x600` (print)
- `wedding-thank-you|Wedding Thank You|1050x600` (print)
- `coupon-tear-off|Coupon Special|1240x874` (print)
- `project-proposal-doc|Project Proposal|1240x1754` (document)
- `community-newsletter|Community Newsletter|1275x1650` (document)
- `ebook-cover-motivation|Ebook Cover|1600x2560` (document)
- `whitepaper-tech|Tech Whitepaper|1240x1754` (document)
- `press-release-kit|Press Release|1240x1754` (document)
- `meeting-agenda-doc|Meeting Agenda|1240x1754` (document)
- `invoice-studio|Studio Invoice|1240x1754` (document)
- `case-study-saas|Case Study|1240x1754` (document)
- `gaming-thumbnail|Gaming Thumbnail|1280x720` (thumbnail)
- `tutorial-thumb|Tutorial Thumbnail|1280x720` (thumbnail)
- `podcast-episode-thumb|Podcast Episode|1280x720` (thumbnail)
- `unboxing-thumb|Unboxing Thumbnail|1280x720` (thumbnail)
- `orbit-tech-logo|Orbit Tech Logo|800x800` (logo)
- `bloom-cafe-logo|Bloom Cafe Logo|800x800` (logo)
- `apex-fitness-logo|Apex Fitness Logo|800x800` (logo)
- `investor-pitch|Investor Pitch Deck|1920x1080` (presentation)
- `marketing-plan|Marketing Plan Deck|1920x1080` (presentation)
- `course-intro|Course Intro Deck|1920x1080` (presentation)
- `agency-portfolio|Agency Portfolio Deck|1920x1080` (presentation)
- `quarterly-review|Quarterly Review Deck|1920x1080` (presentation)
- `demo-day|Demo Day Deck|1920x1080` (presentation)
- `nonprofit-impact|Nonprofit Impact Deck|1920x1080` (presentation)
- `product-launch-deck|Product Launch Keynote|1920x1080` (presentation)
- `resume-executive|Executive Resume|1240x1754` (document)
- `resume-creative|Creative Resume|1240x1754` (document)
- `cover-letter|Cover Letter|1240x1754` (document)
- `project-proposal|Project Proposal|1240x1754` (document)
- `invoice-clean|Clean Invoice|1240x1754` (document)
- `school-newsletter|School Newsletter|1240x1754` (document)
- `whitepaper-cover|Tech Whitepaper|1240x1754` (document)
- `meeting-agenda|Meeting Agenda|1240x1754` (document)
- `press-release|Press Release|1240x1754` (document)
- `roastery-badge-logo|Roastery Badge Logo|800x800` (logo)
- `nova-labs-logo|Tech Startup Logo|800x800` (logo)
- `monogram-salon-logo|Elegant Monogram Logo|800x800` (logo)
- `wedding-invitation|Wedding Invitation|1080x1350` (print)
- `gym-flyer|Gym Membership Flyer|1240x1754` (print)
- `cafe-menu|Cafe Menu Board|1080x1350` (print)
- `concert-poster|Concert Poster|1240x1754` (print)
- `yoga-flyer|Yoga Studio Flyer|1080x1560` (print)
- `gift-certificate|Gift Certificate|1123x794` (print)
- `modern-business-card|Modern Business Card|1050x600` (print)
- `open-mic-flyer|Open Mic Flyer|1080x1560` (print)
- `moving-sale|Moving Sale Sign|1080x1350` (print)
- `podcast-quote-card|Podcast Quote Card|1080x1080` (social)
- `realestate-new-listing|New Listing Post|1080x1350` (social)
- `no-excuses-bootcamp|Fitness Bootcamp|1080x1080` (social)
- `restaurant-special|Daily Special Post|1080x1080` (social)
- `fashion-lookbook|Fashion Lookbook|1080x1080` (social)
- `webinar-announcement|Webinar Announcement|1200x627` (social)
- `linkedin-banner|LinkedIn Banner|1584x396` (social)
- `pinterest-recipe|Recipe Pin|1000x1500` (social)
- `birthday-story|Birthday Story|1080x1920` (social)
- `black-friday-post|Black Friday Post|1080x1080` (social)
- `playlist-cover|Playlist Cover|1080x1080` (social)
- `monday-motivation|Monday Motivation|1080x1080` (social)
- `ends-tonight-story|Flash Sale Story|1080x1920` (social)
- `grand-opening|Grand Opening|1080x1080` (social)
- `yt-gaming-thumb|Gaming Thumbnail|1280x720` (thumbnail)
- `yt-tech-review|Tech Review Thumbnail|1280x720` (thumbnail)
- `yt-vlog-thumb|Daily Vlog Thumbnail|1280x720` (thumbnail)
- `yt-tutorial-thumb|Tutorial Thumbnail|1280x720` (thumbnail)
- `yt-podcast-thumb|Podcast Episode Thumbnail|1280x720` (thumbnail)
- `yt-fitness-thumb|Fitness Thumbnail|1280x720` (thumbnail)
- `yt-cooking-thumb|Cooking Thumbnail|1280x720` (thumbnail)
- `certificate-excellence|Certificate of Excellence|1754x1240` (print)
- `certificate-achievement-modern|Modern Achievement Certificate|1754x1240` (print)
- `certificate-completion-dark|Dark Premium Certificate|1754x1240` (print)
- `certificate-appreciation|Appreciation Certificate|1754x1240` (print)
- `business-card-pro|Professional Business Card|1050x600` (print)
- `business-card-creative|Creative Business Card|1050x600` (print)
- `business-card-minimal|Minimal Business Card|1050x600` (print)
- `quote-post-elegant|Elegant Quote Post|1080x1080` (social)
- `quote-post-bold|Bold Quote Post|1080x1350` (social)
- `event-flyer-modern|Modern Event Flyer|1240x1754` (print)
- `event-story-festive|Festive Event Story|1080x1920` (social)
- `invoice-smart|Smart Invoice|1240x1754` (print)

## 6. Wave gating summary

- **Tasks 19–21** (per brief: this doc gates them) can rely on: counts
  pinned by test; layer-kind ceiling of 7 + element specs; SVG already
  shipped; chart/audio are static/visual inserts, so converter degrade
  rules for Canvix `chart`/`audio`/`video` elements should target those
  specs (or placeholder `element`) rather than new kinds.
- **Wave 5 candidates confirmed by this audit:** negative curve text,
  wider mask set, hue/grayscale/sepia/vignette filters, enter/exit
  animation presets, live chart data editing, rich spans / canvas lists.
  Each needs its own spec; none should be assumed present.
- **Wave 1 dedupe:** import all 122 Canvix base templates key-wise;
  human-review the near-duplicate clusters in §5 (resumes, invoices,
  proposals, decks, quotes) for layout distinctness.

## 7. Task 2 — Converter spike report (5 fixtures, go/no-go)

Date: 2026-12-13 · Converter: `scripts/convert-canvix-templates.mjs` ·
Tests: `scripts/convert-canvix-templates.test.mjs` (14 passing) ·
Fixtures: `scripts/fixtures/canvix-spike/*.json` (controller ruling R3).

### 7.1 Fixtures (provenance)

Element-type tally over all 122 shipped templates (all pages, 1,699
elements, verified by importing Canvix `BASE_TEMPLATES` in Node):
text 1069, rect 239, line 151, ellipse 108, sticker 68, path 53,
triangle 8, star 3 — **no** polygon, image, group, table, frame, chart,
embed, audio, video, plugin, or stroke elements in any shipped template.
The converter surface for the real corpus is therefore much narrower
than Canvix's 19-kind union (§3 row 1).

| Fixture | Source |
|---|---|
| `text-only.json` | `mega-sale` page, text elements only (subset isolates the text class; no shipped template is text-only) |
| `shapes-gradient.json` | `prompt-playground` full page (linear-gradient rect, radial-gradient ellipse, sticker, 5 fonts) |
| `image-emoji.json` | `podcast-quote-card` full page (real 🎙️ emoji sticker) + one injected `image` element (280×210, inline SVG data URI) to exercise the image class, which no shipped template uses |
| `group.json` | Synthetic (rect+text+ellipse children + ungrouped heading) — no shipped template uses groups |
| `table.json` | Synthetic (2×3 table + heading) — no shipped template uses tables |

Element ids in copied fixtures were rewritten deterministically
(`text-001`, …); all other fields are the factory-produced values from
the Canvix collection modules.

### 7.2 Converter rules (as implemented + tested)

- **Coordinates:** source px → normalized `x/sourceWidth` etc. (source =
  `page.width/height`, else the canvas argument). Font sizes and
  px-denominated fields scale by `fontScale = outputWidth/sourceWidth`;
  at native size they pass through unchanged. `convertCanvixTemplate`
  additionally emits `fontSizeScale = fontSize/def.width` per text layer
  (Pixelify's existing template convention, `components/StudioEditor.tsx:178`).
- **Mapping:** text→`text`; rect→`rect`; ellipse→`circle`;
  triangle/star/polygon/path→`element`+`path` (24×24 box; Canvix 100-box
  path data scaled ×0.24, parametric star/polygon generated with
  Canvix's own r=48-inset geometry); line→`line` (dash/caps from
  dashed/arrow flags); stroke→`element`+`stroke` (points → artboard %);
  image→`image` (`objectFit:'cover'`, filters re-based −100..100 → 100±,
  masks circle/hexagon/rounded only); sticker emoji→`text`
  (`Noto Color Emoji`), sticker SVG→`element`+`imageDataUrl` data URI.
- **Gradient angles (spike-caught bug, fixed):** Canvix angles are
  0°=right, 90°=down (`svg-export.ts` gradientDef, `editor-utils.ts`
  elementGradientProps); CSS is 0°=up. Converter maps
  `cssDeg = (canvixDeg + 90) % 360` for both element gradients and page
  backgrounds. Radial gradients → solid `from` color (Pixelify
  `gradientFill` is linear-only; 3 radial elements corpus-wide).
- **Rotation pivots:** Canvix rotates most elements around top-left
  (Konva default; ellipse/star/polygon around center — see
  `element-node.tsx`), Pixelify always around box center. Converter
  compensates x/y for top-left-pivot types so rendered geometry matches
  (unit-tested at 90°). 17 rotated elements exist corpus-wide.
- **Groups — decision: preserve `groupId`** (Pixelify renderer/editor
  support shared-id grouping; §3 row 15), children keep page coords and
  stay individually addressable. Nested groups flatten to the outermost
  id (Pixelify has no nesting). Group rotation is not compensated at
  spike scope (no shipped template uses groups).
- **Degrade rules (per brief/spec):** table, frame, chart, embed, audio,
  video, plugin, and unknown types → placeholder rect + centered text
  label, layer name `"<Label> (simplified placeholder)"`, type reported
  once in `degraded[]`. Never throws (unit-tested with all six types +
  an unknown type + minimal/empty pages). Note: Pixelify *does* have a
  native table kind and static chart/audio artwork (§3 rows 11/13/14),
  so Wave 1 may revisit table/chart/audio as native mappings — spike
  scope degrades them per brief.
- **Fonts — decision: explicit substitution map + class heuristic.**
  Catalog families (18 of Canvix's 36) pass through verbatim. The other
  18 are mapped deterministically (exported as `FONT_SUBSTITUTIONS`):
  DM Mono→JetBrains Mono (111 elements), Archivo→Inter (38),
  Fraunces→Playfair Display (13), Archivo Black→Anton (10),
  Quicksand→Outfit (10), Bodoni Moda→Playfair Display (6),
  Prata→Playfair Display (6), Great Vibes→Dancing Script (5),
  Kalam→Caveat (4), EB Garamond→Cormorant Garamond (3),
  Luckiest Guy→Bungee (3), Amatic SC→Caveat (2), Monoton→Cinzel (2),
  Sacramento→Dancing Script (2), Figtree→Inter (1), Indie Flower→Caveat
  (1), Abril Fatface→DM Serif Display (1), Titan One→Bungee (1).
  Corpus-wide 219/1069 text elements (20.5%) need substitution; unknown
  families fall back by keyword class (mono/script/serif/black→Inter).
  `fontDependencies` on converted templates lists the substituted
  families actually used.
- **Known flattenings (0 occurrences in shipped templates, verified):**
  rich-text spans, curved text, text effects beyond shadow/glow/bg,
  list styles, `justify` align (→left), negative curve (→straight).

### 7.3 Full-corpus evidence (all 122, not committed as a test)

Running the converter over all 122 `BASE_TEMPLATES`: page-1 conversion
of every template succeeds with **0 errors and 0 degraded-flagged elements; flattenings enumerated in §7.2**
(1,449 layers: text 962, rect 188, circle 104, line 140, element:path
55 — emoji stickers land in text); converting every page of every
template also yields 0 degraded. 10 templates are multi-page (2–4
pages) — `convertCanvixTemplate` converts page 1 only at spike scope
(see conditions below).

### 7.4 Visual diff method and results

Method: converted fixtures rendered through Pixelify's **canvas
thumbnail path** (`renderStudioPageThumbnail`, `lib/studioRenderer.ts:1083`)
in a temporary dev harness page (created for the spike, deleted before
commit — no app UI shipped), with catalog fonts explicitly loaded.
Reference renders: Canvix's own SVG exporter (`exportPageToSVG`) with
the original Google families loaded, both rasterized at 1080×1080 in
headless Chromium and compared per-pixel (PIL; meanAbs = mean absolute
channel difference; pct>16/>64 = share of pixels whose max channel
diff exceeds the threshold). Limits: the oracle is Canvix's vector
exporter, not Konva editor screenshots; font substitution cost is
therefore included where families differ.

| Fixture | meanAbs | pct>16 | pct>64 | Attribution (visual inspection) |
|---|---|---|---|---|
| text-only | 4.08 | 1.34% | 1.02% | Gradient direction correct (validates §7.2 angle fix); residual = minor text-anchoring shift |
| shapes-gradient | 9.26 | 20.22% | 3.63% | Radial ellipse → flat `from` color (large area, moderate diff); linear gradient + pill render correctly; Figtree→Inter close |
| image-emoji | 11.60 | 6.82% | 6.29% | Image/emoji/line/byline land correctly (DM Mono→JetBrains Mono near-identical); diff dominated by text vertical anchoring (below) |
| group | 3.65 | 2.59% | 2.44% | Geometry identical; diff = Archivo Black→Anton substitution (visibly narrower) |
| table | 18.39 | 22.89% | 8.08% | Placeholder by design (real cells vs flagged rect+"Table" label) |

**Text vertical anchoring (main fidelity finding):** Pixelify centers
the text block vertically inside its box (`lib/studioRenderer.ts`
`startY = max(-h/2+padY, -totalTextH/2)`); Canvix/Konva top-anchors.
On loose boxes (e.g. podcast-quote lines: h=200, text ≈98px) converted
text sits ~50px lower. Content, sizes, alignment, and editability are
unaffected; positions shift. This is a renderer-model difference, not
a converter geometry error.

**Pre-existing renderer bug found (not converter-caused):** Pixelify's
SVG exporter gradient branch (`gradientDefs`, `rotate(90-deg)`)
vertically mirrors linear gradients vs its canvas path — e.g. a
135° CSS-canvix bg renders with corners swapped in SVG only
(text-only SVG diff: 73.9% of pixels >16 despite correct conversion;
canvas diff for the same fixture: 1.34%). Affects native templates'
SVG exports equally; recommend a Wave 3 export-audit fix, independent
of this converter.

### 7.5 Verdict: GO (conditional)

**GO for Wave 1.** The converter covers 100% of the element types the
shipped corpus actually uses, with zero errors/degradations over all
122 templates, and visual diffs on non-degraded fixtures are small and
attributable to known renderer-model differences (anchoring, radial
fallback, font substitution), not to converter defects. The one real
converter bug found by the spike (gradient angle convention) is fixed
and test-pinned.

Conditions for Wave 1 (recorded decisions needed, none blocking):
1. **Multi-page templates (10/122):** decide the pages representation
   (`StudioTemplateDefinition` is single-page today); converter is
   page-1-only until then.
2. **Text anchoring:** accept centered-text shifts on loose boxes, or
   spec a conservative box-tightening pass (needs wrap estimation —
   do not guess without metrics).
3. **Radial gradients** (3 elements corpus-wide): flat `from` fallback
   stands unless Wave 5 adds radial `gradientFill` parsing.
4. **Fonts:** substitution map stands; Wave 5 catalog expansion can
   retire entries data-only. DM Mono (111) is the only high-count case
   and its substitute is glyph-close.
5. **SVG gradient mirroring** (pre-existing): fix in Wave 3 export
   audit; converter output is CSS-correct for the canvas path.
6. **Table/chart/audio native mappings** remain available as Wave 1+
   follow-ups (Pixelify support exists); spike degrades per brief.

## 8. Task 12 — SVG verification + transparency/quality audit (R7 rescope)

R7 ruling: SVG export was already wired (§2 correction 2) — not re-wired.
Task 12 instead verified the SVG paths and audited raster transparency/
quality. Evidence: `scripts/studio-svg-export.test.mjs` (pure-helper unit
tests), inventory wiring assertions, and a temporary-browser-harness smoke
(16/16 checks, harness deleted before commit; script/output retained by the
task report).

### 8.1 SVG findings

| Path | Verdict |
|---|---|
| Linear gradients (page bg, rect/circle fill, text fill) | **BUG (fixed, review round 1).** Exporter used `rotate(90-deg)`, vertically mirroring every gradient vs the canvas path. Fix in `lib/studioSvgExport.ts:buildSvgLinearGradient`: `gradientUnits="userSpaceOnUse"` endpoints per target bbox mirroring canvas `gradientForRect` (center ± dir·diag/2, dir=(sin deg,−cos deg)) — a bbox-space rotate skews direction on non-square targets (135° on 800×600 → 36.9° screen) and compresses stop spacing. Pinned by screen-space oracle unit test (135° on 800×600 → endpoints (46.4466,−53.5534)→(753.5534,653.5534), screen angle exactly 45°) + browser smoke. This closes the §7.4/§7.5(5) spike finding. |
| Raster download extension | **BUG (fixed, review round 1).** Extension came from the requested format; `canvas.toBlob` PNG fallback on WebP-less engines downloaded PNG bytes as `.webp`. Now derived from `blob.type` via `exportExtensionForBlobType` (empty/unknown type → requested extension); toast follows the actual type. |
| Explicit gradient stop offsets | **BUG (fixed).** Offset `%` was dropped (`offset="30"` clamps to 100% in SVG); now emitted as `30%`. |
| Vector-shape gradients (`studioShapes`) | Correct already (deg−90 convention); untouched. |
| Text, table, circle/rect/line, chart element (nested artwork SVG), stroke | Verified rendering in browser smoke (source + runtime). |
| Image occupancy / slots | **BUG (fixed).** Occupied pill/rounded-radius slots were unclipped in SVG (clip only on `imageMask`); SVG now clips by the canvas rules incl. `borderRadius` clamped at min(w,h)/2 (`getSvgImageClipShape`). Task 11 deferred minor closed. |
| Multi-page dims | Verified: handler passes `activePageSize` per page (800×600 vs 400×900 smoke). SVG exports the active page only (all-pages/ZIP is the later Wave-3 naming task). |
| Occupied-slot frame stroke | Not drawn in SVG (canvas strokes after the image). Recorded as deferred minor — frame outline missing on occupied slots in SVG only. |

### 8.2 Raster transparency/quality audit (empirical, Chromium)

| Format | Transparency (transparent page bg) | Quality control |
|---|---|---|
| PNG | **Preserved** (corner [0,0,0,0]) | Lossless; quality arg ignored by encoder |
| WebP | **Preserved** (corner alpha 0) | `canvas.toBlob` quality — was hard-coded 0.94 |
| JPEG | **Dropped** — transparent becomes opaque black ([0,0,0,255]) | Was hard-coded 0.94 |
| SVG | Preserved (bg rect `fill="none"`) | Vector; n/a |
| PDF | Whited-out bg, JPEG 0.94 fixed (unchanged) | n/a |

Gap closed: quality was unreachable from the UI. The export popover now has
Low 0.6 / Balanced 0.8 / Best 0.94 presets (default Best = previous
behavior) plumbed to `renderStudioPageToBlob(..., format, quality)`, and the
success toast shows the actual encoded file size. A pre-export numeric size
*estimate* was deliberately not shipped: it needs a full extra render per
preset change (up to 24 MP pages) for an estimate the toast then supersedes
with the exact size. Note: `blob.type` is unchecked — engines without WebP
`toBlob` support would download a PNG named `.webp` (recorded concern).

## 9. Task 20 — brush-eraser / object-remover seam note (entry criterion)

Brief assumption: painting an ROI into `eraseMaskSrc` and handing it to the
existing object-remover run. Verified seam differs in two load-bearing ways;
Task 20 proceeds on the seam below (no new model/worker; canvas-2D only).

1. **`eraseMaskSrc` is a keep-mask, not a remove-ROI.** `StudioLayer.eraseMaskSrc`
   (`lib/studioTypes.ts:256`) belongs to the existing *pixel* eraser:
   `initEraserSession` (`components/StudioEditor.tsx:2252`) seeds a white
   mask canvas (or reloads `eraseMaskSrc`), erase strokes use
   `destination-out`, restore strokes repaint white, and the live composite
   is `original × mask` (painted areas become transparent). On stroke-up the
   composite is the layer `src`/`blob` and the mask data-URL is
   `eraseMaskSrc`. Inverting that mask (alpha < 128) therefore yields exactly
   the painted ROI for object removal — no parallel mask store is needed.
2. **The Apps-drawer handoff cannot take a mask.** `AppsDrawer` AI Studio
   lists "Magic Eraser" → `onOpenAiTool('object-remover')`
   (`components/editor/StudioSideDrawers.tsx:1404,1411`) →
   `StudioEditor.openAiTool` (`:2086`) builds a `File` from the layer and
   renders `ObjectRemoverWorkspace` fullscreen (`:4262`) with only
   `initialFile` + `onApplyToCanvas`. That workspace has its *own* brush and
   repaints the ROI from scratch; there is no mask prop. The reusable run
   API is `runObjectRemover(sourceCanvas, MaskData|VectorMaskInput, runner,
   progress, signal)` in `utils/ai/pipelines.ts:134`, where `runner` comes
   from `useAiTool('objectRemover')` (`hooks/useAiTool.ts:37`, same shared
   worker machinery the workspace uses).
3. **Coordinate path already exists.** `StageCanvas` overlay
   (`components/editor/StageCanvas.tsx:1519`) reports normalized `u,v` for
   the eraser target layer; `handleEraserPointer` clamps them to 0..1
   before scaling to mask pixels. Brush size is 4..120 (panel) with a
   source-pixel radius derived per image; Task 20 adds an explicit upper
   clamp so an oversized brush cannot exceed half the smaller mask side.

Task 20 implementation on this seam: reuse the pixel-eraser paint session
as the ROI painter; a new "Remove painted area with AI" action in
`PixelEraserPanel` inverts the session keep-mask into a `MaskData`, runs
the existing `runObjectRemover` on the pristine `originalSrc` canvas, and
on success replaces the layer `src`/`blob` (and `originalSrc`, so a reopened
eraser does not resurrect pre-AI pixels) with an undo snapshot taken first;
`eraseMaskSrc` is cleared. On failure the pixel-erase composite/mask stay
as-is (Reset Edits still restores). Known pre-existing issue, **not** fixed
here (Task 11 deferred minor): `resetSlotLayer` (`lib/studioTypes.ts:611`)
does not clear `eraseMaskSrc`, so opening the eraser on a reset slot can
apply a stale keep-mask to the placeholder/new image; noted, out of scope.
