# AI Tools Showcase — Synchronized Video Loops

Date: 2026-12-29
Status: awaiting approval

## Intent

Replace the image-only result cards in the home AI Tools showcase with looping, synchronized motion previews for all 12 results, while preserving the current result order, orbit behavior, chip navigation, and static fallback.

The three tools get distinct, tool-specific animation languages:

- **Object Remover** — a blue painterly selection mask is brushed over the target object with a white-ring cursor and pill label, then erased to reveal the real removed result.
- **Face Enhancer** — a dot matrix appears over the face, pulses briefly, then dissolves as the real enhanced face resolves.
- **Photo Colorizer** — a soft diagonal color front sweeps smoothly across the grayscale frame, leaving the real colorized result behind.

This design supersedes the earlier showcase spec's "no video" constraint for desktop orbit cards. The remaining behavior established by the current component and tests stays intact.

## Chosen approach

**Pre-rendered silent MP4 loops (user-selected).** Generate one 6.0-second 4:5 H.264 video per result from the existing verified before/after images and object masks. Render at 30 fps, downscale to 480×600, no audio track, `faststart`, looping. Each card plays its own `<video>` element from a single shared clock so all 12 animations stay in step.

**Static fallback (user-selected).** Desktop orbit cards play the videos. Narrow/mobile grid layouts and `prefers-reduced-motion` show the existing finished `after` WebP image only; videos are not mounted in those modes. If a video fails to load or autoplay is unavailable, the same still result image remains visible.

Alternatives considered and dropped:

- Shared Canvas runtime animation using existing WebPs/masks — no video files and frame-exact sync, but more client code and less painterly detail.
- High-resolution 720×900 MP4/WebM pairs — sharper, but roughly 2–3× the payload.

## Order and data

The order of `SHOWCASE_RESULTS` in `components/home/ai-showcase-data.ts` must not change. Current order, preserved exactly:

1. `red-cup` — Object Remover
2. `bright-portrait` — Face Enhancer
3. `forest-path` — Photo Colorizer
4. `green-bicycle` — Object Remover
5. `studio-headshot` — Face Enhancer
6. `city-street` — Photo Colorizer
7. `red-tricycle` — Object Remover
8. `golden-field` — Photo Colorizer
9. `crosswalk` — Object Remover
10. `lake-pavilion` — Photo Colorizer
11. `park-bench` — Object Remover
12. `coastal-lighthouse` — Photo Colorizer

Add two fields to the result record without touching existing paths or reordering entries:

```ts
interface ShowcaseResult {
  // existing fields unchanged
  video: string; // e.g. '/showcase/videos/red-cup.mp4'
}
```

Export `SHOWCASE_VIDEO_SECONDS = 6` beside the data so component logic and tests share one duration constant.

## Video assets

Files live at `public/showcase/videos/<id>.mp4`, one per result. Encoding target:

- 480×600 (4:5), 30 fps, exactly 6.0 seconds / 180 frames
- H.264, `yuv420p`, no audio, `+faststart`, web-friendly profile
- CRF tuned for small files while keeping cursor, mask, and face dots crisp; target roughly 2–4 MB total for all 12
- First and last frames match the `before` image state so each loop closes cleanly

Every video ends with a short soft crossfade back to its starting state (roughly 0.4–0.5 seconds), so looping does not hard-cut. Each animation holds its finished `after` state for about 0.8–1.0 seconds before the loop reset.

### Timeline language

All three animations run on the same 6.0-second clock:

- **Object Remover:** before hold → brush paints blue translucent, slightly painterly selection mask over the target mask region while the white-ring cursor sweeps it → short mask hold → cursor erases the mask while the real `after` frame is revealed inside the target region → after hold → soft reset. A small dark pill with the result title (e.g. “Red cup”) fades in near the top-left during the brush action and fades out with the mask, matching the supplied reference's label treatment. Use the actual dilated object masks from the showcase pipeline, recolored to the reference blue rather than the red pipeline overlay.
- **Face Enhancer:** before hold → a staggered dot matrix blooms over the face oval → brief pulse/hold → dots dissolve while a soft radial reveal centered on the face transitions to the real enhanced result → after hold → soft reset. Dots are light cyan/white with a subtle glow, aligned to each portrait's detected face region.
- **Photo Colorizer:** grayscale hold → a feathered diagonal color front sweeps smoothly across the whole frame from grayscale to the real colorized result, with a faint soft highlight at the leading edge → after hold → soft reset. No stepped blocks or abrupt saturation jumps.

