# AI Tools Orbit Showcase — Design

Date: 2026-12-28
Status: awaiting approval

## Intent

Give the home page a second interactive showcase, directly after the AI Upscaler section, for Pixelify's three newer studios: **Face Enhancer**, **Photo Colorizer**, and **Object Remover**.

The section adapts the supplied `book-library.html` hero: the orbiting collection, category chips, layout toggle, drag-to-spin behavior, and focused detail panel are kept, while the books become real before/after result cards for the three tools. It should feel like the same kind of tactile, explorable object library as the reference, but unmistakably Pixelify: dark studio canvas, Abril Fatface headline, Inter supporting copy, white pill CTAs, verified result assets only, and no claim that is not already on the site.

## Goals

- Add a self-contained home section between `<AIUpscalerSection />` and `<WorkflowSection />` without changing the existing sections or route structure.
- Make the orbit the hero interaction: result cards circle a centered heading on a superellipse path, respond to pointer drag, and settle into a static grid on demand.
- Let visitors filter by tool, open any result in a side detail panel, compare before and after with real pixels, step to the previous/next result, and jump to that tool's existing page.
- Reuse existing verified assets and `lib/aiTools.ts` metadata. No new generated images, no backend, no new routes, no model work.
- Work as a real section in a scrollable page, not a full-screen takeover: no `position: fixed` stage, no global body classes, no scroll or keyboard hijacking.
- Respect reduced motion, keyboard use, touch scrolling, and offscreen/tab-hidden pausing.

## Non-goals

- Recreating the reference's search box, shelf/bookmark feature, book spines/pages, metadata counts, or reading-list controls.
- Reworking the hero, BG Remover section, AI Upscaler section, Workflow section, gallery, or any tool landing page.
- Moving tool state, uploading images, running inference in the home section, or adding new product statistics/testimonials.
- Building a general carousel component for other parts of the site.
- Translating the editorial result names (`Ridgeline`, `Cinquecento`, etc.); UI copy and per-tool explanations are localized.

## Anti-goals

- A light/beige paper reskin that breaks the site's dark `#090909` system.
- Fake “before” frames made by reusing or filtering a result image.
- Ghost cards, parallax over the existing hero, auto-playing video, or neon gradient blobs.
- A `position: fixed` overlay that traps the page, prevents scrolling, or leaves the section's layout height empty.
- Hover-only access to detail, compare, filter, or layout controls.

## Chosen approach

**A — Faithful orbit showcase (user-selected).** Keep the reference's spatial centerpiece and interaction model, scoped to a normal home section. The result cards orbit the centered heading/chips; filtering reflows the ring; Orbit/Grid switches layouts; selecting a card focuses it beside a detail panel with a real before/after comparator and tool CTA.

Alternatives considered and dropped:

- **B — Split studio showcase.** A left copy column and three static feature cards (one per tool), with a before/after slider in each. Easier to scan and cheaper to build, but abandons the orbiting-library behavior that makes the reference distinctive.
- **C — Tool-first tab gallery.** Three tab panels, each with a grid of results and a shared compare area. Strong for browsing many examples, but reads as another gallery section and duplicates the existing Results Gallery pattern.

## Placement and page structure

```
HomePage
  …
  <AIUpscalerSection />
  <AIToolsShowcaseSection />   ← new
  <WorkflowSection />
  …
```

- Component: `components/home/AIToolsShowcaseSection.tsx`.
- Styles: `styles/ai-tools-showcase.css`, imported by the component; all selectors prefixed `.ait-`.
- Copy: new `aiToolsShowcase` block in all nine locale files, with English fallbacks in the component.
- No new props on `HomePage` or `HomeView`: the section reads `navigateTo` from `useApp()` and calls `navigateTo('faceEnhancer' | 'photoColorizer' | 'objectRemover')`. The existing navigation helper already applies the language prefix.
- Section anchor: `id="more-ai-tools"` (used only for optional deep links; `scroll-margin-top` comes from the existing `.fh-page section[id]` rule).
- Heading/label wiring uses `aria-labelledby`; no element reuses reference IDs such as `#stage`, `#hero`, `#panel`, or `#chips`.

## Content and copy

Proposed English source copy (final wording can be adjusted before build):

- Eyebrow: `More AI Tools`
- Headline: **Restore. Colorize.** *Erase.*
  - “Erase.” is the color accent (`#54b8ff`/blue gradient).
  - A small inline 3:4 thumbnail sits between the two headline parts and gently flips through one result from each tool. It echoes the reference's inline mini book; it is decorative (`aria-hidden`), pauses offscreen/on dip, and becomes a static thumbnail with reduced motion.
