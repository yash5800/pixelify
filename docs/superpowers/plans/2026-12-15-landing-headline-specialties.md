# Landing Headline Specialties Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give each tool landing's hero title a bespoke animation that performs what the tool does — colorize, focus-pull, erase, snap-into-place, and transparency-dissolve — reusing the colorizer headline's proven cycle/stagger mechanics.

**Architecture:** Each workspace already passes a `title: ReactNode` into `AiStudioUpload` (`components/ai/AiStudioUpload.tsx:221`, `h1.pxup-title`). Every headline becomes a small local component in its workspace file (mirroring `ColorizerHeadline`, `PhotoColorizerWorkspace.tsx:58`) that renders per-word/letter spans with CSS-variable stagger delays, keyframed in `styles/ai-studio-upload.css`. A shared `useHeadlineCycle` hook (extracted in Task 1) drives the replay loop for all five so timing/cleanup logic exists once.

**Tech Stack:** React (client components), CSS keyframes + custom properties in `styles/ai-studio-upload.css`. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-15-landing-headline-specialties-design.md`

## Global Constraints

- Resting state of every headline is the full, readable title; animation is transient.
- `prefers-reduced-motion: reduce` → no animation, static final state (pattern at `styles/ai-studio-upload.css:104`).
- Copy unchanged — titles stay the exact English strings listed per task; localized routes reuse the same workspaces, so no i18n changes.
- Animate only `transform`/`filter`/`opacity`/`color` (plus `background-clip: text` for BG in Task 5). No layout properties.
- No change to `AiStudioUpload`'s props contract (`title` stays `ReactNode`).
- Per-letter jitter/delay values must be computed deterministically from the letter index (arithmetic on index), never `Math.random()` — server/client must render identical markup.

## Review Focus

1. **Reduced-motion visitor** lands on any tool — expects the plain final title instantly, no blur/erase/checker. Owned by Tasks 2–5 (CSS fallback) + Task 6 (grep check).
2. **Mobile (~360px) visitor** — expect every headline legible and unwrapped mid-animation: checker "background." (Task 5) and blurred face title (Task 2) must not drop below readable contrast.
3. **Screen-reader user** — `h1#pxup-title` should read as whole words, not spelled-out letters; letters stay grouped inside word-level spans (all tasks keep the colorizer's word-span structure).
4. **Long-dwell visitor** — infinite replay must clean up its timer on unmount (no setState-after-unmount, no leaked timers when navigating away mid-cycle). Owned by Task 1 hook cleanup.
5. **Localized-route visitor** (`/es/face-enhancer/` etc.) — expects the same animated headline with unchanged copy and no layout break. Verified in Task 6.

## File Structure

- Create: `components/ai/landing/useHeadlineCycle.ts` — the shared replay-cycle hook (Task 1).
- Modify: `styles/ai-studio-upload.css` — all headline keyframes/classes beside the existing colorizer rules (`:79-109`) (Tasks 2–5).
- Modify: `components/ai/PhotoColorizerWorkspace.tsx` — `ColorizerHeadline` switches to the shared hook, behavior identical (Task 1).
- Modify: `components/ai/FaceEnhancerWorkspace.tsx` — `FaceHeadline` replaces the static spans at `:639-648` (Task 2).
- Modify: `components/views/UpscalerView.tsx` — `UpscaleHeadline` replaces the title at `:46-53` (Task 3).
- Modify: `components/ai/ObjectRemoverWorkspace.tsx` — `ObjectHeadline` replaces the title at `:744-749` (Task 4).
- Modify: `components/BGRemoveWorkspace.tsx` — `BackgroundHeadline` replaces the title at `:2106-2111` (Task 5).

---

### Task 1: Shared headline cycle hook + colorizer refactor (no behavior change)

**Files:**
- Create: `components/ai/landing/useHeadlineCycle.ts`
- Modify: `components/ai/PhotoColorizerWorkspace.tsx:57-67` (cycle state/effect inside `ColorizerHeadline`)

**Interfaces:**
- Produces: `useHeadlineCycle(totalMs: number): number` — returns a cycle counter starting at 0, incrementing every `totalMs`, timer cleared on unmount. Tasks 2–5 consume this exact signature.

- [ ] **Step 1: Create the hook**

