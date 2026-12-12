# Pixelify Workspace Blueprint

Status: **shared image editor implemented** (create dialog, single canvas,
inline AI tools, local projects, share/present and elements shelf).
This document is the spec the rest of the workspace work builds on.

---

## 1. The product decision

Pixelify is one still-image editor with five on-device image operations and a
design surface. The selected image stays in one project; AI operations open in
the editor shell and can be applied back to that image as undoable edits.

A visitor arrives with one of three intents:

1. **Fix this photo** — old, soft, damaged, black & white.
2. **Cut this subject out** — and then put it on a background, with text and elements.
3. **Make this image bigger or sharper** — for print, web, marketplace, social.

Everything the workspace UI does should answer one question at a time:
*what do I do with the image in my hands right now?*

That is the rule behind the redesign:

> Keep the image and design layers on one canvas. Open a focused tool over the
> current editing session, then apply its finished image as one undoable edit.

---

## 2. Competitive teardown

What the best consumer design SaaS gets right, and what Pixelify borrows.

| Product | Workspace model | What they get right | What we borrow | Trap to avoid |
| --- | --- | --- | --- | --- |
| **Canva** | Single editor, left rail of shelves (Elements, Uploads, Text, Brand), context toolbar above the canvas, bottom page strip | Two-level rail → flyout (icon column + floating category panel), tooltips that teach, dense but calm surfaces | Rail → shelf → category → grid hierarchy; alphabetical categories; inline hover tooltips; rounded 12–16px tiles | Feature sprawl. Never show a shelf we cannot fill with real content. |
| **Adobe Express / Firefly** | Task-first start screen, then a single editor with a "theme / quick actions" strip | Prominent generative entry, strong empty states, one accent colour per action | Single white primary action, one accent for selection/progress, clear empty-state copy | Enterprise density. Keep the rail shallow. |
| **Pixlr** | Tool modes (Cutout, Collage, Batch) with modal-style tool panels | Cutout is a first-class mode with auto/manual brush; comparison slider | Cutout gets its own workspace with background + design tabs; before/after reveal | Modal panels that hide the canvas. Panels must dock. |
| **BeFunky** | Vertical feature list, editing happens in a full-page canvas | Genuinely simple flow for non-designers; before/after | Progressive disclosure: simple default, advanced behind one tap | Toolbar archaeology. Put the 3–5 real choices first. |
| **VistaCreate** | Template-first, editor with object panel | Templates and element search are fast to scan | Search in the elements shelf; 3-column preview grid | Template graveyard. Search + categories beat scrolling. |
| **Automoto Designer** | Automation-first editor with preset-driven layouts | Few clicks to a finished-looking composition | Presets are a great accelerator *after* a result exists | Presets that fight the user's own image. |
| **Clipchamp** | Timeline editor with a left asset rail and a right property rail | Presenter-style export, stock library, clean dark chrome | Right-side inspector rail; dark, low-chrome workspace | Timeline complexity. We do not need a timeline for stills. |

**Verdict:** the hybrid is *Canva's rail + Adobe's one-primary-action discipline +
Pixlr's cutout-first mode + Clipchamp's dark inspector rail*, skinned in
Pixelify's monochrome studio theme (DESIGN.md), not Canva's white canvas.

---

## 3. Information architecture

```
Create dialog
├── Categories         For you · Social media · Photo editor · Printables
├── Search              common still-image formats
├── Starter layouts     editable text on the same canvas
├── Custom size         pixel canvas with a device-safe limit
└── Upload              opens the selected image in the editor

Editor canvas (/editor)
├── Image tools         page background · upload · resize · text/elements
├── AI tools            Upscale · Face Restore · Object Remover · Colorizer
├── Design              Text · Elements · Layers · Brushes
├── Projects            local save/open
└── Export              current image and composition
```

### Handoff contract

- The finished blob is written to IndexedDB (`pixelify-workspace-handoff`).
- A one-shot token travels in `?handoff=<token>`.
- The receiving workspace consumes it on mount, deletes the record, strips the
  URL param, and adds it as a normal upload.
- Private mode / no IndexedDB degrades to plain navigation.
- Records expire after one hour.
- **Nothing is uploaded.** The image never leaves the browser.

---

## 4. Design system (studio theme)

All values come from `DESIGN.md`; the workspace never invents a second palette.

| Token | Value | Use |
| --- | --- | --- |
| canvas | `#090909` | page + stage |
| surface-1 | `#141414` | rails, bars, dialogs |
| surface-2 | `#1c1c1c` | tiles, pressed states |
| hairline | `#262626` | every border |
| ink | `#ffffff` | primary text, primary button fill |
| ink-muted | `#999999` | labels, secondary text |
| ink-faint | `#666–#777` | hints, meta |
| accent | `#0099ff` | selection, progress, related badges |
| success / danger | `#22c55e` / `#ff5577` | status only |

