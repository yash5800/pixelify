# Balloon Letter Playground — Design

Date: 2026-12-27
Status: awaiting approval

## Intent

Add a playful, interactive brand moment to the home page: eight puffy 3D **PIXELIFY** letters in the exact colours of the site logo, floating in a dark play stage where visitors can grab any balloon letter and move it anywhere inside the stage.

The reference images establish the feel: large, inflated, glossy letters on a near-black background, with small sticker-like accents. The user chose **logo colours over chrome silver** and **free-form springy dragging over gravity or magnetic snapping**. The section should make Pixelify feel tactile and confident before the page moves into product explanation.

## Goals

- Add a new full-width section to the live home page, directly after `CustomerLogos` and before `StudioIntro`.
- Render eight genuinely 3D, inflated balloon letters in Three.js, one mesh per letter.
- Give each letter the gradient from the site logo (`components/Logo.tsx`), plus the white square highlight moved into 3D.
- Let visitors drag a letter anywhere inside the play stage with mouse, pen, or touch. Letters stay inside the stage.
- Provide keyboard access, a full-word reset, per-letter bounce-home, reduced-motion behaviour, and a graceful flat-logo fallback when WebGL cannot start.
- Keep the existing hero, other home sections, and page scroll structure untouched.

## Non-goals

- Do not replace or restyle the current home hero.
- Do not use chrome/silver materials; the reference images only drive the inflated silhouette and glossy finish.
- Do not add a physics engine, gravity, collisions, sound, persistence, analytics, accounts, or backend behaviour.
- Do not add external 3D models, HDR environments, font downloads, or runtime image assets for the scene.
- Do not redesign navigation, other home sections, or page metadata.

## Anti-goals

- A flat 2D/SVG wordmark pretending to be 3D.
- One rainbow gradient spread across all eight letters; every letter owns its own logo gradient.
- Letters escaping the stage, hiding behind the header, or blocking page scroll outside the stage.
- A permanent full-viewport WebGL scene that loads with the hero.
- Motion that ignores `prefers-reduced-motion`, or a blank box when WebGL fails.
- Heavy glassmorphism, neon-outline AI gradients, or a giant headline that competes with the letters.

## Approaches considered

1. **Springy drag pad (chosen).** Letters float in the stage on one depth plane. Drag moves a letter to any free spot; it tilts under the pointer, squashes slightly on release, and stays where dropped. No gravity, so the word remains legible and touch play stays predictable.
2. **Physics pile (rejected).** Letters fall, collide, and can be thrown. More chaotic, needs an extra physics dependency, buries the wordmark, and makes mobile dragging and cleanup harder.
3. **Magnetic wordmark (rejected).** Dragged letters spring back into the word. Brand-safe but not the free-play interaction the user asked for.

Technical approaches chosen as builder calls:

- **Plain Three.js in a lazily imported scene module**, matching the existing `TruckHero` / `truck-scene.ts` pattern, rather than adding React Three Fiber usage for one section. This keeps pointer routing, spring simulation, bounds, and cleanup explicit.
- **Procedural glyph geometry from 2D signed-distance fields converted with surface nets**, rather than `TextGeometry`. The repo has no local typeface JSON, and Three's `TTFLoader` imports `opentype.js` from a CDN. A procedural SDF needs no network or font asset, produces one seamless puffed mesh per letter, and gives smooth inflated forms instead of flat extruded faces.

## Placement and layout

- **Home integration:** `components/HomePage.tsx` imports `BalloonPlayground` and mounts it inside `#home-content` immediately after `<CustomerLogos />`. Section id: `pixel-playground`.
- **Section composition (desktop):**
  - Full-width near-black band (`#090909` page canvas, hairline top/bottom separators).
  - Header row in the existing `.fh-container` width: left side eyebrow + two-line headline; right side short instruction and a pill `Reset word` button.
  - Stage below: a wide dark "play mat" panel (`max-width: 1400px`, centered, side gutters on desktop), rounded corners, faint pixel-dot grid, hairline border, low-opacity logo-colour ambient glows, and a soft vignette. This panel is the legal play area for letters.
  - Canvas fills the stage. A compact colour-coded letter dock sits at bottom centre inside the stage.
- **Typography:** The home page forces Abril Fatface on `h2` inside `#home-content`, so the title uses Abril Fatface deliberately at `clamp(34px, 4.2vw, 58px)`, white, tight leading. Eyebrow is 11–12px uppercase Inter with wide tracking and muted grey. Body/instruction is 14–15px Inter, `#a3a3a3`. The section explicitly scopes its own styles under `.bl-` so it remains readable regardless of global home rules.
- **English copy:**
  - Eyebrow: `PIXEL PLAYGROUND`
  - Headline: `Grab a letter. Make it yours.`
  - Instruction: `Drag any balloon anywhere in the frame. Double-click one to bounce it home.`
  - Reset button: `Reset word`, aria-label `Reset all letters to their starting positions`.
  - Dock label (visually hidden or small caption): `Keyboard controls`
  - Dock help: `Pick a letter, nudge it with the arrow keys, and press Enter to bounce it home.`
  - Canvas label: `Interactive 3D PIXELIFY balloon letters`
  - Fallback note: `The 3D playground could not start in this browser. Here is the flat PIXELIFY wordmark instead.`
