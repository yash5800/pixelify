# Darkroom Split Hero Mockup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a standalone `/hero-mockup` preview of Pixelify's Darkroom Split hero using the supplied darkroom clip, leaving the watermark and live home hero untouched.

**Architecture:** Copy the original clip and reference still into `public/hero-mockup/`. A server-rendered `DarkroomHero` component renders the visual, copy, CTAs, and review note; a dedicated `app/hero-mockup/page.tsx` route mounts it. All styling lives in `styles/darkroom-hero.css` under `.dh-` selectors so no home-page overrides or live hero code change.

**Tech Stack:** Next.js 14 App Router, React 18 server components, plain CSS, `next/link`, Node's built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-27-darkroom-split-hero-mockup-design.md`

## Global Constraints

- Do not modify `components/Hero.tsx`, `components/HomePage.tsx`, `components/views/HomeView.tsx`, `locales/*`, existing hero CSS, or any existing home section.
- Keep the Flow watermark. Copy the clip byte-for-byte (`sha256 7fc4de2c22e5b581f9aa2d087c761fa256532e97163bca6648a3b7e27806a998`) and never place UI over the lower-right corner.
- Preview route: `/hero-mockup/` (project uses `trailingSlash: true`).
- Exact eyebrow `ON-DEVICE PHOTO LAB`; headline `Let the past` / `develop in color.`; subcopy `Restore natural color to black-and-white and faded family photos. Pixelify runs entirely in your browser — no uploads, no account, free to use.`; trust row `No uploads · No account · Free`.
- CTA targets: `/photo-colorizer/`, `/bg_remove/`, `/upscaler/`.
- All new CSS selectors are scoped under `.dh-`; no new dependencies.
- Honor `prefers-reduced-motion: reduce` by showing the poster and disabling entrance motion.
- Fonts already imported by `styles/index.css`: Playfair Display, Plus Jakarta Sans; use system monospace for the eyebrow.

## Review Focus

- Video missing/blocked: poster image and all copy/CTAs remain visible; hero must not depend on video playback for legibility.
- Reduced motion: no entrance animation and no autoplaying video; poster remains.
- Narrow viewport (390 px): headline, subcopy, trust row, and CTA pills wrap without horizontal overflow or overlapping the watermark.
- Bright tray highlights behind text: left gradient keeps white/warm-white copy readable and focus rings visible.
- Watermark visibility: lower-right corner has no CTA, scroll cue, gradient stop, or review badge on top of it.

---

### Task 1: Add untouched darkroom assets and hash guard

**Files:**
- Create: `public/hero-mockup/darkroom.mp4`
- Create: `public/hero-mockup/darkroom-poster.jpg`
- Test: `tests/darkroom-hero-mockup.test.mjs`

**Interfaces:**
- Produces: asset URLs `/hero-mockup/darkroom.mp4` and `/hero-mockup/darkroom-poster.jpg` consumed by Task 2.

- [ ] **Step 1: Write the failing asset test**

Add to `tests/darkroom-hero-mockup.test.mjs` using Node's built-in test runner:

```js
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

const sha256 = (relativePath) =>
  createHash('sha256')
    .update(readFileSync(new URL(relativePath, import.meta.url)))
    .digest('hex');

test('darkroom mockup assets exist and clip is unmodified', () => {
  assert.ok(existsSync(new URL('../public/hero-mockup/darkroom.mp4', import.meta.url)));
  assert.ok(existsSync(new URL('../public/hero-mockup/darkroom-poster.jpg', import.meta.url)));
  assert.equal(
    sha256('../public/hero-mockup/darkroom.mp4'),
    '7fc4de2c22e5b581f9aa2d087c761fa256532e97163bca6648a3b7e27806a998'
  );
});
```

- [ ] **Step 2: Run the test and verify it fails**

Run: `node --test tests/darkroom-hero-mockup.test.mjs`
Expected: FAIL because the `public/hero-mockup/` files do not exist.