- Type: Inter; 13px labels (`-0.13px`), 12.5px controls, 11.5px hints,
  10.5px uppercase micro-labels (`0.08em`).
- Radii: 10px inputs/tiles, 12–16px panels, pill buttons, 20px stage.
- Elevation: `0 30px 80px rgba(0,0,0,.6)` for floating menus, never a border + heavy shadow at once.
- Motion: 150ms `ease-out` for colour/transform; scale `0.97` on press;
  `prefers-reduced-motion` disables confetti and ping dots.
- One primary action per surface: a white pill. Everything else is ghost or charcoal.

---

## 5. Component architecture

```
components/workspace/
├── tools.ts               five workspaces + directional relations + href builder
├── WorkspaceChrome.tsx    identity, switcher, send-to, share/present entry points
├── ShareDialog.tsx        Link · QR · Email tabs (portal, focus-safe, body scroll lock)
└── PresentMode.tsx        stage view + presenter view (notes, timer, draw, magic)

hooks/useWorkspaceHandoff.ts   one-shot intake of a sent image
lib/workspaceHandoff.ts        IndexedDB stage/take + URL token helpers
components/bgremove/
├── ElementsLibrary.tsx    shelf → category → grid, search
└── DesignAssets.ts        ELEMENT_PRESETS (shapes, graphics, badges)
```

Integration points:

- `CreateHub` is the searchable create dialog and routes image formats to the
  independent `/editor` canvas.
- `StudioEditor` owns the design document, pages, image/text/shape layers,
  undo history, local projects and PNG export. AI results apply to the selected
  image layer and are undoable.
- The existing cutout route remains a dedicated tool. The new editor calls its
  worker service on the selected image layer when Background Remover is chosen.
- `AiWorkspaceFrame` exposes `Apply to canvas` for Face Restore, Object
  Remover and Colorizer.
- `InlineUpscalerWorkspace` reuses the existing upscaler and applies its
  finished blob through the same editor callback.
- Model workspaces are opened one at a time; the cutout worker is recycled
  after the background removal operation.
- Standalone tool routes remain available for direct links and SEO.

The chrome is additive: engines, workers, models, database, leaderboard,
landing pages and analytics are untouched.

---

## 6. Share — what is real today

| Action | Behaviour | Status |
| --- | --- | --- |
| QR to phone | Encodes the current workspace URL, 640px PNG, downloadable | **Live** |
| Workspace link | Copy + select-all input | **Live** |
| Copy image | `ClipboardItem` PNG write, with honest fallback message | **Live** |
| Download | Blob download with the workspace's own filename | **Live** |
| Email | `mailto:` draft with subject + link + note | **Live** |
| Public view-only render link | Uploads once, serves `/share/:slug` | **Live** |
| Per-visitor analytics / "notify me when accessed" | View events + throttled email | **Live** |
| Revoke a public link | Owner token → `DELETE /api/share/:slug` | **Live** |

Why the public link needed a backend: Pixelify processes images entirely in the
browser, so a page that shows the *design* has to store the render somewhere.
The upload happens only when the visitor asks for a public link; every other
tab stays local.

**Contract as implemented:**

```
POST   /api/share                { dataUrl, title, fileName, workspace, notifyEmail, expiresInDays }
                                → { slug, url, expiresAt, ownerToken, byteSize }
GET    /api/share/:slug          metadata for the view page
POST   /api/share/:slug          { ownerToken } → owner stats (views, last view, expiry)
DELETE /api/share/:slug          { ownerToken } → revoke
GET    /api/share/:slug/image    the stored render (long-lived cache headers)
POST   /api/share/:slug/view     records an access, may fire the notify email
GET    /share/:slug/             public, view-only page (noindex, no editor)
```

Storage lives in `supabase/migrations/202612050000_shared_designs.sql`
(`shared_designs` + `shared_design_events`, RLS with no direct table access,
service-role-only RPCs). The aesthetic contract holds: the render is one PNG,
view-only, 8 MB ceiling, 30-day default expiry, revoked from the dialog that
created it. Access notes go through the existing EmailJS account and are
throttled to one send per link per six hours.

Apply the migration with `npm run migrations` (needs `DATABASE_URL`). Until it
is applied the Public-link tab reports an honest failure instead of pretending
the upload worked.

---

## 7. Present

Two modes, one deck (the images already in the workspace):

**Stage view** — clean slide, slide counter, prev/next, draw, confetti,
fullscreen, exit. Controls in one floating pill.

**Presenter view** — current slide, "Up next" preview, per-slide notes saved to
`localStorage`, timer (start/pause/reset), drawing layer, magic shortcuts.

| Key | Action |
| --- | --- |
| `→` / `Space` | next slide |
| `←` | previous slide |
| `D` | toggle drawing (red pen) |
| `C` | confetti |
| `T` | timer start/pause |
| `N` | toggle presenter view |
| `Esc` | exit |