- **Localisation:** Add a new `balloonPlayground` block with these strings (plus short live-region templates for moved/homed announcements) to all nine locale JSON files (`en, es, fr, pt, zh, ja, ko, hi, ru`), matching the existing home-section pattern. Component uses `useTranslation()` with English fallbacks.
- **No new standalone route:** The user asked for the live homepage, so the component ships directly in `HomePage`; verification uses the real `/` route scrolled to the section.

## Letter visuals

### Geometry

- Eight letter definitions in order: `P I X E L I F Y`, each with a 2D SDF built from rounded squares/bars/capsules and smooth unions. Forms are bold, rounded bubble capitals: thick strokes, generous corner radii, open counters on P, and recognisable E/F arms and X/Y diagonals. Letter widths vary naturally (I is narrowest).
- Each 2D SDF is inflated into 3D with a puffed pillow profile: the silhouette at `z = 0` is the widest section, and front/back surfaces round smoothly toward the rim. A surface-nets pass over a modest 3D grid produces one indexed mesh per letter with analytic/central-difference SDF normals. No seams between strokes.
- Per-letter 2D highlight anchor near the top-left inside the stroke. A small rounded white square "pixel" is attached there on the front surface, echoing the white square in `Logo.tsx`. It moves and rotates with its letter.
- Each letter group contains: balloon mesh, highlight tile. Group origin is the letter's visual centre, with stored half-extents used for layout and clamping.

### Palette (exact logo values)

Source of truth is `components/Logo.tsx`. Copy the stops exactly into a shared config; do not invent new hues.

| # | Char | Top (0%) | Mid | Bottom (100%) | Shadow |
|---|------|----------|-----|---------------|--------|
| 0 | P | `#ff777b` | `#ff646b` @ 52% | `#f0444f` | `#8d2e32` |
| 1 | I | `#ffc66e` | `#f6a94e` @ 50% | `#ed6262` | `#884b36` |
| 2 | X | `#f6ff68` | `#efff5c` @ 48% | `#d9ee52` | `#687a2c` |
| 3 | E | `#d7ff4c` | `#5bfa67` @ 48% | `#32dc62` | `#226d45` |
| 4 | L | `#42f6ef` | `#40e8f1` @ 42% | `#465ce9` | `#263a8b` |
| 5 | I | `#52f4ee` | `#42dfe9` @ 45% | `#4b5ced` | `#293982` |
| 6 | F | `#b84aff` | `#8749ee` @ 42% | `#4355e7` | `#382d83` |
| 7 | Y | `#ef43ad` | `#e945a5` @ 45% | `#ed4b54` | `#813044` |

- Gradient runs top → mid → bottom in local glyph space using the **exact stop positions from `Logo.tsx`** (mid differs per letter: 52/50/48/48/42/45/42/45%). Store as vertex colours and convert from sRGB to linear via `THREE.Color`. Shadow colour can tint the lowest rim/under-shadow to echo the logo's extruded edge.
- Material: `MeshPhysicalMaterial` with vertex colours, low-ish roughness, high clearcoat, subtle clearcoat roughness, no metalness. A studio environment generated in-process (`RoomEnvironment` through `PMREMGenerator`, already used by the truck scene) plus key/rim/fill lights supply glossy balloon highlights. Avoid tone-mapping settings that wash out the logo saturation; verify against swatches in screenshots.
- Keep letters readable as a word at rest: single row on wide stages, slight intentional variation in baseline/rotation (a few degrees) so they feel alive without looking scrambled.

### Initial layout and responsive rules

- Camera is orthographic, with a fixed world height of 10 units and world width derived from stage aspect, so drag math and bounds are stable across sizes.
- Wide stage (aspect ≥ about 1.45): one centred row of all eight letters, sized to span roughly 82–86% of stage width, with safe padding and reserve space above the dock.
- Narrow stage: two centred rows of four (`P I X E` / `L I F Y`), sized to span most of stage width with comfortable spacing.
- Stage height: desktop `clamp(520px, 56vw, 660px)`; mobile `clamp(470px, 128vw, 580px)`. Mobile section header stacks above the stage; reset remains reachable.
- Resize: recompute camera, bounds, and clamped targets. Keep user-moved positions when layout mode stays the same; recompute home positions and bounce letters home when the row/two-row mode changes so no letter is stranded.