- Lede: “Three more on-device studios for the photos you already have. Real results, rendered in your browser — no uploads, no account.”
- Filter row: `All results` (12), `Face Enhancer` (2), `Photo Colorizer` (5), `Object Remover` (5), each with its count.
- Stage controls: `Orbit` / `Grid` segmented toggle; hint “Drag to spin · Click a result”.
- Detail panel: result name, tool name + model, localized per-tool explanation, before/after comparator, `Open <tool>` white pill CTA, previous/next buttons, close button.
- Empty/idle detail state: “Select a result to compare before and after.” (The panel is hidden in orbit mode until selection; grid mode can keep the same open-on-select behavior.)

Localization plan:

- Add an `aiToolsShowcase` block to `en.json`, `es.json`, `fr.json`, `hi.json`, `ja.json`, `ko.json`, `pt.json`, `ru.json`, and `zh.json`; keep keys structurally identical so `DICTIONARIES: Record<string, typeof en>` and locale parity tests stay green.
- Localized keys cover heading parts, lede, chip labels (UI labels only), layout/hint labels, panel controls, before/after labels, `Open` verb, and the three per-tool descriptions. Tool display names, model names (`Visage`, `Mjolnir`, `Eren`), and numeric counts stay from shared metadata/constants.
- Result card names (`Studio portrait`, `Café portrait`, `The old tree`, `Ridgeline`, `The photographer`, `After hours`, `Cinquecento`, `Yellow armchair`, `Desert ridge`, `Red sneaker`, `Tokyo scooter`, `Empty shore`) are editorial labels shared across locales, matching how the existing Results Gallery handles project names. Alt text for each before/after image lives beside the asset data in English (as existing landing components do).
- Tool descriptions should mirror existing landing/registry wording:
  - Face Enhancer: Visage detects each face, aligns it, and restores detail, clarity, and natural skin texture.
  - Photo Colorizer: Mjolnir predicts natural color from a black-and-white frame while preserving grain, contrast, and detail.
  - Object Remover: paint over an object and Eren rebuilds the surrounding background with coherent texture.
- Tool links always read from `AI_TOOLS[tool]`, never duplicate routes or labels by hand.

## Result cards and verified assets

Twelve cards, all built from existing before/after pairs already shipped on the site. Card imagery shows the **after** (result) frame. The before frame is requested only when a panel opens.

| Tool | Result name | Before | After |
| --- | --- | --- | --- |
| Face Enhancer | Studio portrait | `/face-enhancer/face.webp` | `/face-enhancer/face-restored.webp` |
| Face Enhancer | Café portrait | `/face-enhancer/face-original.webp` | `/face-enhancer/dm_upscaled_face-enhanced.webp` |
| Photo Colorizer | The old tree | `/photo-colorizer/tree-bw.webp` | `/photo-colorizer/tree.webp` |
| Photo Colorizer | Ridgeline | `/photo-colorizer/archive/mountain-bw.webp` | `/photo-colorizer/archive/mountain.webp` |
| Photo Colorizer | The photographer | `/photo-colorizer/archive/camera-bw.webp` | `/photo-colorizer/archive/camera.webp` |
| Photo Colorizer | After hours | `/photo-colorizer/archive/portrait-bw.webp` | `/photo-colorizer/archive/portrait.webp` |
| Photo Colorizer | Cinquecento | `/photo-colorizer/archive/fiat-bw.webp` | `/photo-colorizer/archive/fiat.webp` |
| Object Remover | Yellow armchair | `/object-remover/landing/chair_before.webp` | `/object-remover/landing/chair_after.webp` |
| Object Remover | Desert ridge | `/object-remover/landing/dune_before.webp` | `/object-remover/landing/dune_after.webp` |
| Object Remover | Red sneaker | `/object-remover/landing/sneaker_logo_before.webp` | `/object-remover/landing/sneaker_logo_after.webp` |
| Object Remover | Tokyo scooter | `/object-remover/landing/scooter_before.webp` | `/object-remover/landing/scooter_after.webp` |
| Object Remover | Empty shore | `/object-remover/landing/beach_before.webp` | `/object-remover/landing/beach_after.webp` |

Why only two Face Enhancer cards: those are the two verified original/result pairs in `public/face-enhancer/`. The other face files are either input-only samples or landing decoration; they are not presented as results. The filter's count stays honest at 2, and small filtered sets are centered as a balanced pair/arc rather than forced into a thin full ring.

Data shape (in `components/home/ai-showcase-data.ts`):