Motion values are tuned for readability at card size (about 124–188 px wide in the orbit): generous cursor/ring weight, clear mask contrast, and dots large enough to remain visible when scaled down.

## Component integration

`components/home/AIToolsShowcaseSection.tsx`:

- Keep the existing `<img>` with `src={result.after}` and `alt={result.afterAlt}` in every card as the base layer and accessible fallback.
- When the showcase is in desktop motion mode (`resolved && !reduced && !narrow`, equivalent to `!staticMode`), render one `<video>` per card above the image:
  - `src={result.video}`, `muted`, `loop`, `playsInline`, `preload="none"`, `aria-hidden="true"`, `tabIndex={-1}`, no controls.
  - Styling fills the card exactly like the image (`position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; pointer-events: none`).
  - Video stays visually hidden until playback actually starts, so the static after image shows while loading and remains if loading/playback fails.
- Do not mount `<video>` elements in narrow or reduced-motion modes, so those layouts fetch and display only the existing WebP images.
- Keep titles, tool captions, chip navigation, mini thumbnail cycling, drag physics, orbit geometry, and card order unchanged.
- No new locale keys, no controls, no hints, no model labels.

`styles/ai-tools-showcase.css`:

- Add scoped `.ait-card video` and playback-visibility rules only. All selectors remain under `.ait-`, no `!important`, no fixed positioning, no change to existing static grid/breakpoint rules.

## Shared playback clock

All 12 videos share the same 6.0-second timeline so they visibly run in step:

- A video-sync effect runs only while the section is in desktop motion mode, in view, and the tab is visible.
- On entry, all videos are muted and asked to play; each video joins the shared clock as soon as it can play.
- A single `requestAnimationFrame` sync loop computes the expected timeline position from one start timestamp (`((now - start) / 1000) % SHOWCASE_VIDEO_SECONDS`) and corrects any video whose `currentTime` drifts by more than ~80 ms.
- Because all clips have identical frame counts and duration and are continuously corrected to the shared clock, late loading, buffering, or loop-boundary drift cannot put one card out of step for long.
- Off-screen via `IntersectionObserver`, hidden tab via `visibilitychange`, static/reduced-motion/narrow transitions, and unmount all pause and clean up playback and listeners. Returning to view restarts all 12 together from the shared clock.
- If `play()` rejects, the failure is silent: the card keeps showing the still result image and does not throw.

## Performance and accessibility

- Videos load only after the section enters desktop motion mode; `preload="none"` avoids fetching 12 clips during initial page load before the section is reached.
- Underlying `<img>` remains the accessible image with its existing alt text; videos are decorative, muted, unfocusable, and hidden from assistive tech.
- Static responsive/reduced-motion cards keep their current layout and transitions, with no video elements or sync RAF active.
- No autoplay sound, no new dependencies, no backend, no new routes, no changes to other home sections or unrelated working-tree edits.

## Verification

- Node showcase tests:
  - existing 12-result counts, unique IDs, before/after WebPs, locale parity, HomePage mount, and CSS scoping checks still pass;
  - result order matches the exact 12 IDs above;
  - every `video` path exists, is a non-empty MP4, and parses to a 6.0-second duration identical across all 12;
  - component checks cover `<video>` overlay attributes, conditional static fallback (`staticMode`/narrow/reduced motion), shared clock (`currentTime` drift correction), offscreen/visibility pausing, and image fallback;
  - CSS checks cover video fill/visibility rules and unchanged scoping/reduced-motion rules.
- `npx tsc --noEmit` clean (ignoring the pre-existing `rust/` parse errors).
- Manual/browser check on desktop: all 12 orbit cards animate their tool-specific loops in step, loop smoothly, pause off-screen/hidden, preserve the card order and drag/chip behavior; narrow and reduced-motion show the static grid with finished images only; no console errors.
- Spot-check generated videos frame-by-frame: blue mask/cursor/label erase for all 5 removals, face dots → enhanced reveal for both portraits, and smooth diagonal color sweep for all 5 colorizations.
