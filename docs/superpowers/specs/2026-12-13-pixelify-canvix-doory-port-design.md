# Pixelify gap-port from Canvix + Doory (Direction A)

Date: 2026-12-13
Status: approved 2026-12-13 (Direction A; partner decisions below). Plan only; no product code is part of this step.

## Intent

Pixelify already is a browser design + AI photo studio. The question behind this
design is narrower than "build a Canva clone": **which proven features and
templates from two mature open-source editors (Canvix, Doory) are worth porting
into Pixelify's existing Studio, in what order, under what license terms — and
what should deliberately not be ported?**

The human partner chose **Direction A: port into Pixelify** (see Approaches).
Canvix and Doory are reference implementations to mine, not bases to fork.

Success looks like: a reviewer can read this document plus the evidence
appendices and write an implementation plan wave-by-wave without asking the
partner anything except the few "theirs" questions listed at the end.

## Goals

- Reach feature/template parity where it serves Pixelify's audience (photo-led
  designs: social posts/stories, thumbnails, posters/flyers, invitations,
  resumes/docs, print/photo products) without destabilising the current editor.
- Gain Canvix's depth where it is cheap and clean: a large hand-authored
  template library with computed variants, smart (field-filled) templates with
  bulk fill, and a mature export/asset vocabulary.
- Gain Doory's depth where it is cheap and clean: a serious size-preset
  taxonomy (incl. print/photo/passport/merch), placeholder photo slots,
  print production (bleed/crop marks), structured multi-page export naming/ZIP,
  and its CC0 asset corpora.
- Keep every license obligation explicit and machine-checkable (manifests in
  the repo), so a future contributor cannot accidentally ship restricted code.

## Non-goals

- No re-platforming: Pixelify stays Next.js (App Router) on Vercel, Fabric-based
  `StudioEditor`/`StageCanvas`, Supabase only for the existing visitor/
  leaderboard/rewards/share-image surface, IndexedDB for designs.
- No Django/Postgres/Yjs backend (Doory), no Konva/Prisma backend (Canvix),
  no new always-on services in Waves 0–5.
- No forced accounts, no cloud photo upload as a default path. Local-first,
  no-account design creation is a product commitment (see Constraints).
- No copying of Doory code or its 10 template documents unless the partner
  explicitly accepts the Attribution Assurance License credit obligation
  (then the credit ships in-app; see Licenses).
- No CMYK print pipeline, no template marketplace, no plugin sandbox, no
  real-time collaboration, no MCP/agent server in Waves 0–5 (deferred spike
  only — see Deferred).
- No stock-photo/video/sound connectors in this program (partner decision:
  local-only). Stock is deferred behind a future decision; see Deferred.
- No claim that ported templates are Pixelify-originals where they are
  MIT-derived from Canvix; attribution is retained in `THIRD_PARTY` notices.

## Anti-goals

- Breaking existing projects: every schema change (per-page sizes, project
  organisation fields, new layer kinds) must migrate IndexedDB projects
  losslessly, with the current project-JSON export/import as the escape hatch.
- Privacy regression: template/stock features must not silently upload user
  photos. Stock search returns URLs/copies chosen by the user; AI stays
  on-device unless a later wave explicitly adds a BYO-key server feature.
- Library bloat without quality: Do not import 27,500 icons or 1,615 presets
  wholesale into the bundle. Curate, lazy-load, and measure bundle impact.
- Duplicating what Pixelify already has (see Current state) under new names.

## Constraints

- **Privacy/product:** on-device AI (upscaler, BG remover, object remover,
  face enhancer, colorizer), anonymous use, local projects in IndexedDB.
  Pixelify is deployed on Vercel; COOP/COEP headers exist only on
  `/upscaler` and `/bg_remove` (AdSense tradeoff already accepted).
- **Editor reality today:** `components/StudioEditor.tsx` (~3,747 lines) +
  `components/editor/StageCanvas.tsx` (~2,425) + drawers; custom
  `StudioLayer` renderer (`lib/studioRenderer.ts`), not raw Fabric objects
  end-to-end. Any port must target this layer model, not an assumed Fabric API.
- **Scale limits already enforced:** custom canvases 64–8,192 px/side,
  24 MP cap (`lib/studioFormats.ts`). Mixed page sizes and print sizes must
  respect these caps per page.
- **Theme:** repo `DESIGN.md` (Framer dark-canvas system + Pixelify Workspace Extension) is binding for all new UI surfaces in this program — canvas `#090909`, surfaces `#141414`/`#1c1c1c`, hairline `#262626`, accent `#0099ff` selection/focus only, white pill CTAs, 44px targets, 150–180ms ease-out, reduced-motion honored. Existing untouched surfaces are not restyled wholesale.
- **Testing reality:** Pixelify has node-based script tests
  (`scripts/*.test.mjs` for model parts/downloads) but no Playwright editor
  suite today; Canvix/Doory test counts (below) are reference, not inherited.

## Licenses (load-bearing)