- [ ] **Step 3: Copy the original files unchanged**

```bash
mkdir -p public/hero-mockup
cp "/home/yash/Downloads/Developing_black_and_white_photo…_950309ce.mp4" public/hero-mockup/darkroom.mp4
cp "/home/yash/Downloads/ea8053b2-5a99-4d08-b405-eeb399ae7641.jpg" public/hero-mockup/darkroom-poster.jpg
sha256sum public/hero-mockup/darkroom.mp4 public/hero-mockup/darkroom-poster.jpg
```

Expected clip hash: `7fc4de2c22e5b581f9aa2d087c761fa256532e97163bca6648a3b7e27806a998`; poster hash: `9ab3e7375b4a5bcffdedeb6bcd0c5f5cba5d21fbb0df3913af190871c6857f97`.

- [ ] **Step 4: Run the test and verify it passes**

Run: `node --test tests/darkroom-hero-mockup.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add public/hero-mockup tests/darkroom-hero-mockup.test.mjs
git commit -m "feat: add untouched darkroom hero assets"
```

---

### Task 2: Build the Darkroom Split preview route, component, and scoped CSS

**Files:**
- Create: `components/hero-mockup/DarkroomHero.tsx`
- Create: `app/hero-mockup/page.tsx`
- Create: `styles/darkroom-hero.css`
- Modify: `tests/darkroom-hero-mockup.test.mjs`

**Interfaces:**
- Consumes: `/hero-mockup/darkroom.mp4` and `/hero-mockup/darkroom-poster.jpg` from Task 1.
- Produces: `export default function DarkroomHero(): JSX.Element`, mounted by `app/hero-mockup/page.tsx`; CSS classes prefixed `.dh-`; review-note anchor id `hero-mockup-note`.

- [ ] **Step 1: Extend the failing static tests**

Append tests that read `readFileSync(new URL('../components/hero-mockup/DarkroomHero.tsx', import.meta.url), 'utf8')`, the route page, and the CSS file. Assert:

```js
test('DarkroomHero preserves media requirements and copy', () => {
  assert.match(component, /autoPlay/);
  assert.match(component, /loop/);
  assert.match(component, /muted/);
  assert.match(component, /playsInline/);
  assert.match(component, /\/hero-mockup\/darkroom\.mp4/);
  assert.match(component, /\/hero-mockup\/darkroom-poster\.jpg/);
  for (const text of [
    'ON-DEVICE PHOTO LAB',
    'Let the past',
    'develop in color.',
    'Restore natural color to black-and-white and faded family photos. Pixelify runs entirely in your browser — no uploads, no account, free to use.',
    'Colorize a photo',
    'BG Remover',
    'AI Upscaler',
    'No uploads · No account · Free',
    'hero-mockup-note',
  ]) {
    assert.ok(component.includes(text), `missing copy: ${text}`);
  }
  for (const href of ['/photo-colorizer/', '/bg_remove/', '/upscaler/']) {
    assert.ok(component.includes(href), `missing href: ${href}`);
  }
});

test('preview route is isolated and CSS is scoped with reduced-motion support', () => {
  assert.match(route, /import DarkroomHero from '@\/components\/hero-mockup\/DarkroomHero'/);
  assert.match(route, /<DarkroomHero \/>/);
  assert.ok(!css.includes('.pixelify-hero'));
  assert.ok(!css.includes('.hero-bg-video'));
  assert.match(css, /\.dh-hero/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /@media \(max-width: 760px\)/);
});
```

- [ ] **Step 2: Run the tests and verify they fail**

Run: `node --test tests/darkroom-hero-mockup.test.mjs`
Expected: FAIL with `ENOENT` for the missing component, route, and CSS files.

- [ ] **Step 3: Create the preview route**

`app/hero-mockup/page.tsx`:

- Export `metadata = { title: 'Hero Mockup — Pixelify', robots: { index: false, follow: false } }`.
- Render `<DarkroomHero />` as the route's only element (no `.fh-page` wrapper).

- [ ] **Step 4: Create `DarkroomHero.tsx`**

Server component (no `'use client'`), importing `Link` from `next/link` and `@/styles/darkroom-hero.css`.

Structure:

- `<main className="dh-page">` containing `<section className="dh-hero" aria-labelledby="dh-title">`.
- Background wrapper `aria-hidden="true"` with `<img className="dh-poster" src="/hero-mockup/darkroom-poster.jpg" alt="" />`, `<video className="dh-video" autoPlay loop muted playsInline preload="auto" poster="/hero-mockup/darkroom-poster.jpg"><source src="/hero-mockup/darkroom.mp4" type="video/mp4" /></video>`, and `<div className="dh-scrim" />`. Do not place any element in a dedicated lower-right corner.
- `<div className="dh-copy">` with eyebrow (`<span className="dh-dot" />` plus `ON-DEVICE PHOTO LAB`), `<h1 id="dh-title">` containing `<span className="dh-headline-serif">Let the past</span><span className="dh-headline-sans">develop in color.</span>`, `<p className="dh-sub">` with exact subcopy, `<div className="dh-actions">` with the three `Link`s (primary first, `Colorize a photo`; secondaries `BG Remover`, `AI Upscaler`; each with `↗` arrow), and `<p className="dh-trust">No uploads · No account · Free</p>`.
- Scroll cue `<a className="dh-scroll" href="#hero-mockup-note">` centered at the bottom, with text `SCROLL` and a thin line/dot indicator.
- Below the section, `<aside id="hero-mockup-note" className="dh-review" aria-label="Mockup note">` with a short line: heading `Hero mockup · Darkroom Split`, body `The live home hero is untouched while this direction is under review.`, and a `Back to live home` link to `/`.

- [ ] **Step 5: Create `styles/darkroom-hero.css`**

Required decisions pinned by the spec:

- Tokens on `.dh-hero`: `--dh-bg: #050403`, `--dh-ink: #fff6ea`, `--dh-muted: #c9b8a6`, `--dh-amber: #f0a45d`, `--dh-line: rgba(255, 246, 234, 0.18)`, `--dh-header-offset: 0px`.
- `.dh-hero` relative, isolated, overflow hidden, `min-height: calc(100dvh - var(--dh-header-offset))`, grid/flex composition; `.dh-page` background `#090909`, color `--dh-ink`.
- Background layers absolute inset 0: `.dh-poster` and `.dh-video` both `width/height: 100%`, `object-fit: cover`, `object-position: 58% center`; video sits above poster. `.dh-scrim` uses a left-to-right warm-black gradient that is strongest over the copy column and clears by roughly 62% width, plus a bottom fade to `#090909`; keep the lower-right corner subtle enough for the watermark to show through.
- `.dh-copy` left-aligned, `width: min(42vw, 620px)`, with `clamp(28px, 6vw, 96px)` left padding and vertical centering slightly above middle; remove default h1 margins.
- Typography: eyebrow 11–12px system mono, uppercase, letter-spacing `0.2em`, amber dot; headline serif line Playfair Display 600–700, `clamp(48px, 6.4vw, 104px)`, line-height ~0.95, letter-spacing `-0.03em`; sans line Plus Jakarta Sans 700, `clamp(32px, 4.4vw, 68px)`, warm white; subcopy `clamp(15px, 1.25vw, 18px)`, line-height 1.6, max-width ~50ch, muted color.
- `.dh-actions`: flex wrap, gap 10px; `.dh-cta` pills with `border-radius: 999px`, min-height 46px, padding `12px 20px`, visible `:focus-visible` 2px warm-white outline. Primary white background / near-black text; secondaries translucent warm-black with hairline border and warm-white text; hover lift 2px and arrow `translate(2px, -2px)`.
- `.dh-trust`: 12px uppercase mono with top hairline padded above; amber/white dot separators not needed because copy uses `·`.
- `.dh-scroll`: absolute bottom center, small mono label plus 1px 28px vertical line; hover moves down 3px.
- Entrance keyframes (fade + translateY 14px) staggered for copy children and scroll cue; disabled fully under `@media (prefers-reduced-motion: reduce)` where `.dh-video { display: none; }` and animations are `none`.
- `@media (max-width: 760px)`: video `object-position: 60% center`; scrim uses stronger top/bottom gradients; `.dh-copy` becomes `width: 100%`, padding `88px 22px 120px`, align content toward top; headline sizes clamp within viewport; actions wrap; hide or simplify scroll label if it collides; keep watermark corner clear.
- `.dh-review`: `#090909` background, centered max-width copy, generous padding, muted text, small uppercase heading.