## Interaction

### State and motion model

- Each letter stores: home position, target position, position + velocity, rotation target + current + velocity, scale target + current + velocity, hover/drag/selected flags, and a base depth offset.
- Spring integration per frame with `dt` clamped (e.g. ≤ 1/30s). Resting motion is near-still.
- Idle float: tiny per-letter bob and tilt phase, disabled for reduced motion and reduced while hovered/dragged.
- Hover: raycast against balloon meshes. Cursor becomes `grab`; hovered letter eases up slightly in scale and depth.
- Drag:
  - `pointerdown` on a balloon captures that pointer (`setPointerCapture`), cancels idle for the letter, lifts it in depth above the others, scales it slightly, and starts steering its target with the pointer. The white highlight tile is part of the same group, so it moves with the letter.
  - Pointer position is unprojected onto the letter's depth plane; the offset between hit point and letter centre is preserved so the letter does not jump under the finger.
  - Target is clamped every move using the play bounds minus that letter's rotated-safe half-extents, so no part of the letter can leave the stage. Dragged letters may overlap others and draw in front; no collisions.
  - While dragging, small pointer-velocity-driven tilt sells weight. Only one active pointer drag at a time; extra pointers are ignored.
  - `pointerup` / `pointercancel` releases capture: the letter settles at its dropped spot with a short squash-and-stretch pulse (scaleY under, scaleX/Z over, spring back to 1) and keeps a little momentum. It never leaves the stage.
- Tap / double-tap:
  - A press that does not move counts as a tap: select that letter (for keyboard parity) and give a small press pulse.
  - Second tap on the same letter within about 320 ms (mouse or touch), or native `dblclick`, sends it home with a springy bounce.
- **Reset word:** springs all letters to their home positions (slight optional stagger). Available at all times; keyboard operable.
- **Selection highlight:** the selected letter gets a small lift and scale bump; corresponding dock button shows a clear white ring and `aria-pressed="true"`.
- Canvas cursor: `grab` over a hovered letter, `grabbing` while dragging, default otherwise. No wheel/scroll hijacking.
- **Touch scroll rule (review resolution):** a touch that starts on a balloon drags that letter in any direction and blocks page scroll for that gesture; a touch that starts on empty stage space is left to the browser so the page scrolls normally. The canvas keeps `touch-action: pan-y` (so empty-space vertical swipes scroll); a non-passive `touchstart` capture listener raycasts the touch point and calls `preventDefault()` only when it hits a balloon before pointer capture takes over the drag. Touch double-tap home is detected in our own pointer-up timing because the prevented touch gesture may suppress native `dblclick`.

### Keyboard dock

- A bottom-centre dock inside the stage holds eight compact letter-coloured buttons (`P I X E L I F Y`), each labelled for assistive tech (letter + position in the word). All eight are normal tab stops; no roving tabindex, because arrow keys are reserved for moving the letter.
- **Focus selects:** receiving keyboard focus or a pointer click on a dock button selects that letter in the scene, lifts it slightly, and marks the button `aria-pressed="true"`. Tabbing to the next dock button therefore switches selection to that letter.
- When a dock button has focus: Arrow keys nudge its selected letter by a fixed world step (Shift = larger step), clamped to stage bounds. `keydown` handles Enter, Space, and Home with `preventDefault()`: Enter/Space bounce that letter home (and do not re-fire a native button click), Home also bounces it home. Arrow key presses call `preventDefault()` so the page does not scroll.
- Reset word button is a separate real `<button>` outside the dock with visible focus ring. A focus-visible outline marks the focused dock button; selection ring and focus ring may coincide.
- A visually hidden `aria-live="polite"` region announces selection, nudges/moves and bounce-home/reset in the active language.

## Resilience, accessibility, performance