| Source | Terms | What it permits here |
|---|---|---|
| Canvix code + templates (© 2026 Ashiq Hussain Mir) | MIT | Copy/adapt code, template definitions, stickers/illustrations/graphics into Pixelify with the copyright + permission notice retained. Fork/commercial use allowed. No trademark rights in "Canvix". |
| Canvix assets | lucide icons ISC; 16 SFX CC0; 42 bundled photos claimed license-free/AI-generated (no per-file manifest); Google Fonts per-family OFL/Apache | Keep ISC/CC0 notices; treat photos cautiously (verify or replace before relying commercially); fonts keep per-family notices. |
| Doory code + 10 templates + app assets | Attribution Assurance License (GPG-signed) | Commercial use allowed **only** with licence+NOTICE carried and the credit *"Doory by Siam, creator and maintainer of Doory, https://github.com/shaongitbd/doory"* displayed prominently in the running app, every launch/on pages. **Default plan: do not copy AAL code/templates.** |
| Doory CC0 corpora | CC0-1.0 | Freely reuse: generated shapes (168), generated graphics (404), audio library (112 tracks), 5 template photos, test fonts. No attribution required (keep manifest anyway). |
| Doory runtime packs (not in repo) | Lucide ISC/MIT, Tabler/Phosphor/Bootstrap/Heroicons MIT, Material/Noto Apache-2.0; brand logos are trademarks (excluded by default upstream) | May fetch at runtime with notices; never bundle brand-logo packs. |
| Stock (both projects) | Pexels/Pixabay (free, attribution stored, no unchanged resale), Unsplash, Freesound (CC0 default / CC-BY with credit; commercial API needs agreement) | Connector code is ours/MIT-derived; fetched content keeps provider terms + durable per-item attribution. |
| Models | Pixelify ONNX weights via Hugging Face (existing); Doory U²-Net weights unlicensed-upstream (risk documented upstream) | Keep Pixelify's existing model provenance; do not adopt Doory weights without separate review. |

Every wave ships a license manifest update (`THIRD_PARTY.md`-style file or
extended existing notices) listing source, license, and files touched.

## Evidence base (complete study, condensed)

Both repos were read completely (static, read-only; no builds/tests were run,
so runtime behaviour is code/doc-grounded, not executed). Full inventories:
Canvix v0.36.0 and Doory @ `67b587b`.

### Canvix — what it is

Free/open-source Canva alternative. Next.js 16 + React 19 + TypeScript,
Konva/react-konva canvas, Zustand (structural sharing, O(1) snapshots),
Prisma (rust-free WASM client) + PostgreSQL (jsonb designs, bytea media),
SSE collaboration (Postgres event log, no WebSocket server), home-grown
scrypt auth + DB sessions (no email/OAuth), server-side AI provider layer
(`z-ai-web-dev-sdk`, 5 capability slots text/vision/image/imageEdit/video,
BYOK per-user keys resolved first), local ONNX BG removal
(`@imgly/background-removal`). Deploys to Vercel/any Node, Cloudflare Workers
(OpenNext), Netlify, Docker/GHCR, Windows installer. ~849 files, ~164k lines;
142 unit-test files (~1.8k cases, project claims 1,947), 54+ Playwright specs,
38-assertion MCP e2e. No TODO/FIXME in `src`; gaps live in `ROADMAP.md`.

Pages: `/` (landing + dashboard SPA shell), `/design/<id>`, `/admin*`
(overview/users/AI config/logs/settings). No billing, no teams/workspaces.

### Canvix — editor/features (all implemented)

- **Document model:** `Design{width,height,pages[]}`; `PageData{background,
  elements[], transition?, notes?, width?/height?}`; 19 element kinds:
  text, rect, ellipse, triangle, star, polygon, line, path, stroke, image,
  sticker, group, table, frame, embed, audio, video, plugin, chart
  (`src/lib/types.ts`).
- **Canvas:** split layers (artwork vs chrome), pan/pinch/wheel zoom, marquee,
  snapping (page/edges/elements/manual ruler guides/grid), rulers with
  drag-out per-page guides, touch (24px handles, long-press, double-tap zoom).
- **Panels (11 rail tabs):** Templates, Elements, Text, Brand, Uploads,
  Photos, Videos, Audio, Tools, Projects, Apps. Context PropertiesBar is the
  real capability surface: 370-family font catalog (63 preloaded, on-demand
  rest, custom uploads, site fonts, PDF TTF subsetting), colour menu with
  gradients, B/I/U/S/case, spacing, **10 text effects**, curve −180°…180°
  text-on-path, lists, auto-fit, RTL, rich-text spans (with documented limits:
  curved text ignores spans; whole-box collab LWW), shape fill/gradient/
  border/radius, line arrows, image crop/mask (10 shapes + parametric)/
  adjust/filters (8 presets + intensity), table editor, frame fill, embed
  cards (YouTube/Maps/link — styled cards, not iframes), native charts
  (bar/line/donut/scatter + spreadsheet editor), audio/video props +
  **Beat Sync**, Position popover (order/align/W-H-X-Y-rotate/ratio lock),
  group/ungroup, even distribute.
- **Assets:** 562 offline lucide icons (ISC) + Iconify proxy (200k+);
  48 illustrations (6 packs); 137 authored vector stickers (11 packs) + 40
  emoji; 42 bundled photos (7×6); stock photos/videos (Pexels/Pixabay,
  key-gated, attribution stored on element), Freesound audio (CC0 default),
  16 CC0 synth SFX, mic voiceover; uploads library (chunked, sha256 dedupe,
  quota, magic-byte finalize).