Deliberate limits: no transitions editor, no slide reordering (the deck is the
result set), no audio narration. Notes are private and local.

---

## 8. Elements shelf

Shipped taxonomy — sections → alphabetical categories:

- **Shapes:** Abstract, Arrows, Banners, Basic, Clouds, Cogs, Flowchart, Hearts,
  Lines, Organic, Polygons, Speech bubbles, Square stars, Stars, Teardrops, Other.
- **Graphics:** Icons, Social, Stickers.
- **Badges:** offer and status badges.

Shipped in this pass:

- **Depth text** — six extruded styles (`DepthTextPreset`). They create an
  editable text layer with `depth`/`depthColor`, rendered as stacked offset
  fills on canvas and as layered `text-shadow` in the preview.
- **Charts** — column, bar, line, area, pie, donut, progress and KPI. Typed
  `ChartSpec` (values, labels, palette), drawn as vector geometry, rasterised at
  export size so it stays sharp.
- **Tables** — pricing, comparison, schedule, invoice; `GridSpec` with
  striped/lines/cards variants.
- **Forms** — contact, sign-up, feedback, RSVP, signature block; `FormSpec`
  with field kinds (text, email, textarea, select, checkbox, radio, rating,
  signature, button, divider). Design mock-ups, not a submission host.
- **Sheets** — budget, content calendar, inventory; spreadsheet grid with
  column letters and row numbers.
- **3D & mockups** — phone, tablet, laptop, browser, poster, T-shirt, business
  card, drawn as vector frames in light/dark tones.
- **Animation** — fade, slide, pulse, float, spin, bounce, blink; stored on the
  layer and played on canvas. Exports are stills (documented in the shelf).
- **Audio** — original waveform, equalizer, note, vinyl, mic, headphone and
  sound-on/off artwork. Vector, silent by design: no third-party audio assets,
  no licence obligations.
- **Signature** — draw with a pointer (ink colours, nib width) or type in a
  script face, then insert as a vector layer or text layer.
- **Brushes** — pen, marker, highlighter, pencil, calligraphy, neon, spray, plus
  an eraser; each stroke is an undoable layer and exports at full resolution.

Every preset is described as data in `elementSpecs.ts` / `ElementShelves.ts`
and drawn by one shared renderer (`elementArtwork.ts`), so the thumbnail, the
canvas preview and the export are the same artwork.

Rule for every shelf: it must add a layer the export path already understands,
or it does not ship.

### Local asset library (generated, not yet wired)

`Real_Assests/` holds 508 originally generated assets (16 MB): 96 WAV loops and
sound effects, 96 animated SVGs, 192 stickers, 96 characters, plus
illustrations and product cut-outs, produced by
`scripts/generate_real_assets.py` and `scripts/create_curated_assets.py`. Nothing
in the app references them yet — the shipped shelves draw their artwork inline
as vectors so it stays editable and export-sharp. The library is the feedstock
for the next phase: animated-SVG stickers for the Animation shelf, and the audio
loops for a real audio track (the Image export path cannot carry sound, so that
one needs a video/GIF exporter first).

---

## 9. UX standards

- **One primary action** per view; a result-only action (Download) replaces the run action.
- **Related ≠ equal.** Related tools are badged and offered as "Continue with this image"; unrelated tools are just links.
- **No dead controls.** If a control needs a backend, it is documented, not faked.
- **Focus rings** on every interactive element; dialogs trap Escape and lock body scroll.
- **Keyboard first** in Present; pointer capture for drawing and boxes.
- **Empty states teach**: upload card → auto-run → result → share/present/send.
- **Feedback within 100ms**: press scale, hover colour, spinner only for work > 400ms.

---

## 10. Verification checklist

- [x] `npx tsc --noEmit` clean across the repo.
- [x] All five workspaces reachable from the chrome; current tool marked.
- [x] Four AI operations launch inside the design session and apply an undoable image result.
- [x] Cutout remains the fifth core image operation on the same canvas.
- [x] Send-to writes an IndexedDB blob, navigates with a token, receiver adds the file.
- [x] Share actions degrade honestly (no clipboard → message, not a crash).
- [x] Present keyboard map, draw, notes persistence, reduced motion.
- [x] Elements: search, alphabetical groups, add-to-canvas through the existing layer pipeline.
- [ ] Cross-browser clipboard image support (Safari needs a gesture-safe path).
- [ ] Public share service (see §6).
- [ ] Visual QA on the two long-form workspaces at 1280 / 1024 / 768 widths.

---

## 11. Phased editor scope

This editor is for still-image designs. Presentations, docs, sheets,
whiteboards, websites, email and code need their own document models, previews
and export paths; they should not be represented as image presets that silently
flatten everything. Video remains out of scope because the current browser
memory budget is for still-image inference and editing.

Magic Layers remains deferred until segmentation can be bounded to one active
job and its quality and memory behaviour can be validated on target devices.
The local generated asset directory is not loaded into the editor at startup.
