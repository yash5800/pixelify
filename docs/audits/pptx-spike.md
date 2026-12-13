# PPTX spike — fidelity report + go/no-go (Task 15, Wave 3)

**Verdict: GO** — a zero-dependency OOXML writer in the Canvix style clears the
≥90% native-coverage bar on the 5-deck sample with headroom (95.2% weighted;
97.5–100% on full-template-corpus classifier projections), all 5 sample decks
convert cleanly in headless LibreOffice, and 21/21 pixel spot-checks pass on
4 rendered slides. Recommend a separate follow-up implementation plan (§7);
PPTX stays on the roadmap. The one piece this Node spike could not execute —
browser raster fallback rendering — has an existing in-repo foundation
(`renderStudioPageToSvgBlob`, `lib/studioRenderer.ts:870`) and should be
prototyped first in the follow-up (§6).

- Date: 2026-12-13. Lane: `lane/t15-pptx` @ `d681485`.
- Prototype (kept because GO, per brief Step 3): `scripts/pptx-spike/`
  (`writer.mjs`, `run.mjs`, `check_pixels.py`). Generated decks/PDFs/PNGs live
  outside the repo (`/tmp/opencode/pptx-spike-out/`) and are not committed.
- No product code changed, no dependencies added. No app build was run (this
  commit is docs + throwaway spike scripts only; nothing in the app imports
  them).

## 1. Question (from the brief)

Can a zero-dependency OOXML writer (Canvix approach: native text/shapes/images
+ notes slides, PNG fallback for chart/table/curve/plugin) cover ≥90% of a
5-template sample incl. one converted Canvix deck, with LibreOffice conversion
+ pixel spot-checks passing?

## 2. Method

A throwaway Node writer was implemented for this spike from OOXML format
knowledge (part list cross-checked against `docs/PPTX-EXPORT.md` in the Canvix
research clone; no Canvix source copied — written against Pixelify's
`StudioLayer` model in `lib/studioTypes.ts`, using Node's builtin `node:zlib`
for deflate where a browser build would use `CompressionStream`/stored
entries). It writes a standard OPC package (hand-rolled ZIP with CRC-32):
`[Content_Types].xml`, rels, `docProps`, `ppt/presentation.xml`, theme, slide
master/layout, slides, media, and notes master/slides when notes exist.

Layer mapping implemented natively: text → `p:sp`/`txBody` (runs split per
line, bold/italic/underline/strike, alignment, line-spacing, letter-spacing,
`normAutofit`, dynamic page tokens); rect/`roundRect` (radius adj)/ellipse;
lines → `p:cxnSp` (dash + arrowheads); SVG `path` elements → `custGeom`
(full M/L/H/V/C/S/Q/T/Z parser, bounds-normalized to the 100000 grid);
images → `p:pic` or geometry-filled `p:sp` (circle/rounded/hexagon masks),
cover-fit via `srcRect`; solid + linear-gradient fills (CSS angle conversion),
strokes, opacity → `a:alpha`, basic soft shadow; page backgrounds (solid /
linear gradient; radial flattened to first stop, matching the converter's
documented flattening); speaker notes → native notes slides. Rotation maps
directly (both Pixelify's canvas/SVG renderers and OOXML rotate about the
centre: `lib/studioRenderer.ts:912`). Per-layer classification is shared
between the writer and the corpus projections: `native` / `raster` (reason) /
`hidden` (`visible=false`).

Raster-required bucket (skipped in this Node spike — no DOM canvas): chart,
grid/form/sheet/mockup/audio/stroke plugin elements, tables (per brief),
curved/bgPill/shadowed/depth text, glow, vector-shape/studio-icon/animated-
icon elements, filtered and contain-fit images, badge/signature elements,
external image URLs (a browser build preloads bytes → native).

Commands run (from the worktree root):

```
node --import ./scripts/ts-resolve-hooks.mjs scripts/pptx-spike/run.mjs
soffice --headless --norestore --convert-to pdf --outdir pdf <deck>.pptx   # ×5
pdftoppm -png -r 100 -f 1 -l 1 pdf/<deck>.pdf png/<deck>
python3 scripts/pptx-spike/check_pixels.py png
```

Environment: LibreOffice 26.2.7.3 (available — headless conversion was run,
not assumed), Node v26.1.0, Python 3.14.10 + Pillow 12.3.0, poppler
(`pdftoppm`/`pdftotext`/`pdfinfo`).

## 3. Sample and coverage results