- **AI:** ImageAI panel (BG remover local/provider, Magic Eraser provider,
  Enhance provider, upscale 2×/4× provider-or-local Lanczos, brush eraser
  local pyramid-diffusion inpaint, auto-adjust, alt-text); Magic Layers
  (vision decomposition into editable layers with confidence);
  Magic Resize (12 channel presets, copy+relayout); Translate design (24
  languages incl. table cells); in-editor agent (50 tools, spatial planner,
  audit/vision critique, undoable `design-actions` — 53 action types);
  autonomous DesignAgent pipeline (spec→compile→critique≤3 revisions);
  Magic Write/image-gen/video-gen via provider slots; 14 kill-switches;
  per-IP rate limits + usage logging.
- **Collab/projects:** share links are binary (ownerless = link-editable;
  owned = view-only for others; no roles/password/expiry), presence/cursors,
  threaded pinned comments, offline-safe HLC element-LWW + tombstones +
  IndexedDB queue, server merge; folders, trash/restore, versions (30/design),
  brand kits with apply-to-page, save-as-template (user templates),
  system clipboard envelopes, ~72 API routes, scoped API keys (`mcp`,
  `designs:read`; `designs:write` reserved/unenforced), MCP server
  **23 tools in code** (README table's 21 is stale) incl. `generate_design`,
  `vision_ground`, `add_chart`.
- **Export (all client-side, unwatermarked):** PNG/JPG/WebP (1–3×,
  transparency for PNG/WebP, quality presets + size estimates), true-vector
  SVG, vector-text PDF (subset fonts, raster fallbacks), PPTX (native objects
  + notes slides, zero-dep OOXML; unsupported → PNG snapshots), GIF (hand-rolled
  GIF89a/LZW, caps), video MP4/WebM (MediaRecorder vs WebCodecs engines,
  moving video elements, audio mux). No ZIP batch, no print bleed/crop marks,
  no PPTX/PDF/SVG import, no portable design file.
- **i18n:** UI string catalog with one shipped locale (Korean) + checker;
  design-translate covers 24 languages. Admin console, rate limits
  (in-memory/per-instance), security headers with **report-only** CSP,
  observability (opt-in JSON logs, `/api/health?v=2`, error webhook).
- **Known ceilings (upstream-documented):** `z-ai-web-dev-sdk` lock-in across
  all AI slots; op-level undo sync clobbers concurrent edits; per-connection
  DB polling; table cells are `{text,fill,bold}` only; media in Postgres bytea;
  Workers bundle near 3 MB cap; no email/password-reset/OAuth/teams/2FA.

### Canvix — templates (exhaustive)

**366 total = 122 hand-authored + 244 computed variants** (`src/lib/templates/`,
assembled in `index.ts`). Variants are deterministic module-load transforms:
Aurora (hue-rotate colourway, `-aurora`) and Ink (same-category font swap,
`-ink`) per base template. Seeded to DB by slug-upsert; `badge:'premium'|'new'`
is a quality label, never a paywall.

| Collection file | Base | Contents |
|---|---|---|
| `collection-v07.ts` | 60 | 11 starters + 5 docs/office + 5× 2026-trend + 39 premium |
| `collection-v08-social.ts` | 14 | podcast quote, listing, bootcamp, restaurant, lookbook, webinar, LinkedIn, recipe, birthday, Black Friday, playlist, motivation, flash-sale, grand opening |
| `collection-v08-decks.ts` | 8 | investor pitch, marketing plan, course, agency portfolio, quarterly, demo day, nonprofit, product launch |
| `collection-v08-print.ts` | 9 | wedding invitation, gym flyer, café menu, concert poster, yoga flyer, gift certificate, business card, open mic, moving sale |
| `collection-v08-docs.ts` | 9 | executive/creative resumes, cover letter, proposal, invoice, newsletter, whitepaper, agenda, press release |
| `collection-v08-thumbnails.ts` | 7 | gaming, tech review, vlog, tutorial, podcast, fitness, cooking |
| `collection-v08-logos.ts` | 3 | roastery badge, nova labs, monogram salon |
| `collection-v17-fields.ts` | 12 | **smart templates** (see below) |

By category (base → with variants): social 36→108, print 28→84, document
22→66, presentation 17→51, thumbnail 12→36, logo 7→21. Dominant sizes:
A4 portrait ×26, 1080×1080 ×17, 1920×1080 ×17, 1280×720 ×12, story ×8,
1080×1350 ×8, business-card ×7. Mostly single-page; decks multi-page.

**Smart templates:** 12 templates declare `fields:[{key,label,example}]` with
`{{key}}` markers (certificates ×4, business cards ×3, quote posts ×2, event
flyer/story ×2, invoice ×1). Filled via editor dialog, CSV bulk fill
(≤500 rows → one design/row), or REST `POST /api/templates/[slug]/fill`.
`fillTemplateFields()` is pure and never mutates the template.

Open/edit flow: dashboard card → example-filled copy → new design; editor
Templates panel → preview modal → Apply replaces pages in place (snapshot
first, undoable, collab event). Size presets separate from templates:
8 quick cards + 60 in 5 groups + 12 Magic-Resize channels.

### Doory — what it is

Browser design editor (posters, social, stories, slides, invitations,
resumes, thumbnails, business cards). Frontend: React 19 + TS + Vite,
**Fabric.js 7.4**, Yjs, Zustand, TanStack Query; engine-owned per-page
Fabric canvases with panel/command/toolbar/object-kind registries. Backend:
Django (pinned `>=6.1.2,<6.2`; docs drift says 5.x) + DRF + Channels +
PostgreSQL (+optional Redis/S3), Playwright/Chromium + ffmpeg for server
exports, ONNX Runtime Web for BG removal. 15 apps: accounts (email/Google/
OIDC), ai (provider proxy; **single task: background-removal**), apitokens
(8 scopes), assets (stock/upload/video jobs), brand, collab (Yjs/pycrdt,
WS rooms), core (health/config/OpenAPI), designs (doc-ops engine: 17 ops
incl. `add_vector` from bounded `M/L/Q/C/Z`), elements (packs), exports
(no models; Chromium workers), fonts (Fontsource sync, max 253 families),
gallery (templates), mcp (**47 tools**), presets, sharing (roles/password
links + comments). Deploy: Docker Compose (db/api/realtime/web, profiles
mcp/ai/redis), Railway one-container, or manual nginx/systemd. ~993 FE
files/~120k lines + ~528 BE files/~83k lines; ~2,778 backend + ~2,835
frontend test calls, 85 e2e specs (counts are static greps, not runs).
CI is manual-dispatch only. Zero TODO/FIXME; "incomplete" = opt-in/off-by-
default (MCP, server image/video export) + empty-until-synced content.

Routes: marketing `/ /templates /templates/:slug /features /faq /contact`;
auth `/login /signup /forgot-password /reset-password /verify-email`;
guest `/create /local/:localId` (IndexedDB, `.doory` backup, migrate on
signup); account `/design/:id`; shared `/s/:token` (view/comment/edit +
optional password); dashboard `/dashboard*` (designs/folders/starred/
templates/brand/uploads/trash/settings). Latest commit adds private-instance
gates `SIGNUP_ENABLED` / `GUEST_ACCESS_ENABLED`.

### Doory — editor/features (all implemented unless noted)

- **Document:** schema v1, px@96dpi; `DoryDocument{width,height,unit,pages[],
  audioTracks?,meta?}`; `DocPage{…,width?,height?,background,objects[],
  notes?,durationSec?,guides?,transition?}` — **mixed page sizes supported**;
  MAX_PAGES=100, MAX_DIMENSION=20000. Backgrounds solid/gradient/image.
- **Kinds:** qr, image-grid, placeholder, element (catalog SVG, recolourable),
  video (poster+clip), image, text (curve+effects+shrink-fit), line (custom,
  arrowheads), shape (incl. 14 path shapes), group/selection; unknown kinds
  round-trip. **No freehand/pen tool**; vectors via SVG import or MCP
  `add_vector`. Charts are static recoloured SVG inserts (not live data);
  no table object.
- **Text/fonts:** heading/sub/body presets, 6 pairings, curved text
  (`CURVE_MAX=400`), lists, case, RTL detection, effects; bundled fonts +
  Fontsource catalog (253 max, weights 300–900, on-demand weight download),
  user font uploads, missing-font notice.
- **Media:** crop (ghost frame), masks (9 shapes + custom path), filters
  (brightness/contrast/saturation/hue/blur/vignette/grayscale/sepia), effects
  (shadow/outline/glow/highlight), **placeholder slots** (frame stays, photo
  moves inside, reset), image grids (7 presets), QR, stock photos
  (Unsplash/Pexels/Pixabay) + videos (Pexels/Pixabay, ffmpeg poster/transcode),
  Freesound audio; video clips with trim/split/blurred-bg/detach-audio;
  audio tracks (music/voiceover/SFX/upload; trim/fade/loop/duck/credits).
- **Motion/present:** 27 enter/exit + 12 emphasis presets (+ text subunits),
  16 page transitions; presenter with notes/timing/auto-advance/second
  window/laser/blackout.
- **Projects:** nested folders, star, trash (30-day purge), versions
  (auto/10 min, prune 50 auto/100 manual), uploads library (quota/tagging),
  brand kits (≤20 UI), comments (pinned/threaded/resolve), share links
  (role/password/expiry/counters/lockout), realtime co-edit (signed-in in
  rooms), bulk-create from template fields, template apply modes
  (replace/replace-resize/add/add-all), `.doory` portable archives.
- **Export:** browser PNG/JPG/WebP/SVG/PDF/MP4/WebM/GIF; server AVIF,
  vector PDF (Chromium over editor-rendered SVG + pypdf boxes), print PDF
  (bleed/crop marks, booklet imposition), image optimiser; multi-page ZIP;
  structured or simple (page-title) filenames. No CMYK. MP4 audio is Opus.
- **AI (narrow):** BG removal (U²-Net-p 4.6 MB default or U²-Net 176 MB,
  worker, matte feathering) device-or-server; provider proxy machinery
  (encrypted secrets, quotas, SSRF policy) with only the BG-removal task
  defined; upscale is classical Lanczos-3 (**not neural SR**) 2×/4× + pixel
  mode. No object remover/face/colorize equivalents — Pixelify is ahead here.
- **Content sync (fresh installs start empty):** templates/fonts (≈100–253
  families)/elements (**~27,500 icons/emoji/illustrations, 120–130 MB**)/
  shapes+graphics (CC0 generated: 168 + 404)/BG model/audio (112 CC0 tracks,
  ~7 MB) via management commands or first-boot env flags.
- **i18n:** en/de/zh-CN/zh-TW, 2,657 static keys/locale + 299 function
  strings, lazy bundles, locale switch without editor remount.
- **Ceilings:** Chromium server export is heavy/long-running (2-way
  concurrency, 100 s image / 300 s video budgets); fresh-install sync takes
  first-start minutes; i18n surface drift risk; several security-critical
  areas (SVG sanitise, SSRF pinning, share throttling, Yjs update budgets)
  are intricate.

### Doory — templates + presets (exhaustive)

**Only 10 starter templates** (`backend/data/templates/<slug>.json`, Fabric
JSON + `.webp` thumbs + `manifest.json`, generated by
`frontend/scripts/templates/` via `npm run templates:build`):

| Slug | Size | Pages | Category / preset |
|---|---|---|---|
| bold-sale-announcement | 1080×1080 | 1 | social-media / instagram-post ★ |
| serif-quote-card | 1080×1080 | 1 | social-media / instagram-post |
| rooftop-event-story | 1080×1920 | 1 | social-media / instagram-story ★ |
| modern-pitch-deck | 1920×1080 | 3 (notes) | presentations / presentation ★ |
| night-bloom-concert-poster | 1728×2304 (18×24″) | 1 | posters ★ |
| grand-opening-flyer | 816×1056 (Letter) | 1 | flyers / letter |
| botanical-celebration-invitation | 480×672 (5×7″) | 1 | invitations |
| modern-resume | 794×1123 (A4) | 1 | resumes / a4 |
| bold-youtube-thumbnail | 1280×720 | 1 | youtube / youtube-thumbnail |
| clean-business-card | 336×192 | 2 (front/back) | business / business-card |

(★ = featured.) 14 DB categories seeded, 8 populated (cards, logos,
marketing, education, photo-collage, print empty). **Starters carry zero
field tags** — fill/bulk-fill needs objects tagged in the editor first.
Open flows: guest → IndexedDB copy; account → `POST /templates/<slug>/use/`
deep copy (+use_count); editor apply modes as above.

**Size presets:** `backend/data/size_presets.json` — **1,615 presets, 13 top
groups** (social 676 across 46 platform subgroups, print 218, stores 184,
ads 112, video 65, calls 58, merch 50, books 41, docs 54, ui 63, web 35,
logos/icons 29, presentations 30), units px/mm/in, per-size sources cited in
`docs/self-hosting/size-preset-sources.md`; only 7 `is_quick` (presentation,
A4-bleed, 18×24 poster, logo 512², IG post, IG story-safe-zone, YT thumb).
This taxonomy — not the 10 templates — is Doory's template-scale asset.

## Pixelify current state (verified in-repo)

- **Routes:** 43 pages (en + `[lang]` mirrors): AI tools (`/upscaler`,
  `/bg_remove`, `/object-remover`, `/face-enhancer`, `/photo-colorizer`),
  `/create`, `/editor`, `/share/[slug]`, blog/docs/leaderboard/marketing.
  14 API routes (track/stats/leaderboard/identity/profile/rewards/activity,
  IconScout search/preview/add, share CRUD+image+view). Supabase backs
  visitor/leaderboard/rewards only; designs are local.
- **Studio editor:** 8 rail tabs (Templates, Elements, Text, Your Kit,
  Uploads, Tools, Projects, Apps). `StudioLayerKind` is only
  `'text'|'rect'|'circle'|'element'|'image'|'table'|'line'`. Pages share the
  project width/height (`StudioPage` has no per-page size). Comments are
  typed with page/layer anchors + replies/resolved and stored in project
  state. Apps drawer = AI Studio (in-canvas BG removal + handoff to the four
  AI tools), DepthText, Signature, IconScout — capabilities neither reference
  project has as a set.
- **Templates:** 185 exported (`Real_Assests/templates/studioTemplates.ts`
  assembly): 27 in-file starters + 8 docs + 12 motion + 18 platform +
  **100 generated** (10 themes × 10 layouts in `openSourceTemplateSet.ts`) +
  20 premium pilot (enforced unique). Taxonomy is platform-led; the 100
  generated share themes/briefs, so distinct-design count overstates variety
  vs Canvix's 122 hand-authored.
- **Formats:** 43 presets (`lib/studioFormats.ts`): social 33, presentation 3,
  docs-resume 3, photo 2, print 2; platforms IG 6/FB 6/LinkedIn 6/YT 5/X 4/
  Pinterest 4/WhatsApp 2/resume 2/photo 2/print 2/docs 1; safe-zones:
  circle-avatar, story-ui, cover-avatar-left, youtube-banner, facebook-cover.
- **Projects/assets:** IndexedDB local projects + uploads + custom fonts
  (`lib/localProjects.ts`: list/save/read/delete + duplicate-find; **no
  folders/star/trash/versions**). Project JSON export/import exists
  (`lib/studioBackup.ts`). Custom canvases 64–8,192 px, ≤24 MP.
- **Exports wired in StudioEditor:** raster PNG (page/all), multi-page PDF
  (`renderStudioPagesToPdfBlob`), GIF + video (`studioAnimationExporter`),
  doc exports DOCX/Markdown/HTML/PDF (`lib/docExporter.ts`), project JSON.
  `studioRenderer` also has an SVG blob function. **Not wired:** ZIP batch,
  PPTX, print bleed/crop marks, structured export filenames. Deps already
  present: `fabric`, `jspdf`, `gifenc`, `mp4-muxer`, `fflate`-equivalents
  via `docx`; tiptap for doc mode.
- **Assets:** large local corpora in `Real_Assests/` (shapes incl. shaape.co
  sets, stickers, svg-shapes with manifest) + postinstall sync scripts for
  icon packs (Iconify JSON, meteocons/kineticons/kubai/useAnimations).
  No stock-photo/video connector, no audio/SFX library, no Freesound.

### Gap matrix (decides the waves)

| Capability | Pixelify today | Canvix | Doory | Verdict |
|---|---|---|---|---|
| Hand-authored templates | 185 (100 generated from 10 themes) | 122 → 366 w/ variants | 10 | **Wave 1:** convert Canvix 122 + port variant generator; dedupe vs existing 185 |
| Smart/field templates + bulk fill | none found | 12 smart + CSV≤500 + REST | mechanism, 0 tagged starters | **Wave 1:** fields on converted + native templates; CSV fill to IndexedDB |
| User save-as-template | none found | yes (DB) | admin/import | **Wave 1:** save current project/pages as template in IndexedDB |
| Size presets | 43, social-heavy | 60+12 channels | 1,615/13 groups w/ sources | **Wave 2:** rebuild curated taxonomy (sources-cited), keep 43 as quick set |
| Mixed page sizes | no (project-level) | per-page optional | yes | **Wave 2:** per-page size + migration (default = project size) |
| Placeholder photo slots / image grids | partial (frames in Elements?) — audit | frames (fill-to-shape) | slots + 7 grids | **Wave 2:** slots first (passport/product use), grids if cheap |
| Layer kinds | 7 | 19 | ~10 + unknown round-trip | **Staged:** group/chart/frame/video/audio only as waves demand; unknown-kind preservation for converted files |
| Charts (live data) | table layer only | native chart element | static SVG inserts | **Wave 5 (optional):** static-insert first; live chart only if templates need it |
| Text depth (curve/rich/lists/effects) | present in part — exact set to audit in Wave 0 | full (documented limits) | full-ish | **Wave 0 audit → Wave 5 spec**; do not re-spec from memory |
| Fonts | bundled families + custom upload (IndexedDB) | 370 catalog on-demand | 253 sync + on-demand weights | **Wave 5:** expand catalog data-only (OFL subset), keep upload path |
| Stock photos/videos | IconScout only | Pexels/Pixabay key-gated | Unsplash/Pexels/Pixabay | **Deferred (partner decision: local-only)** — no connectors in Waves 0–5 |
| Audio/SFX/voiceover/beat-sync | none | 16 CC0 SFX + Freesound + beat | 112 CC0 tracks + Freesound | **Wave 4:** CC0 packs (both sources license-clean); beat-sync only with animated export |
| Print production | none | none (roadmap) | bleed/crop/booklet, TrimBox | **Wave 3:** browser PDF bleed/crop first; booklet only on demand |
| Exports | PNG/PDF/GIF/video/DOCX/MD/HTML/JSON | + SVG/PPTX/WebP/transparent/quality-estimates | + AVIF/ZIP/filenames/optimiser | **Wave 3:** SVG-in-UI, ZIP, filenames, WebP/transparency audit, PPTX spike |
| Project organisation | list/save/delete | folders/trash/versions | folders/star/trash30d/versions | **Wave 4:** IndexedDB schema v2 (star/trash/versions/folders) |
| Comments/share | local comments; share = image slug | threaded, link-edit model | roles/password/expiry + realtime | **Deferred:** keep local comments; role-based sharing needs backend decision |
| Collab/MCP/agent/plugins/accounts-cloud | none (by design) | full | full (MCP-47) | **Deferred spike only** (see Deferred); privacy constraint blocks default-on |
| AI in editor | BG + handoffs (unique strength) | eraser/enhance/upscale/brush-eraser/Magic Layers/Resize/Translate | BG only + classical upscale | **Wave 5:** brush-eraser UX over existing object remover; Magic Resize relayout (pure geometry port) |

## Approaches considered

1. **A — Port into Pixelify (chosen).** Keep Next.js/Fabric-custom renderer/
   IndexedDB/AI tools; convert Canvix templates (MIT) via a Konva→StudioLayer
   converter; port its variant generator + smart-field system; rebuild Doory's
   preset taxonomy from its cited sources (data is facts; the JSON file/code
   is AAL, so either rebuild or take the credit decision explicitly); reuse
   CC0 corpora freely; reimplement print/export concepts clean-room.
   *Tradeoff:* converter + preset rebuild are real work; no instant collab/
   accounts/MCP. *Why it wins:* preserves Pixelify's moat (on-device AI suite,
   doc mode, animated icons, local privacy), Vercel/Supabase deploy, and the
   185-template base; license-clean by default.