```ts
'use client';
import { useEffect, useState } from 'react';

/** Replay counter for landing headlines: increments every `totalMs`. */
export function useHeadlineCycle(totalMs: number): number {
  const [cycle, setCycle] = useState(0);
  useEffect(() => {
    const id = window.setTimeout(() => setCycle((c) => c + 1), totalMs);
    return () => window.clearTimeout(id);
  }, [cycle, totalMs]);
  return cycle;
}
```

- [ ] **Step 2: Refactor `ColorizerHeadline` to use it**

Delete the local `useState`/`useEffect` cycle (lines 59–67), replace with
`const cycle = useHeadlineCycle(COLORIZER_ANIMATION_MS + COLORIZER_PAUSE_MS);`
and import from `@/components/ai/landing/useHeadlineCycle`. Keep the `key={cycle}` remount and all letter/delay logic identical. Behavior must be pixel-identical to before.

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit 2>&1 | grep -E "useHeadlineCycle|PhotoColorizerWorkspace"` → no output.
Run dev server (`npx next dev -p 3100`), curl `/photo-colorizer/` → HTML contains `pxup-color-title-letter` and all words "Bring your photos back to life."

- [ ] **Step 4: Commit**

```bash
git add components/ai/landing/useHeadlineCycle.ts components/ai/PhotoColorizerWorkspace.tsx
git commit -m "refactor(ai): extract shared headline cycle hook"
```

---

### Task 2: Face Enhancer — blur → focus pull

**Files:**
- Modify: `components/ai/FaceEnhancerWorkspace.tsx` (add `FaceHeadline` above the workspace component; replace title JSX at `:639-648`)
- Modify: `styles/ai-studio-upload.css` (new classes after `:87`)

**Interfaces:**
- Consumes: `useHeadlineCycle(totalMs: number): number` (Task 1).
- Produces: `FaceHeadline` — renders "Bring faces / back into focus." with word-level spans; resting state keeps today's muted-gray + white-glowing "focus." exactly.

- [ ] **Step 1: Add CSS** (word-scoped blur, not per-letter)

```css
.pxup-face-word { display: inline-block; filter: blur(10px); opacity: .45;
  animation: pxup-face-focus 1400ms cubic-bezier(.22,1,.36,1) both; animation-delay: var(--pxup-word-delay, 0ms); }
.pxup-face-focus-word { /* same settle, then glow pulse once locked */
  animation: pxup-face-focus 1400ms cubic-bezier(.22,1,.36,1) both, pxup-face-lock 600ms ease-out both; }
@keyframes pxup-face-focus { to { filter: blur(0); opacity: 1; } }
@keyframes pxup-face-lock { from { text-shadow: 0 0 42px rgb(111 153 255 / 55%); } to { text-shadow: 0 0 28px rgb(111 153 255 / 24%); } }
@media (prefers-reduced-motion: reduce) { .pxup-face-word, .pxup-face-focus-word { animation: none; filter: none; opacity: 1; } }
```

- [ ] **Step 2: Add `FaceHeadline` and wire it in**

Module-level component mirroring `ColorizerHeadline`'s placement. Words with delays: "Bring faces" 0ms, "back into" 350ms, "focus." 800ms (last, `.pxup-face-focus-word` + existing `.pxup-focus`). Wrap in `pxup-face-title-muted` as today. `const cycle = useHeadlineCycle(1400 + 800 + 5000)` with `key={cycle}`. Replace `title={...}` JSX at `:639-648` with `<FaceHeadline />`. Keep the exact copy and the `<br />` after "faces".

- [ ] **Step 3: Verify**

`tsc` filtered clean; curl `/face-enhancer/` contains `pxup-face-word` and "Bring faces back into focus."; eyeball in dev: title starts soft, "focus." locks last with a glow pulse, then rests.

- [ ] **Step 4: Commit**

```bash
git add components/ai/FaceEnhancerWorkspace.tsx styles/ai-studio-upload.css
git commit -m "feat(face-enhancer): blur-to-focus landing headline"
```

---

### Task 3: Upscaler — snap into place

**Files:**
- Modify: `components/views/UpscalerView.tsx` (add `UpscaleHeadline` above default export; replace title at `:46-53`)
- Modify: `styles/ai-studio-upload.css`

**Interfaces:**
- Consumes: `useHeadlineCycle` (Task 1).
- Produces: `UpscaleHeadline` — "Every detail, / back in place." with per-letter spans; "place." letters carry `.pxup-title-lock` (white, weight 600 — finally removing the undefined `.pxup-quiet` usage here; do not define `.pxup-quiet`).

- [ ] **Step 1: Add CSS**

```css
.pxup-snap-letter { display: inline-block;
  transform: translate(var(--pxup-snap-dx), var(--pxup-snap-dy));
  filter: blur(2px); opacity: .35; letter-spacing: .04em;
  animation: pxup-snap-place 420ms cubic-bezier(.22,1,.36,1) both; animation-delay: var(--pxup-letter-delay); }