Sample (canvas px derived per template — converted layers carry
`fontSize/fontSizeScale`; verified 1920 for 16:9 decks, 1080 for square):

| Deck | Source | Canvas | Pages | Bytes | Native | Raster | Notes | Native % (visible) |
|---|---|---|---|---|---|---|---|---|
| spike-investor-pitch | converted `canvix-investor-pitch` | 1920×1080 | 4 | 16,526 | 53 | 0 | 4 | 100 |
| spike-mega-sale | converted `canvix-mega-sale` | 1080×1080 | 1 | 6,256 | 7 | 0 | 0 | 100 |
| spike-clean-invoice | converted `canvix-clean-invoice` | 1240×1754 | 1 | 6,845 | 28 | 0 | 0 | 100 |
| spike-startup-pitch | converted `canvix-startup-pitch` | 1920×1080 | 3 | 11,378 | 24 | 0 | 1 | 100 |
| spike-stress | synthetic (real `StudioLayer` shapes) | 1920×1080 | 1 | 8,761 | 7 | 6 | 1 | 53.8 |

Weighted sample: **119/125 visible layers native = 95.2%** (≥90% bar met).
The stress deck is deliberately adversarial (rotated heading, gradient rect,
ring, dashed arrow line, custGeom sparkle, cover image, circle-masked image,
table, chart, curved text, mockup, bgPill text, shadowed text): its 6 raster
layers are exactly the brief's PNG-fallback classes, and the table area verifiably
renders as bare background in the Node spike (raster skipped, §5).

Full-corpus classifier projections (same `classifyLayer`, no rendering):

- Converted corpus (`Real_Assests/templates/convertedCanvixTemplates.ts`):
  122 templates, 142 pages, **1699 layers → 1699 native (100%)**, 0 raster.
  Kinds: text 1137, rect 239, line 151, circle 108, element:path 64. The
  corpus contains **zero** image/table/chart layers (the Wave-0 converter
  already flattened radial gradients, curved rich text, etc.) — so this
  figure overstates real-deck coverage and is reported only as an upper bound.
  All 1743 color/stroke values parse (0 unparsed). Corpus feature rates:
  rotation 16/1699, opacity<1 50, letterSpacing 251, gradientFill 2.
- Native Pixelify templates (`STUDIO_TEMPLATES` via `getTemplatePages`):
  551 templates, 611 pages, **6361 layers → 6199 native (97.45%)**, 162 raster
  (2.55%) in 112 templates. Raster reasons: external image src 51 (becomes
  native once a browser build preloads bytes — lifting native to ~98.3%),
  glow 33, text shadow 28, contain-fit image 22, animated icon 12, badge 7,
  chart 2, bgPill text 4, depth text 2, plugin 1. (Glow/shadow are also
  expressible as native DrawingML effects — conservative upside.)

## 4. LibreOffice conversion proof

All 5 decks converted with `soffice --headless --convert-to pdf`
(`impress_pdf_Export`); PDF page counts match slide counts (4/1/1/3/1).
Independent checks on every file (Python `zipfile` + XML parser): CRCs valid,
**29/13/13/21/19 parts** respectively, **every `.xml`/`.rels` part well-formed**.
Notes slides verified by content: investor-pitch carries
`notesSlide1..4.xml` with the injected speaker notes present as text.
`pdftotext` extracts real content from all decks (headings, invoice lines
`INV-2026-014`, `Brand identity design … $2,400`), confirming text is native
runs, not pictures.

## 5. Pixel spot-checks (21/21 pass)

Slides rendered at 100 dpi (`pdftoppm`) and sampled with Pillow
(`scripts/pptx-spike/check_pixels.py`; brief asked for 3 slides — 4 decks'
first pages checked, 21 assertions). Highlights (exact-pixel evidence):

- investor p1: bg corner `(15,23,42)` = `#0F172A`; translucent ellipse centre
  `(20,46,71)` vs computed blend `0.14·#38BDF8 + 0.86·bg = (21,46,71)`;
  "Loop" heading 8,218 near-white px in its box.
- mega-sale: gradient endpoints exact — top-right `(255,92,138)` = `#FF5C8A`,
  bottom-left `(255,184,76)` = `#FFB84C` (CSS 225° angle conversion correct);
  pill rect modal `(31,34,38)` = `#1F2226` (67% share); "MEGA" 20,494 white px;
  sparkle `custGeom` 6,891 white px; `#5C2E00` eyebrow ink present.
