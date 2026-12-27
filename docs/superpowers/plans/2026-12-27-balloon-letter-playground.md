# Balloon Letter Playground Implementation Plan

**Goal:** Add the interactive 3D PIXELIFY balloon-letter section to the live home page, directly after `CustomerLogos`.

**Architecture:** A client `BalloonPlayground` component renders semantic markup, the flat-logo loading/fallback state, and the keyboard dock. A lazily imported plain-Three.js scene module owns the WebGL renderer, procedural SDF inflate geometry, springs, raycasting, layout, and cleanup. Palette/stop positions live in a three-free data module shared by the component and geometry builder.

**Spec:** `docs/superpowers/specs/2026-12-27-balloon-letter-playground-design.md`

## Global Constraints

- Plain Three.js (no R3F) in a dynamically imported module; `three` must stay out of the initial home bundle.
- Exact `Logo.tsx` gradients and stop positions per letter (P 52, I 50, X 48, E 48, L 42, I 45, F 42, Y 45).
- No new dependencies, no external models/fonts/images for the scene.
- All CSS scoped under `.bl-`, including a `prefers-reduced-motion: reduce` block.
- Touch on a balloon drags; touch on empty stage space scrolls the page (`touch-action: pan-y`, non-passive `touchstart` gate).
- Keyboard: dock focus/click selects; arrows nudge (Shift larger); Enter/Space/Home bounce home via prevented `keydown`; all eight dock buttons are tab stops.
- Dispose everything (RAF, listeners, observers, geometries, materials, env, PMREM, renderer); StrictMode-safe.
- Locales: add `balloonPlayground` to all nine locale files.

## Tasks

1. **Data + geometry** — `components/home/balloon-letter-data.ts` (palette, stops, highlight anchors, dock gradients) and `components/home/balloon-letter-geometry.ts` (2D rounded glyph SDFs, puffed 3D SDF, surface-nets mesher, gradient vertex colours, white pixel highlight mesh, bounds).
2. **Scene** — `components/home/balloon-playground-scene.ts`: orthographic camera, `RoomEnvironment` + PMREM + lights, `MeshPhysicalMaterial` clearcoat, wide single-row / narrow two-row layout, clamped springy dragging, hover lift, release squash, double-tap/double-click bounce, reset, selection, keyboard API, pause offscreen/hidden, ResizeObserver, context-loss fallback, full dispose.
3. **Component + CSS** — `components/home/BalloonPlayground.tsx`, `styles/balloon-playground.css`, mount in `components/HomePage.tsx` after `<CustomerLogos />`.
4. **Locales** — add `balloonPlayground` block to `en, es, fr, pt, zh, ja, ko, hi, ru` JSON files.
5. **Tests** — `tests/balloon-playground.test.mjs` covering mount placement, palette parity with `Logo.tsx`, lazy import, hooks, reduced motion, locale keys, cleanup contracts.
6. **Verification** — `node --test tests/balloon-playground.test.mjs`, `npx tsc --noEmit --pretty false`, and real-browser Playwright checks (desktop 1440×900, tablet 834×1112, mobile 390×844): visuals, drag/clamp, double-click home, reset, keyboard, reduced motion, scroll pausing, fallback.