@keyframes pxup-snap-place { to { transform: translate(0,0); filter: blur(0); opacity: 1; letter-spacing: 0; } }
.pxup-title-lock { color: #fff; font-weight: 600; }
@media (prefers-reduced-motion: reduce) { .pxup-snap-letter { animation: none; transform: none; filter: none; opacity: 1; } }
```

- [ ] **Step 2: Add `UpscaleHeadline` and wire it in**

Per-letter spans grouped in word spans (colorizer structure). Jitter from index arithmetic only, e.g. `--pxup-snap-dx: ${(i % 3) - 1}px`-style deterministic values (small, ±3px x/y), delay = `i * 45ms`. "place." letters get `.pxup-title-lock`. `useHeadlineCycle(24 letters ≈ 1100 + 420 + 5000)`. Replace the `title={...}` fragment at `:46-53`; keep `<br />` after "detail,".

- [ ] **Step 3: Verify**

`tsc` filtered clean; curl `/upscaler/` contains `pxup-snap-letter` and "Every detail, back in place."

- [ ] **Step 4: Commit**

```bash
git add components/views/UpscalerView.tsx styles/ai-studio-upload.css
git commit -m "feat(upscaler): snap-into-place landing headline"
```

---

### Task 4: Object Remover — brush erase sweep

**Files:**
- Modify: `components/ai/ObjectRemoverWorkspace.tsx` (add `ObjectHeadline` above the workspace; replace title at `:744-749`)
- Modify: `styles/ai-studio-upload.css`

**Interfaces:**
- Consumes: `useHeadlineCycle` (Task 1).
- Produces: `ObjectHeadline` — "Object gone." letters erase in stagger during the middle of the cycle, then restore; "Photo intact." never animates. Resting/dead state = full title.

- [ ] **Step 1: Add CSS**

Erase is *inside* one 2600ms keyframe run: 0–15% solid → 55% erased → 70% still → 95–100% restored, so the resting frame is the intact title.

```css
.pxup-erase-letter { display: inline-block; animation: pxup-object-erase 2600ms ease-in-out both; animation-delay: var(--pxup-letter-delay); }
@keyframes pxup-object-erase {
  0%, 15% { opacity: 1; filter: blur(0); transform: translateY(0); }
  55%, 70% { opacity: .08; filter: blur(3px); transform: translateY(-2px); }
  95%, 100% { opacity: 1; filter: blur(0); transform: translateY(0); } }
@media (prefers-reduced-motion: reduce) { .pxup-erase-letter { animation: none; opacity: 1; } }
```

- [ ] **Step 2: Add `ObjectHeadline` and wire it in**

Letter spans only for "Object" + "gone." (stagger `i * 70ms`, capped so the sweep finishes inside the 55% keyframe window); line 2 "Photo intact." as plain text. `useHeadlineCycle(2600 + 4200)` (longer readable rest per spec). Replace title JSX at `:744-749`, keep `<br />` after "gone.".

- [ ] **Step 3: Verify**

`tsc` filtered clean; curl `/object-remover/` contains `pxup-erase-letter`; eyeball: "Object gone." dissolves left→right, "Photo intact." stands throughout, title restores.

- [ ] **Step 4: Commit**

```bash
git add components/ai/ObjectRemoverWorkspace.tsx styles/ai-studio-upload.css
git commit -m "feat(object-remover): brush-erase landing headline"
```

---

### Task 5: BG Remover — transparency dissolve

**Files:**
- Modify: `components/BGRemoveWorkspace.tsx` (add `BackgroundHeadline` at module level; replace title at `:2106-2111`)
- Modify: `styles/ai-studio-upload.css`

**Interfaces:**
- Consumes: `useHeadlineCycle` (Task 1).
- Produces: `BackgroundHeadline` — "Keep the subject." static solid; "background." interpolates solid → checkerboard text → faint, then restores. Removes the last `.pxup-quiet` usage; `.pxup-quiet` remains undefined/dead and is left alone.

- [ ] **Step 1: Add CSS**

```css
.pxup-bg-word {
  background-image: conic-gradient(#8a8a8a 25%, #3d3d3d 0 50%, #8a8a8a 0 75%, #3d3d3d 0);
  background-size: 14px 14px; -webkit-background-clip: text; background-clip: text; color: transparent;
  animation: pxup-bg-dissolve 2800ms ease-in-out both; }
@keyframes pxup-bg-dissolve {
  0%, 20% { opacity: 1; }            /* solid-looking start (checker hidden by full opacity color layer) */
  60%, 75% { opacity: .22; }         /* checker dissolve */
  95%, 100% { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .pxup-bg-word { animation: none; opacity: 1; } }
```

Note for implementer: if the solid-start frame shows checker too early at 96px, gate `background-clip` via the keyframe (clip applies from first keyframe that sets it) or start opacity at 1 with `color: #fff` at 0% and switch color at 20% — pick whichever reads as solid→checker on screen; the checker tones above are the pinned values.

- [ ] **Step 2: Add `BackgroundHeadline` and wire it in**

Static text "Keep the subject." + `<br />` + "Lose the " + `<span className="pxup-bg-word">background.</span>`.
`useHeadlineCycle(2800 + 4200)`, `key={cycle}` on the span wrapper. Replace title JSX at `:2106-2111`.

- [ ] **Step 3: Verify**

`tsc` filtered clean; curl `/bg_remove/` contains `pxup-bg-word`; eyeball desktop + ~360px width: checker word legible while faded, subject line never changes.

- [ ] **Step 4: Commit**

```bash
git add components/BGRemoveWorkspace.tsx styles/ai-studio-upload.css
git commit -m "feat(bg-remover): transparency-dissolve landing headline"
```

---

### Task 6: Final verification sweep

**Files:**
- No code changes expected; fix forward in the owning task's file if a check fails.

- [ ] **Step 1: Typecheck + existing tests**

Run: `npx tsc --noEmit 2>&1 | grep -E "useHeadlineCycle|PhotoColorizerWorkspace|FaceEnhancerWorkspace|ObjectRemoverWorkspace|UpscalerView|BGRemoveWorkspace"` → no output (ignore pre-existing `rust/target/` asset errors).
Run: `node --import ./scripts/ts-resolve-hooks.mjs --test tests/workspace-editing.test.mjs` and `npm run test:model-parts && npm run test:model-downloads` → all pass. (Known pre-existing failures on HEAD, do not chase: `tests/elements-assets.test.mjs`, `tests/service-worker-cache.test.cjs`.)

- [ ] **Step 2: Every landing renders its headline**

Dev server, curl each of `/photo-colorizer/ /face-enhancer/ /object-remover/ /upscaler/ /bg_remove/` and one localized route (e.g. `/es/face-enhancer/`) → headline words present in HTML (`Bring your photos back to life.`, `Bring faces back into focus.`, `Object gone.`, `Every detail,`, `Keep the subject.`), HTTP 200.

- [ ] **Step 3: Reduced-motion coverage**

Run: `grep -c "prefers-reduced-motion" styles/ai-studio-upload.css` and confirm each new class family (`pxup-face-*`, `pxup-snap-letter`, `pxup-erase-letter`, `pxup-bg-word`) appears inside a reduce block with `animation: none` and full-opacity final state.

- [ ] **Step 4: Visual pass**

In a browser at desktop + ~360px: each title plays its specialty once, rests readable ≥4s, replays; no layout shift in `h1.pxup-title` between cycle frames (letter-spacing/transform must not reflow the line box).

- [ ] **Step 5: Commit** (only if Step 1–4 required fixes)

```bash
git add -A && git commit -m "fix(ai): headline verification fixes"
```