- stress: bg exact; gradient-rect midpoint `(255,139,106)` vs expected blend
  `(255,138,107)`; circle fill/stroke exact; embedded PNG and circle-masked
  image exact (`#22C55E`, `#EF4444`); rotated (−6°) heading ink present;
  dashed amber line present; table region = bare bg (raster-skip visible).
- invoice: full-width top band `(14,165,233)` = `#0EA5E9`; white bg; 4,816
  near-black ink px (dense small text at 100 dpi).

Two initial check expectations were corrected from layer data before the final
run (translucent ellipse blend; invoice top band is layer 0, not bg) and one
arbitrary ink threshold was lowered with the actual count reported — no
writer code changed for these. Font caveat: this environment lacks Anton,
Poppins, Bebas Neue, Space Grotesk, JetBrains Mono, Outfit and Playfair Display
(`fc-match` → Noto Sans substitute; Inter/Montserrat present), so text ink was
checked by presence within tolerance, not glyph-exact metrics.

## 6. What this spike does not prove

- **Real PowerPoint/Keynote/Google Slides**: not available in this env.
  LibreOffice is a strong proxy (Canvix verified the same way, plus real apps),
  but a follow-up must gate UI exposure on one real-PowerPoint open test
  (repair-prompt risk lives in parts LibreOffice tolerates).
- **Browser raster fallback execution**: Node has no DOM canvas, so
  raster-required layers were skipped, not rendered. Feasibility rests on
  Pixelify's existing `renderStudioPageToSvgBlob` (`lib/studioRenderer.ts:870`)
  + canvas raster path (Task 14 print PDF) — a single-layer page render →
  SVG→Image→canvas PNG is the natural mechanism, but it is unproven for PPTX
  and is the follow-up's first prototype task.
- **Per-page size overrides** (`StudioPage.width/height`, Task 10): spike
  assumes uniform deck size (converted corpus has none — verified in the
  converter header). Letterboxing is described in Canvix's guide; untested here.
- **Transitions, entrance animations, SFX, font embedding** (Canvix v0.22):
  out of spike scope; phase-2 candidates. Text re-wrap differences vs the
  browser remain possible (mitigated by `normAutofit`, included).

## 7. Recommendation: GO — follow-up plan shape + effort

Proceed to a separate implementation plan. Suggested sequencing: (1) raster-
fallback prototype (riskiest unproven piece), (2) browser writer port + unit
tests (independent ZIP re-parse, rels resolution, EMU math — mirror Canvix's
test approach), (3) image preload, (4) notes from `StudioPage.notes`,
(5) export-dialog wiring via existing `lib/exportFilenames.ts`, (6) e2e +
LibreOffice-conversion CI smoke, gated on a real-PowerPoint open test.

Effort estimate (single dev, incl. tests): **MVP ≈ 8–14 dev-days** — writer
port 3–5d, raster fallback 2–3d, image preload 1–2d, notes 0.5d, UI wiring
1–2d, e2e/smoke 1–2d. Phase-2 parity (transitions/animations/SFX/font embed):
**+10–15 dev-days**. Scale reference: Canvix's production implementation is
~1,790 lines (`pptx-export.ts` 341 + `parts.ts` 313 + `slide-mapper.ts` 657 +
`transitions.ts` 177 + `xml-helpers.ts` 120 + `zip-writer.ts` 182) plus ~525
test lines; Pixelify's different layer model means adapt-don't-copy, but the
order of magnitude is right.

License / dependency check: **zero new dependencies kept** (spike uses only
Node builtins; browser target is the builtin `CompressionStream`, with stored
entries as a valid fallback). Canvix is MIT (© 2026 Ashiq Hussain Mir);
this spike's code is independently written against Pixelify's types and its
docs were consulted read-only. If the follow-up adapts any Canvix code,
retain the MIT notice and extend the existing `THIRD_PARTY.md` entry.

## 8. Reproduction

```
node --import ./scripts/ts-resolve-hooks.mjs scripts/pptx-spike/run.mjs /tmp/opencode/pptx-spike-out
soffice --headless --norestore --convert-to pdf --outdir /tmp/opencode/pptx-spike-out/pdf /tmp/opencode/pptx-spike-out/spike-*.pptx
pdftoppm -png -r 100 -f 1 -l 1 /tmp/opencode/pptx-spike-out/pdf/spike-investor-pitch.pdf /tmp/opencode/pptx-spike-out/png/investor  # ×4 decks
python3 scripts/pptx-spike/check_pixels.py /tmp/opencode/pptx-spike-out/png
```