- [ ] **Step 6: Run static tests and typecheck**

Run: `node --test tests/darkroom-hero-mockup.test.mjs && npx tsc --noEmit --pretty false`
Expected: all tests PASS and TypeScript exits 0.

- [ ] **Step 7: Start dev server and run Playwright QA**

Run `npm run dev -- --hostname 127.0.0.1 --port 3100` in the background, wait for `/hero-mockup/` to respond, then run a Python Playwright script from `/tmp/opencode` that checks and screenshots:

```python
# For each viewport: 1440x900, 768x1024, 390x844
# - goto http://127.0.0.1:3100/hero-mockup/
# - assert scrollWidth <= innerWidth + 1
# - assert video currentSrc ends with /hero-mockup/darkroom.mp4 and videoWidth == 640
# - assert all three CTA links are visible and inside viewport
# - screenshot /tmp/opencode/hero-mockup-<width>.png
# - reduced-motion context: assert .dh-video display == 'none' and .dh-poster is visible
# - blocked-video context (route abort **/darkroom.mp4): assert .dh-poster is visible and all CTAs/copy are visible
```

Inspect each screenshot. Confirm: tree print/tray visible, copy legible over dark left side, watermark visible in lower-right, no overlap with CTA/scroll cue on mobile, amber atmosphere replacing green. If spacing or crop is off, adjust only `styles/darkroom-hero.css` and re-run.

- [ ] **Step 8: Stop the dev server and commit**

```bash
git add app/hero-mockup components/hero-mockup/DarkroomHero.tsx styles/darkroom-hero.css tests/darkroom-hero-mockup.test.mjs
git commit -m "feat: add Darkroom Split hero mockup route"
```

---

### Task 3: Final verification and review

**Files:**
- Verify only: all files from Tasks 1–2; no live hero/home modifications.

**Interfaces:**
- Consumes: the preview route and assets from Tasks 1–2.

- [ ] **Step 1: Confirm isolation**

Run: `git diff --name-only 67d1c03c..HEAD`
Expected: only the design doc, plan doc, `public/hero-mockup/*`, `app/hero-mockup/page.tsx`, `components/hero-mockup/DarkroomHero.tsx`, `styles/darkroom-hero.css`, and `tests/darkroom-hero-mockup.test.mjs`.

- [ ] **Step 2: Run tests, typecheck, and whitespace check**

Run: `node --test tests/darkroom-hero-mockup.test.mjs && npx tsc --noEmit --pretty false && git diff --check`
Expected: PASS, exit 0, no whitespace errors.

- [ ] **Step 3: Fresh review against the spec**

Dispatch a code-reviewer subagent (or self-review if unavailable) to check the diff against `docs/superpowers/specs/2026-12-27-darkroom-split-hero-mockup-design.md`, focusing on the five Review Focus items, watermark preservation, scope isolation, and accessibility. Fix only concrete findings, re-run Step 2, and commit fixes if any.

- [ ] **Step 4: Report**

Summarize the mockup route, what was verified, screenshot paths, and that the live hero and watermark are untouched.