```ts
type ShowcaseTool = 'faceEnhancer' | 'photoColorizer' | 'objectRemover';

interface ShowcaseResult {
  id: string;
  tool: ShowcaseTool;
  title: string;
  before: string;
  after: string;
  beforeAlt: string;
  afterAlt: string;
  /** optional object-position for 4:5 card crop */
  position?: string;
}
```

Card order interleaves tools in the orbit so the full ring is visually varied: face → colorizer → object, repeating; filtered views keep their group order.

## Visual direction

- **Canvas:** continue `#090909`; add a restrained radial blue bloom behind the stage (`rgba(0,153,255,.10)`), a soft vignette, and a very faint grain texture like the reference's paper grain, adapted to dark. No heavy glassmorphism.
- **Section padding:** use the existing `.fh-section` scale (roughly 96px desktop, reduced on mobile) and `.fh-container` width (1240px), matching neighboring sections. The section sits in normal flow with rounded top/bottom fade into `#090909`.
- **Header:** centered within the orbit stage on desktop. Eyebrow uses `.fh-eyebrow`; headline uses Abril Fatface via the existing home rules (`#home-content h2`), scaled for a hero-like statement (clamp roughly 40–72px). Lede is Inter 15–17px, muted `#a3a3a3`, max-width ~560px.
- **Cards:** 3:4 or 4:5 portrait frames (use 4:5, matching the 600×800 object-remover assets; other images use `object-fit: cover` with focal positions). Rounded 18–22px, dark `#141414` base, 1px `rgba(255,255,255,.14)` border, deep black drop shadow. Minimal chrome: small model/tool tag bottom-left over a dark gradient, subtle top highlight; no fake browser chrome. Result image fills the card.
- **Card depth:** cards on the far side of the ring are slightly smaller, dimmer (opacity ~0.55), and behind nearer cards via z-index. Near/front cards are full brightness and largest. Selection adds a white/blue ring and lifts the card above the rest.
- **Chips:** pill buttons, dark translucent fill (`rgba(255,255,255,.06)`), 1px `rgba(255,255,255,.14)` border, Inter 13px. Active chip is white background with `#090909` text (matching the site's white pill CTA language); count is tabular/muted. Hover lifts 1–2px. Chips wrap or scroll horizontally on narrow screens; they never collide with the cards.
- **Layout toggle:** small segmented pill, `Orbit` / `Grid`; active segment white/ink; positioned top-right of the stage (or directly under chips when the stage is narrow). Hidden on mobile where grid is the only layout.
- **Detail panel:** desktop absolute panel inside the stage, right-aligned, width `min(400px, 36%)`, max-height stage minus padding, internal scroll, radius 24px, `#111` surface, 1px `rgba(255,255,255,.12)` border, backdrop shadow. Orbit mode dims the stage behind it. On mobile/tablet it is a normal-flow card below the stage/grid (no overlay, no clipping).
  - Panel typography: tool eyebrow (uppercase, blue/muted), result title in Abril Fatface ~32px, per-tool copy in Inter 15px `#bdbdbd`, metadata row with model and “Before / After” labels, then the comparator.
  - Comparator reuses `components/home/ImageCompare.tsx` (`role="slider"`, pointer + keyboard, real image layers) inside a 4:5 or 4:3 frame as fits the panel; no second compare implementation.
  - Actions: white pill CTA `Open Face Enhancer →` (etc.), circular prev/next icon buttons, circular close button. Arrow icons via existing icon set/inline SVG, not new assets.
- **No fixed positioning:** stage/panel are `position: relative/absolute` inside the section; nothing covers the navbar or the next section.

## Interaction and motion

### Orbit mode (desktop/tablet-layout, ≥900px)

- Cards follow a superellipse (exponent 4) path sampled by arc length, so spacing is even around the ring. Path radii derive from the stage's measured content box, leaving a clear central zone for the heading, lede, and chips.
- Auto-rotation advances `phase` slowly (~one revolution every 2–3 minutes) with a gentle per-card bob. Depth/scale/z-index come from the card's position on the path.
- Subtle pointer parallax on fine pointers (a few pixels) and hover lift (`scale ~1.06`, raise z, brighten border, show/emphasize tag). No cursor-repulsion physics; nothing should dart away from a click.
- Drag horizontally on empty stage or on a card to spin the ring; horizontal drag adds phase velocity with smooth decay. Pointer movement under a small threshold is a click. There is no drag-to-throw physics.
- **No wheel hijacking:** the section does not call `preventDefault` on wheel events; vertical page scroll always belongs to the page. Touch/pen use `touch-action: pan-y`, so vertical swipes scroll and horizontal drags spin.
- Auto-rotation pauses on hover over the stage, on keyboard focus within the stage, while a panel is open, while a chip menu/drag is active, while the section is offscreen (`IntersectionObserver`), when the tab is hidden (`visibilitychange`), and for reduced motion.
- **Filtering:** selecting a chip filters to that tool (selecting the active chip again or `All results` returns to all). Non-matching cards fade/scale out; matching cards spring to their new positions; the panel closes if its card is filtered out. Small filtered sets (1–2 cards) are laid out as a centered balanced pair/arc instead of a sparse full ring.
- **Intro:** the first time the section enters the viewport, cards settle in with a short stagger; if the visitor jumps past the section or reduced motion is on, they simply appear in place. No replay on every scroll.

### Grid mode

- A clean static grid replaces the ring: 4 columns desktop, 3 tablet, 2 mobile; cards keep the same 4:5 frames and metadata. No auto-rotation, no drag.
- Toggle animates card positions between orbit and grid targets (same transform engine), with layout recalculated by `ResizeObserver`.
- Selecting a card in grid mode opens the same detail panel and highlights the selected card; the panel overlays on desktop and appears below on mobile.

### Selecting a result

- Click/tap a card or activate it via Enter/Space opens the panel for that result.
- On desktop orbit/grid, the selected card is the focal card: the engine moves it to a spot left of the panel, scales it up slightly, and fades/drifts other cards back; auto-rotation stops.
- The panel slides/fades in; comparator starts at 50% and is immediately draggable/keyboard-operable (no delayed auto-sweep that competes with the user's first input; optional one quiet sweep only if it does not fight the user).
- Prev/next cycles through the currently filtered result list in card order and updates both card and panel. Close (X or Escape) clears selection and returns the panel to its hidden idle state (grid keeps the grid visible). Keyboard Left/Right arrows cycle while focus is inside the panel or on the selected card, but never globally across the page.
- Clicking the CTA calls `navigateTo(tool)`; no intermediate modal, no new tab unless the user opens one manually.

### Responsive behavior

- **≥1024px:** centered header inside a ~640–680px stage; ring occupies the perimeter; chips + toggle + hint sit inside the stage corners/center; side panel overlays right.
- **900–1023px:** orbit still available with reduced ring radii and a shorter stage (~560px); heading scales down; panel narrower or becomes below-stage panel if space is tight.
- **<900px:** default and only layout is the static grid (no orbit toggle, no drag); header stacks above the grid; filter chips scroll horizontally; selecting a card renders the detail panel in normal flow below the grid and scrolls it into view with `block: 'nearest'` (instant with reduced motion).
- Below 480px, grid becomes 2 columns with tighter gutters and smaller tags; 320px width must not clip chips or panel controls.

### Reduced motion

- `prefers-reduced-motion: reduce` is checked at mount and via `matchMedia` change: no auto-orbit, intro burst, bob, hover transform, parallax, drag inertia, or sliding panel motion. The ring is replaced by the static grid.
- Filtering and selection update immediately; panel content still works, including the comparator (manual slider/drag/keys remain).
- Orbit/Grid toggle is hidden while reduced motion is active (grid is the only presentation).

## Accessibility

- One `<section>` labelled by the headline; chips group has an accessible group label; chips and layout toggle are real `<button>` elements with `aria-pressed` (or `aria-current` for active layout) and visible `:focus-visible` rings (white/blue 2px outline, 2px offset).
- Each result card is a real `<button>` with an accessible name such as “Studio portrait — Face Enhancer result. Open details.” Card images use empty alt inside the button; the panel and comparator carry the descriptive text/alt, avoiding duplicate announcements.
- Card DOM order is stable (data order); CSS transforms only change visual position. Keyboard focus pauses orbit so the focused card cannot drift away. Tab order: chips → layout toggle → cards in data order → panel controls when open.
- Panel uses `role="dialog"` with `aria-modal="false"` (non-modal, in-page), `aria-labelledby` pointing to the result title. On open, focus moves to the panel title/close on activation and returns to the triggering card on close; Escape closes. Because it is non-modal, page content stays reachable; no focus trap that would trap keyboard users inside a section. On mobile in-flow panel is still reachable in natural order, and opening still announces it.
- `ImageCompare` already provides slider role, keyboard support (arrows, Page Up/Down, Home/End), and live value text; pass localized `beforeLabel`/`afterLabel`.
- An `aria-live="polite"` status announces filter changes and selected result without repeating every pointer movement.
- Touch targets ≥44px for chips, toggle, card tap areas, close/prev/next, and CTA; hit areas do not depend on hover.
- Color contrast: body copy `#bdbdbd`+ on `#090909`/`#111`; muted labels at least 4.5:1 or reserved for non-essential metadata; focus rings remain visible against card imagery (use offset outline + shadow).

## Technical architecture

- `components/home/ai-tools-showcase-data.ts` — tools order, 12 result records, type definitions, optional crop positions.
- `components/home/ai-showcase-geometry.ts` — pure helpers for superellipse path sampling, arc-length lookup, orbit/grid target calculation, and clamping; no React/DOM access. Kept separate so behavior can be reasoned about and tested without a browser.
- `components/home/AIToolsShowcaseSection.tsx` — client component (`'use client'`), state for active tool, layout mode, selected id, reduced-motion/in-view flags; renders header, chips, stage, cards, controls, panel, and a hidden live region. A `useEffect`-driven animation loop owns card transforms via refs (no React state update per frame). Uses `ResizeObserver`, `IntersectionObserver`, `matchMedia`, `visibilitychange`, and pointer events with cleanup on unmount.
- `styles/ai-tools-showcase.css` — all visual + responsive rules, prefixed `.ait-`, including fallback grid styles and reduced-motion overrides. No global selectors or `!important` overrides beyond cooperating with the existing home `h2` rule (heading uses normal `.fh-h2`/inline structure so Abril Fatface applies naturally).
- Reuses `Reveal` only for calm header intro if desired; motion logic stays in the CSS/RAF engine rather than mixing in Framer per-card animations. Reuses `ImageCompare` for the before/after panel.
- Imports `AI_TOOLS` / `AI_TOOL_LIST` from `lib/aiTools.ts` for labels, routes, and model registry; locale copy comes from `useTranslation()`. No new dependencies.

## Performance and constraints

- 12 result images on cards: `loading="lazy"`, `decoding="async"`, explicit width/height or aspect-ratio container to avoid layout shift; only result frames are in the initial DOM. Before frames are not mounted until a panel opens (comparator lazy-loads both).
- RAF loop only transforms card elements (translate3d/rotate/scale/opacity), inside `requestAnimationFrame`; stop scheduling when section is out of view or document hidden. `will-change: transform, opacity` limited to cards; remove/avoid on large static elements.
- Layout measurements cached on resize/ResizeObserver; no per-frame `getBoundingClientRect` reads.
- No canvas/WebGL, no video, no new fonts, no new image assets.
- Existing uncommitted/staged work in the repo (footer balloons, home changes, locale blocks, etc.) must be preserved; this section only adds its files, its HomePage import/render line, new locale keys, and its test file.

## Out of scope / left to the builder

- Exact pixel spacing, card radius, shadow values, glow opacity, and breakpoint tuning after visual checks at 1440×900, 1024×768, 820×1180, 390×844, and 320px width.
- Precise spring stiffness/damping for orbit and grid transitions (tune so drag and filter changes feel settled, not floaty).
- Whether the idle panel is hidden entirely in orbit mode vs. showing a small “Select a result” hint; default plan is hidden until selection, with the hint in the stage corner.
- Final localized phrasing in each of the nine locale files (structure and meaning fixed here; a native-speaker pass can polish later).

## Verification

- `npx tsc --noEmit` and production build pass.
- Node test suite (including a new `tests/ai-tools-showcase.test.mjs`):
  - section component imported and rendered between `<AIUpscalerSection />` and `<WorkflowSection />` in `HomePage.tsx`;
  - all 12 result records reference existing before/after files under `public/`, with no missing assets;
  - `aiToolsShowcase` exists in all nine locales with every required key, and parity with the English key set;
  - component uses `navigateTo` for all three tools, imports `ImageCompare`, contains `prefers-reduced-motion`, `IntersectionObserver`, `visibilitychange`, `ResizeObserver`, and does not use `position: fixed`/reference IDs in its CSS/markup;
  - existing locale/home tests stay green.
- Manual browser checks:
  - desktop: orbit rotates slowly, drag spins without blocking page scroll, hover lifts, chips filter with counts, Orbit/Grid animates cleanly, card click opens panel and moves selected card clear of it, compare slider drag + keyboard works, prev/next cycles filtered set, CTA routes to the correct tool page, Escape/close restores focus; header copy stays legible as cards pass behind/around it.
  - responsive: stage/panel fit at 1024, 820, 390, and 320 widths; mobile grid + below-panel works without overlays or horizontal overflow; vertical scroll is never hijacked.
  - reduced motion: static grid immediately, no auto-rotation/intro/transitions, panel/compare still usable.
  - offscreen/hidden tab: RAF stops (verify via performance panel or instrumentation); returning resumes without a jump.
  - quick visual regression check that BG Remover, AI Upscaler, and Workflow sections above/below are unchanged.