2. **B — Fork Canvix as the editor.** Instant 366 templates/collab/accounts/
   MCP-23/AI slots. *Rejected:* Konva document model replaces the current
   renderer and doc mode; React 19/Next 16 migration; Pixelify AI tools,
   Fabric cutout studio, and local-only privacy model must be re-integrated;
   Prisma/Postgres design storage conflicts with IndexedDB-first product.
3. **C — Adopt Doory as the base.** Fabric match and deepest presets/print/
   animation/MCP-47. *Rejected:* Django/Postgres/Yjs backend + Chromium
   server-export estate is a second platform to operate on Vercel; only 10
   templates (library still to build); mandatory prominent in-app AAL credit
   for any copied code/templates; AI surface narrower than Pixelify's today.

## Design (Direction A)

### Target shape

Pixelify Studio gains four subsystems, each behind the existing drawers/menus
(no new top-level app):

1. **Template engine v2** (`Real_Assests/templates/` grows by import, not by
   hand-copying hundreds of files into TS): a build-time converter turns
   Canvix `TemplateDef` collections (data-only, MIT notice retained) into
   Pixelify `StudioTemplateDefinition`s. The converter is a script under
   `scripts/` (repo convention) emitting a generated JSON/TS asset + a
   license manifest entry. Core element mapping covers the large majority:
   text→text, rect/shape/line/path→rect/circle/element, image→image,
   emoji-sticker/graphic→element, group→(flatten or grouped element per
   Wave-1 spike result). Table/frame/chart/audio/video/plugin elements in
   templates degrade to a rendered placeholder element with a "simplified"
   flag — never silent data loss, never a broken project. The Aurora/Ink
   variant generator is ported as pure functions over StudioLayers so the
   library grows ×3 at runtime as it does upstream (122→366 pattern), with
   dedupe against the existing 185 (slug/title/size/palette collision check
   in Wave 0). Smart fields reuse the `{{key}}` convention: field-tagged
   native and converted templates open a fill dialog; CSV bulk fill creates
   one IndexedDB project per row (cap adapted to device, starting ≤100 rows
   with progress + cancel, not Canvix's 500). Save-as-template stores the
   current pages as a user template in IndexedDB.
2. **Format/preset library v2** (`lib/studioFormats.ts`): keep the 43 as the
   curated quick set; add grouped taxonomy data (JSON, lazy-loaded) rebuilt
   from Doory's cited sources + Canvix's 60: presentations, paper (ISO/NA/JIS,
   envelopes), cards/invitations, flyers/posters/banners/billboards, photo
   prints + passport/ID, documents/invoices, books/magazines, video/cinema/
   wallpapers, UI, web/email, merch, logos/icons, social (extend per-platform),
   ads, stores, calls. Each preset: slug/label/W×H/unit/icon/tags/aliases +
   optional `meta{safe_zone,bleed}`. Target a curated ~300–500 first, not 1,615;
   expand by data PRs. Per-page size lands with this wave: `StudioPage` gains
   optional width/height/units defaulting to project size; renderer, thumbnails,
   exports and Magic-Resize-style copy must handle mixed pages; the 24 MP cap
   applies per page. Placeholder slots (image layer with frame + fit + reset-
   to-placeholder) are added as a layer flag, not a new kind, if the Wave-0
   audit confirms current frames can't express it.
3. **Export/print v2:** wire the existing SVG renderer into the export menu;
   multi-page ZIP (fflate — already a Doory/Canvix-proven dependency class;
   add via npm with license check); simple (page-title) + structured
   (`<title>_<platform>_<preset>_<W>x<H>[_pNN]`) filename styles; WebP +
   transparency/quality audit against `export-options` concepts (quality
   presets + size estimate in-dialog); print PDF path with bleed + crop marks
   and TrimBox metadata in the browser (jsPDF already present); PPTX as a
   **spike** (zero-dep OOXML writer à la Canvix) gated on a fidelity report —
   native text/shapes/images + notes, PNG-snapshot fallback for the rest.
   Booklet imposition and server Chromium export are out (heavy, Vercel-hostile).
4. **Projects/assets v2 (still local-first):** IndexedDB schema v2 in
   `lib/localProjects.ts`: folders (nested optional — start flat + counts),
   starred, trash with 30-day purge + restore, auto/manual versions
   (page-JSON snapshots, capped, e.g. 30/design à la Canvix), bulk
   delete/move/restore. Bulk-fill and save-as-template write through the same
   API. Asset ingestion with manifests: Canvix stickers/illustrations/icons
   (MIT/ISC, data files) and Doory CC0 generated shapes/graphics/audio
   (generators or outputs, CC0 manifest) — each pack lands as data + manifest
   entry, counts reported in the drawer. **No stock connectors** (partner
   decision, 2026-12-13: local-only) — uploads, IconScout, and bundled/CC0
   packs only; stock search is deferred behind a future decision.
5. **Editor depth (audit-led):** Wave 0 first inventories Pixelify's exact
   text/shape/animation capabilities (curved text, rich spans, lists,
   effects, gradients, masks, animation preset count) from
   `StudioEditor`/drawers/`studioAnimationMath`. Only the confirmed gaps get
   specs — candidates: image masks mirroring Canvix's 10 shapes, filter
   preset gallery, curve text if absent, live chart only if Wave-1 templates
   need it (else static SVG insert à la Doory). Magic Resize ports as pure
   geometry (scale + re-proportion per channel preset, copy-or-in-place).
   Brush-eraser UX (paint ROI → existing object-remover model) wraps the AI
   tool Pixelify already ships; no new model.

### Waves (design-level order; task breakdown comes from writing-plans)

- **Wave 0 — Audit + spikes (no user-facing change).** Assert exact current
  counts (templates dedupe list, layer/text/animation capability inventory,
  export wiring). Converter spike: convert 5 representative Canvix templates
  (one per element-risk class) → visual diff report; decide flatten-vs-group
  and degrade rules. License manifests drafted. *Exit:* converter go/no-go +
  Wave-1 template subset list frozen.
- **Wave 1 — Templates.** Converter full run (122 base), variant generator,
  Templates drawer integration (categories/search/preview/fill), smart fields
  + CSV bulk (≤100), save-as-template. *Exit:* every converted template opens,
  edits, exports PNG/PDF; degraded elements flagged in UI/audit report.
- **Wave 2 — Formats + page model.** Preset taxonomy v2 (curated subset),
  per-page sizes + migration, slots. *Exit:* old projects byte-identical
  renders; mixed-size deck exports correctly page-by-page.
- **Wave 3 — Export/print.** SVG-in-UI, ZIP, filenames, WebP/transparency,
  bleed/crop print PDF; PPTX spike report → go/no-go. *Exit:* export matrix
  smoke tests per format/page-count.
- **Wave 4 — Projects + assets/audio.** IndexedDB v2 (folders/star/
  trash/versions), CC0/MIT asset packs. *Exit:* migration tests on seeded v1
  stores; pack manifests complete. (Stock connectors removed by partner
  decision: local-only.)
- **Wave 5 — Editor depth + AI-in-canvas.** Audit-confirmed gaps only:
  masks/filters/curve/charts-as-needed, Magic Resize, brush-eraser UX,
  font catalog expansion (OFL data). *Exit:* per-feature visual tests.

### Deferred (explicitly not in Waves 0–5)

Stock-photo/video/sound connectors (partner decision 2026-12-13: local-only;
revisit only by new decision), real-time collaboration/presence, role-based sharing (backend decision:
Supabase Realtime vs custom — must not weaken photo privacy), cloud design
sync/accounts, MCP/agent server (both after a projects-API exists; Canvix
23-tool and Doory 47-tool surfaces are reference), plugin sandbox,
marketplace, CMYK, server-side rendering/exports, design-translate (needs a
provider-key decision), beat-sync (needs audio elements + animated export
parity first). Each deferred item needs its own design doc; none is implied
approved by this one.

### Risks

- Converter fidelity is the schedule risk: Konva text/path geometry →
  StudioLayer layout (notably graphics paths, emoji stickers, gradients,
  curved text if present in templates). Mitigation: Wave-0 spike with visual
  diffs before committing to all 122; degrade-flagging instead of silent loss.
- Renderer coupling: `studioRenderer` is custom; new kinds/flags (per-page
  size, slots, masks, charts) each touch render + thumbnails + every exporter
  (PNG/PDF/GIF/video/doc). Mitigation: exporter matrix tests from Wave 1.
- Bundle/perf: template/preset/pack data must stay lazy (dynamic import /
  JSON fetch chunks); generated variants computed, not shipped (upstream's
  own trick). Budgets asserted in CI from Wave 1.
- License drift: stock/font/icon terms change; manifests + per-item
  attribution are the control. Doory AAL boundary must survive code review —
  any accidental AAL copy triggers the credit decision, not a quiet fix.
- Monolith gravity: `StudioEditor.tsx`/`StageCanvas.tsx` at 3.7k/2.4k lines
  will grow. Waves should extract (template application, export menu, project
  organisation) into existing `components/editor/*` + `lib/*` modules rather
  than appending — builder's call on exact seams, stated in the plan.

## Open questions

### Answered already (conversation/repo)

- Direction: A (port into Pixelify) — partner's pick. Plan only; no build.
- Engine/stack: keep Next.js + StudioLayer renderer + IndexedDB local-first.
- License posture: Canvix MIT with notice; Doory CC0 free, AAL code/templates
  excluded unless credit decision is taken.
- Doory templates (10) vs Canvix templates (366): library comes from Canvix
  conversion + Pixelify's existing 185; Doory contributes taxonomy/concepts.

### Left to the builder (minor, settle in plan)

- Exact module seams for converter/variants/presets data and their lazy-load
  mechanics; fixture format for converter tests; visual-diff tooling choice.
- Curated preset subset selection method (traffic/platform priority) within
  the Wave-2 target range; CSV row cap UX details; version snapshot caps.
- Whether slots are a flag or a kind; group flattening threshold.

### Partner decisions (answered 2026-12-13)

Builder check returned "nothing important left" — no further questions.

1. **Design approved** as written (Direction A). Proceed to writing-plans.
2. **AAL credit:** Doory code/templates stay **excluded**; no in-app credit
   path in this program. CC0 corpora + rebuilt taxonomy only.
3. **Stock:** **local-only.** No Pexels/Pixabay/Unsplash connectors in
   Waves 0–5 (Design §4, Wave 4, and gap matrix updated accordingly).
4. **PPTX:** **spike-only** fidelity report in Wave 3 with go/no-go.
5. **Bulk-fill cap:** **100 rows** for the first release (progress + cancel).