- **Loading:** `BalloonPlayground` renders semantic HTML (header, instruction, controls, stage, flat-logo fallback, hidden live region) immediately. The Three.js scene module is imported dynamically only when the stage comes within ~500px of the viewport via `IntersectionObserver`, mirroring `TruckHero`.
- **Loading/fallback visual:** While loading, the stage shows the existing `<Logo />` component tastefully centered with reduced opacity. On scene ready, the canvas crossfades in and the flat logo fades out. If WebGL creation/import fails, the flat Logo and fallback note remain; no error UI, no broken controls (dock and reset disabled or hidden when 3D is unavailable).
- **Reduced motion:** `prefers-reduced-motion: reduce` disables idle float, squash pulses, tilt momentum, staggered entrance and reset stagger; dragging still works directly, and spring constants snap letters to targets quickly. Loading fade is instant per global reduced-motion rules.
- **Pause offscreen:** A second `IntersectionObserver` (and `visibilitychange`) suspends the render loop when the stage is offscreen or the tab is hidden; resume resets the frame clock. `ResizeObserver` handles stage size changes.
- **Pixel ratio / quality:** Cap DPR at 2. Renderer antialiased, sRGB output, alpha canvas. No shadows or postprocessing passes needed. Target smooth 60 fps on a typical laptop; CPU work is only 8 spring updates and one raycast per pointer move.
- **Cleanup:** `dispose()` cancels RAF, removes all listeners and observers, disposes every geometry, material, env texture, PMREM, and renderer, and drops references. React effect cleanup calls it; dynamic import resolution after unmount is ignored. StrictMode-safe.
- **Fallback semantics:** Canvas has role/label from copy. Controls have explicit labels and 44px minimum hit areas on touch. Focus rings use white/near-white against the dark stage. Text contrast meets AA. Dock buttons use dark text on bright letters and white text on purple/red/blue letters for contrast.
- **Robustness:** No dependency on network fonts/assets for the 3D scene. Missing `IntersectionObserver` or `ResizeObserver` falls back to immediate init/window resize. WebGL context loss shows the flat-logo fallback rather than freezing blank.

## File plan

- **Create** `components/home/BalloonPlayground.tsx` — client component: section markup, header/copy, Reset button, keyboard dock, hidden live region, flat-logo loading/fallback, lazy init/disposal wiring.
- **Create** `components/home/balloon-letter-geometry.ts` — palette/letter config (synced to Logo values), 2D glyph SDFs, puff profile, surface-nets mesher, per-letter mesh + white pixel highlight builder, bounds metadata. No DOM or renderer dependency.
- **Create** `components/home/balloon-playground-scene.ts` — `initBalloonPlayground({ canvas, stage, reduceMotion, onReady, onFailure, onSelect, onAnnounce })` returning `{ resetAll, selectLetter, nudgeSelected, bounceSelected, dispose }`. Owns renderer, scene, camera, lights/env, layout, raycasting, pointer handling, springs, animation loop, observers.
- **Create** `styles/balloon-playground.css` — all `.bl-` scoped styles, responsive rules, entrance, reduced-motion block.
- **Modify** `components/HomePage.tsx` — import component and CSS; mount `<BalloonPlayground />` after `<CustomerLogos />`.
- **Modify** `locales/en.json`, `es.json`, `fr.json`, `pt.json`, `zh.json`, `ja.json`, `ko.json`, `hi.json`, `ru.json` — add `balloonPlayground` keys.
- **Create** `tests/balloon-playground.test.mjs` — contract tests: home mount placement, logo palette parity, lazy Three import, reset/dock/fallback hooks, reduced-motion CSS, cleanup/dispose presence.
- **No new dependencies or public assets.**

## Verification

1. `node --test tests/balloon-playground.test.mjs` passes; existing test suite still passes.
2. `npx tsc --noEmit --pretty false` passes.
3. Run the dev server and inspect the real homepage section with Playwright:
   - Desktop 1440×900: all eight letters start in one row, are visibly inflated and glossy, each carries the correct logo gradient plus white highlight; no console errors.
   - Tablet 834×1112 and mobile 390×844: two-row layout is legible, dock and Reset fit, no horizontal overflow; touch-on-balloon drags the letter in any direction without scrolling the page, while touch-on-empty-stage vertical swipes scroll the page.
   - Drag several letters with mouse and touch: they follow the pointer without jumping, clamp at every stage edge (top/bottom/left/right and above the dock), can overlap, and render above resting letters while dragged.
   - Release produces a subtle squash; double-click/double-tap bounces a letter home; Reset word restores the full arrangement.
   - Keyboard: Tab reaches Reset and dock; focusing a dock letter selects it, arrow keys move the selected letter, Enter/Space/Home bounces the focused letter home, focus rings are visible.
   - Reduced-motion emulation: no idle bob or squash; dragging still works.
   - WebGL disabled/init failure: flat PIXELIFY logo and fallback note show, layout intact.
   - Scroll past section: render loop pauses/resumes; no memory/listener leaks on client-side navigation.
   - Capture desktop/tablet/mobile screenshots and inspect visually before reporting done.
4. `git diff` confirms the hero, other home sections and non-locale files are untouched.

## Left to the builder

- Exact SDF coordinates/stroke radii per glyph, grid resolution, puff depth, and highlight placement, tuned against screenshots so every letter reads cleanly and the set feels like one family.
- Spring constants, idle amplitude, pointer tilt strength, and squash values, tuned by feel and checked for stability at low frame rates.
- Exact stage/header spacing, ambient glow placement, dot-grid density, and breakpoint pixel values, within the layout rules above.
- Exact concise translations for the new locale keys, kept in the same casual voice.
- Whether the flat loading placeholder uses reduced opacity, a gentle pulse, or a simple static mark.
