# AI Tools Showcase — Synchronized Video Loops Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the 12 desktop orbit card images with tool-specific looping MP4 previews driven by one shared 6-second clock, while keeping the exact result order and static responsive/reduced-motion fallbacks.

**Architecture:** A Python generator renders 12 silent 480×600 H.264 loops from the existing verified WebP pairs and object masks into `public/showcase/videos/`. Data exposes each video path plus a shared duration constant; a pure helper module owns timeline/drift math; `AIToolsShowcaseSection` mounts `<video>` overlays only in desktop motion mode, keeps the existing `<img>` as accessible fallback, and runs one RAF sync loop that pauses off-screen/hidden and corrects drift. CSS adds only scoped video overlay rules.

**Tech Stack:** Python 3 (Pillow, NumPy), ffmpeg/libx264, Next.js 14 / React 18 / TypeScript, plain CSS, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-29-ai-tools-showcase-video-design.md`

## Global Constraints

- Preserve `SHOWCASE_RESULTS` order exactly: `red-cup`, `bright-portrait`, `forest-path`, `green-bicycle`, `studio-headshot`, `city-street`, `red-tricycle`, `golden-field`, `crosswalk`, `lake-pavilion`, `park-bench`, `coastal-lighthouse`.
- Desktop orbit (`resolved && !reduced && !narrow`) plays videos; narrow/mobile grid and `prefers-reduced-motion` mount no `<video>` and show the existing `after` WebP.
- All 12 videos are 480×600, 30 fps, 180 frames / 6.0 seconds, H.264 `yuv420p`, silent, `+faststart`, seamless loop reset, tool-specific animation described in the spec.
- `<img src={result.after} alt={result.afterAlt}>` stays in every card as visible fallback/accessible image; `<video>` is muted, looping, `playsInline`, `preload="none"`, `aria-hidden="true"`, `tabIndex={-1}`, no controls, hidden until `playing`.
- No changes to chip navigation, mini thumbnail cycling, orbit/drag physics, locale keys, unrelated home sections, or unrelated working-tree edits.
- CSS selectors stay scoped `.ait-`; no `!important`, no `position: fixed`, no global selectors.
- Do not run `git add -A` or create git commits unless the human explicitly asks; this working tree contains unrelated user changes.

## Review Focus

- All 12 videos start in phase even when they finish loading at different times and across loop boundaries; the shared clock must seek stragglers and handle wrap-around without constant fighting.
- Card order must remain byte-for-byte the same 12-ID sequence while adding `video` to each record.
- Narrow/reduced-motion layouts must not mount or fetch videos; they must keep the static after image grid.
- Video load or `play()` failure must leave the accessible still image visible and produce no unhandled rejection.
- Off-screen, hidden tab, mode change, and unmount must pause all videos, cancel the sync RAF, and remove listeners; returning restarts all together.

---

### Task 1: Generate 12 looping MP4 assets and generator script

**Files:**
- Create: `scripts/showcase-videos/generate.py`
- Create: `scripts/showcase-videos/masks/{cup,bike,trike,walker,bench}.png` (copy 720×900 binary masks from `/tmp/opencode/pixelify-showcase-src/masks/`)
- Create: `public/showcase/videos/<id>.mp4` for all 12 IDs
- Create: `tests/ai-tools-showcase-video.test.mjs`

**Interfaces:**
- Consumes: existing `public/showcase/*-before.webp` and `*-after.webp`; masks copied into `scripts/showcase-videos/masks/`.
- Produces: 12 files at `/showcase/videos/<id>.mp4`, referenced later by `ShowcaseResult.video`.

- [ ] **Step 1: Write failing asset test**

Create `tests/ai-tools-showcase-video.test.mjs` with the exact ID list and an MP4 duration parser:

```js
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

const EXPECTED_IDS = [
  'red-cup', 'bright-portrait', 'forest-path', 'green-bicycle',
  'studio-headshot', 'city-street', 'red-tricycle', 'golden-field',
  'crosswalk', 'lake-pavilion', 'park-bench', 'coastal-lighthouse',
];
const publicFile = (path) => new URL(`../public${path}`, import.meta.url);
const readMp4Duration = (file) => {
  const buf = readFileSync(file);
  const idx = buf.indexOf('mvhd');
  assert.ok(idx > 0, `mvhd missing in ${file}`);
  const version = buf[idx + 4];
  const timescale = buf.readUInt32BE(idx + (version === 1 ? 24 : 16));
  const duration = version === 1
    ? Number(buf.readBigUInt64BE(idx + 28))
    : buf.readUInt32BE(idx + 20);
  return duration / timescale;
};

test('all 12 showcase videos exist as 6-second MP4 loops', () => {
  for (const id of EXPECTED_IDS) {
    const file = publicFile(`/showcase/videos/${id}.mp4`);
    assert.ok(existsSync(file), `missing /showcase/videos/${id}.mp4`);
    assert.ok(readFileSync(file).length > 20_000, `${id}.mp4 too small`);
    assert.ok(Math.abs(readMp4Duration(file) - 6) < 0.01, `${id}.mp4 duration`);
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --import ./scripts/ts-resolve-hooks.mjs --test tests/ai-tools-showcase-video.test.mjs`
Expected: FAIL with `missing /showcase/videos/red-cup.mp4`.

- [ ] **Step 3: Copy masks and write generator**

Copy the five masks with `mkdir -p scripts/showcase-videos/masks && cp /tmp/opencode/pixelify-showcase-src/masks/{cup,bike,trike,walker,bench}.png scripts/showcase-videos/masks/`.

Create `scripts/showcase-videos/generate.py` (repo root derived from `Path(__file__).resolve().parents[2]`). It reads `public/showcase/*.webp`, masks, and writes `public/showcase/videos/<id>.mp4` via ffmpeg stdin:
`ffmpeg -y -f rawvideo -pix_fmt rgb24 -s 480x600 -r 30 -i - -an -c:v libx264 -profile:v main -pix_fmt yuv420p -crf 26 -preset slow -g 60 -movflags +faststart out.mp4`.

Render every frame on a 720×900 canvas and downscale with LANCZOS to 480×600; output 180 frames (`t = frame / 30`, 0.0–5.967 s). Shared loop closure: last 0.5 s crossfades current state back to `before`, so frame 0 and frame 179 are both the before image.

Pinned animation mapping and constants:

| id | tool | before/after prefix | title / extras |
| --- | --- | --- | --- |
| `red-cup` | objectRemover | `object-cup` | mask `cup`, title `Red cup` |
| `bright-portrait` | faceEnhancer | `face-woman` | face ellipse center `(350,355)`, radii `(130,170)` |
| `forest-path` | photoColorizer | `color-forest` | diagonal sweep |
| `green-bicycle` | objectRemover | `object-bike` | mask `bike`, title `Green bicycle` |
| `studio-headshot` | faceEnhancer | `face-man` | face ellipse center `(340,395)`, radii `(170,225)` |
| `city-street` | photoColorizer | `color-street` | diagonal sweep |
| `red-tricycle` | objectRemover | `object-trike` | mask `trike`, title `Red tricycle` |
| `golden-field` | photoColorizer | `color-sunset` | diagonal sweep |
| `crosswalk` | objectRemover | `object-walker` | mask `walker`, title `Crosswalk` |
| `lake-pavilion` | photoColorizer | `color-pier` | diagonal sweep |
| `park-bench` | objectRemover | `object-bench` | mask `bench`, title `Park bench` |
| `coastal-lighthouse` | photoColorizer | `color-lighthouse` | diagonal sweep |

- **Object Remover** (0–0.6 hold before; 0.6–3.0 mask paint; 3.0–3.8 hold; 3.8–5.0 erase + reveal after; 5.0–5.5 after hold; 5.5–5.95 reset): blue overlay `#2f8cff` at ~0.58 alpha with light `#8fd0ff` mask edge and subtle low-frequency alpha variation; white-ring cursor (radius 24 on 720 canvas, 5 px white ring with dark soft shadow) moving serpentine across the mask bbox; blue revealed behind cursor with a soft leading edge; erase moves cursor back along the path revealing after inside the mask. Title pill top-left (rounded dark pill, white bold ~46 px font, DejaVuSans-Bold with fallback) fades in during paint and out by erase end.
- **Face Enhancer** (0–0.6 before; 0.6–2.1 dot bloom; 2.1–2.8 pulse hold; 2.8–4.3 dots dissolve + radial after reveal; 4.3–5.5 after hold; 5.5–5.95 reset): staggered dot grid clipped to the face ellipse (spacing 32 px, core radius ~5 px, cyan-white `#c8f5ff` with soft glow and subtle pulse); radial reveal centered on the face ellipse grows to cover the whole frame with feathered edge (~140 px).
- **Photo Colorizer** (0–0.5 before; 0.5–4.3 diagonal color sweep; 4.3–5.2 after hold; 5.2–5.9 reset): diagonal projection angle ~32°, feather width ~0.16 of projection range, eased in-out sweep from none to full color; faint leading-edge highlight band (white/cyan, max alpha ~0.16) that fades as sweep completes.

- [ ] **Step 4: Run generator and test**

Run: `python3 scripts/showcase-videos/generate.py`
Then: `node --import ./scripts/ts-resolve-hooks.mjs --test tests/ai-tools-showcase-video.test.mjs`
Expected: generator prints one output per ID; test PASSES. Check `ls -lh public/showcase/videos` totals roughly 2–4 MB; if larger, raise CRF modestly (up to 28) and re-run, keeping test green.

- [ ] **Step 5: Visual spot-check frames**

Extract contact sheets with ffmpeg (e.g. 5 frames per video at t=0.2, 1.8, 3.2, 4.4, 5.2) for each tool and inspect: all 5 object videos show the blue mask + ring + pill then clean erase; both face videos show dots on the face then enhancement; all 5 colorizer videos show a smooth diagonal color front. Re-run generator after any tuning.

---

### Task 2: Add video data fields and shared-clock helper

**Files:**
- Modify: `components/home/ai-showcase-data.ts`
- Create: `components/home/ai-showcase-video-sync.ts`
- Modify: `tests/ai-tools-showcase-video.test.mjs`

**Interfaces:**
- Consumes: `/showcase/videos/<id>.mp4` assets from Task 1.
- Produces:
  - `ShowcaseResult.video: string`
  - `SHOWCASE_VIDEO_SECONDS = 6`
  - `SHOWCASE_VIDEO_DRIFT_TOLERANCE = 0.08`
  - `expectedVideoTime(elapsedSeconds: number, durationSeconds: number): number`
  - `videoNeedsSync(currentTime: number, expectedTime: number, durationSeconds: number, toleranceSeconds?: number): boolean`

- [ ] **Step 1: Extend failing tests for data order, video paths, and sync math**

Append to `tests/ai-tools-showcase-video.test.mjs` imports from `../components/home/ai-showcase-data.ts` and `../components/home/ai-showcase-video-sync.ts`, then add:

```js
test('showcase keeps exact order and maps each result to an existing 6s video', () => {
  assert.deepEqual(SHOWCASE_RESULTS.map((r) => r.id), EXPECTED_IDS);
  assert.equal(SHOWCASE_VIDEO_SECONDS, 6);
  for (const result of SHOWCASE_RESULTS) {
    assert.equal(result.video, `/showcase/videos/${result.id}.mp4`);
    assert.ok(existsSync(publicFile(result.video)));
  }
});

test('shared clock wraps cleanly and detects drift including loop boundary', () => {
  assert.equal(expectedVideoTime(0, 6), 0);
  assert.ok(Math.abs(expectedVideoTime(6.5, 6) - 0.5) < 1e-9);
  assert.ok(Math.abs(expectedVideoTime(12.25, 6) - 0.25) < 1e-9);
  assert.equal(expectedVideoTime(3, 0), 0);
  assert.equal(videoNeedsSync(1.0, 1.05, 6), false);
  assert.equal(videoNeedsSync(1.0, 1.2, 6), true);
  assert.equal(videoNeedsSync(5.99, 0.01, 6), false);
  assert.equal(videoNeedsSync(0.01, 5.9, 6), true);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --import ./scripts/ts-resolve-hooks.mjs --test tests/ai-tools-showcase-video.test.mjs`
Expected: FAIL — `SHOWCASE_VIDEO_SECONDS` / helper module missing and records lack `video`.

- [ ] **Step 3: Implement data fields and sync helper**

In `ai-showcase-data.ts`, add `video: string` to `ShowcaseResult`, export `SHOWCASE_VIDEO_SECONDS = 6`, and add `video: '/showcase/videos/<id>.mp4'` to each record without changing any existing field values or record order.

Create `ai-showcase-video-sync.ts` with:
- `SHOWCASE_VIDEO_DRIFT_TOLERANCE = 0.08`
- `expectedVideoTime`: return `0` for non-finite or non-positive elapsed/duration; otherwise normalized `elapsed % duration`.
- `videoNeedsSync`: circular distance between `currentTime` and `expectedTime` on the `durationSeconds` loop (`raw = abs(current - expected)`, `diff = min(raw, abs(duration - raw))`) > tolerance (default `SHOWCASE_VIDEO_DRIFT_TOLERANCE`).

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --import ./scripts/ts-resolve-hooks.mjs --test tests/ai-tools-showcase-video.test.mjs tests/ai-tools-showcase.test.mjs`
Expected: both files PASS (existing 8 showcase tests stay green).

---

### Task 3: Render synchronized video overlays in showcase cards

**Files:**
- Modify: `components/home/AIToolsShowcaseSection.tsx`
- Modify: `styles/ai-tools-showcase.css`
- Modify: `tests/ai-tools-showcase-video.test.mjs`

**Interfaces:**
- Consumes: `SHOWCASE_VIDEO_SECONDS`, `ShowcaseResult.video`, `expectedVideoTime`, `videoNeedsSync` from Task 2.
- Produces: conditional `<video className="ait-card-video" data-showcase-video ...>` mount for desktop motion mode; CSS overlay rules.

- [ ] **Step 1: Write failing source tests**

Append to `tests/ai-tools-showcase-video.test.mjs` (already imports `readFileSync`; add a helper `const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');`):

```js
test('component mounts video overlays only outside static mode and shares one sync loop', () => {
  const tsx = read('../components/home/AIToolsShowcaseSection.tsx');
  assert.match(tsx, /SHOWCASE_VIDEO_SECONDS/);
  assert.match(tsx, /expectedVideoTime/);
  assert.match(tsx, /videoNeedsSync/);
  assert.match(tsx, /const showVideos = !staticMode;/);
  assert.match(tsx, /\{showVideos \? \(/);
  assert.match(tsx, /<video/);
  assert.match(tsx, /data-showcase-video/);
  assert.match(tsx, /src=\{result\.video\}/);
  assert.match(tsx, /muted/);
  assert.match(tsx, /loop/);
  assert.match(tsx, /playsInline/);
  assert.match(tsx, /preload="none"/);
  assert.match(tsx, /aria-hidden="true"/);
  assert.match(tsx, /querySelectorAll<HTMLVideoElement>\('video\[data-showcase-video\]'\)/);
  assert.match(tsx, /currentTime = expected/);
  assert.match(tsx, /videoNeedsSync\(/);
  assert.match(tsx, /cancelAnimationFrame/);
  assert.match(tsx, /video\.pause\(\)/);
  assert.match(tsx, /onPlaying=/);
  assert.match(tsx, /dataset\.playing = 'true'/);
  assert.ok(tsx.includes('[staticMode, inView, hidden, resolved]'), 'sync effect cleanup dependencies');
  assert.match(tsx, /try\s*{[\s\S]{0,120}\.play\(\)[\s\S]{0,160}catch/);
  assert.ok(tsx.indexOf('<img') < tsx.indexOf('<video'), 'img stays before video');
  assert.ok(tsx.includes('alt={result.afterAlt}'), 'accessible image alt kept');
});

test('stylesheet scopes video overlay fill and playback visibility rules', () => {
  const css = read('../styles/ai-tools-showcase.css');
  assert.match(css, /\.ait-card video\s*\{[^}]*position:\s*absolute/s);
  assert.match(css, /\.ait-card video\s*\{[^}]*object-fit:\s*cover/s);
  assert.match(css, /\.ait-card video\s*\{[^}]*pointer-events:\s*none/s);
  assert.match(css, /\.ait-card video\[data-playing='true'\]\s*\{[^}]*opacity:\s*1/s);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --import ./scripts/ts-resolve-hooks.mjs --test tests/ai-tools-showcase-video.test.mjs`
Expected: FAIL on missing `SHOWCASE_VIDEO_SECONDS` in component.

- [ ] **Step 3: Implement component overlay and shared playback effect**

In `AIToolsShowcaseSection.tsx`:
- Import `SHOWCASE_VIDEO_SECONDS` from `./ai-showcase-data` and `expectedVideoTime`, `videoNeedsSync` from `./ai-showcase-video-sync`.
- Add `const showVideos = !staticMode;` and a `videoEls = useRef<Map<string, HTMLVideoElement>>(new Map())`.
- Keep the existing `<img>` in each card. After it, conditionally render when `showVideos`:

```tsx
<video
  ref={(node) => {
    if (node) videoEls.current.set(result.id, node);
    else videoEls.current.delete(result.id);
  }}
  className="ait-card-video"
  data-showcase-video=""
  src={result.video}
  muted
  loop
  playsInline
  preload="none"
  aria-hidden="true"
  tabIndex={-1}
  onPlaying={(event) => {
    event.currentTarget.dataset.playing = 'true';
  }}
/>
```

- Add one sync `useEffect` with deps `[staticMode, inView, hidden, resolved]`:
  - Return early when `staticMode || !inView || hidden`; on cleanup `cancelAnimationFrame`, remove listeners, and pause every collected video.
  - Collect `cardsRef.current?.querySelectorAll<HTMLVideoElement>('video[data-showcase-video]')`.
  - Capture `start = performance.now()`, set `video.muted = true`; `try { const p = video.play(); p?.catch(() => {}); } catch {}`; remember rejected-play videos in a `blocked` set so the RAF does not retry every frame.
  - On `loadeddata` (and immediately if `readyState >= 2`), seek to `expectedVideoTime((performance.now() - start) / 1000, SHOWCASE_VIDEO_SECONDS)` and attempt play.
  - RAF tick: `expected = expectedVideoTime((now - start) / 1000, SHOWCASE_VIDEO_SECONDS)`; for each video with `readyState >= 2`, play if paused and not blocked; if `videoNeedsSync(video.currentTime, expected, SHOWCASE_VIDEO_SECONDS)`, set `video.currentTime = expected` inside try/catch. Schedule next RAF.
- Do not add React state updates per frame or change orbit/drag logic.

In `styles/ai-tools-showcase.css`, add scoped rules near `.ait-card img`:

```css
.ait-card video {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.ait-card video[data-playing='true'] {
  opacity: 1;
}
```

Optionally set `.ait-card video { z-index: 1; }` while keeping `.ait-card::after` and `.ait-card-tag` readable above it; verify gradient/tag layering visually.

- [ ] **Step 4: Run tests and type check**

Run: `node --import ./scripts/ts-resolve-hooks.mjs --test tests/ai-tools-showcase-video.test.mjs tests/ai-tools-showcase.test.mjs`
Expected: all PASS.
Run: `npx tsc --noEmit --pretty false 2>&1 | grep -v '^rust/'`
Expected: no output (only pre-existing `rust/` errors filtered).

---

### Task 4: Browser and final verification

**Files:**
- No code changes unless verification exposes a defect.

- [ ] **Step 1: Run all showcase tests and type check**

Run: `node --import ./scripts/ts-resolve-hooks.mjs --test tests/ai-tools-showcase.test.mjs tests/ai-tools-showcase-video.test.mjs`
Run: `npx tsc --noEmit --pretty false 2>&1 | grep -v '^rust/'`
Expected: all tests PASS; TypeScript clean.

- [ ] **Step 2: Desktop browser check**

Start a temporary dev server on port 3101 if none exists (never stop the user's port 3001 server). Open the home page at a desktop viewport (e.g. 1440×900), scroll to `#more-ai-tools`, and verify: 12 card videos are mounted, all have `data-playing="true"` / advancing `currentTime`, their `currentTime` values stay within ~0.1 s of each other while orbiting, the order matches the 12 IDs, chips still navigate, drag still works, and no console errors occur. Confirm videos pause when the tab is hidden/off-screen and resume together.

- [ ] **Step 3: Responsive and reduced-motion browser check**

At narrow viewport (<900px) and with `prefers-reduced-motion: reduce`, verify zero `<video>` elements exist in the showcase, the static 12-card grid shows the finished after images, and no animation requests occur. Also check desktop orbit video overlay corners, gradient, and tool caption remain crisp.

- [ ] **Step 4: Report**

Summarize changed/created files, video total size, test/typecheck output, and browser verification results. Do not commit unless asked.
