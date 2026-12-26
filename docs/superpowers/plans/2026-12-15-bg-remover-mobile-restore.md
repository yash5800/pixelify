# BG Remover Mobile UI Restore Implementation Plan

> **Status (2026-12-16): superseded.** The final implementation went further than this plan: every tool workspace now shares the unified stage/panel chrome, the mobile nav is 4 tabs (Background / Cutout / Crop / Effects), and the mobile Layers toolbar button was removed in favour of the stage header. `tests/bg-mobile-ui.test.mjs` is the current contract. This document is kept for the original design rationale only.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restore the old (origin/main) mobile chrome on the BG Remover workspace — closed-by-default bottom sheet, Layers button in the mobile top toolbar, 5-tab bottom nav — while keeping current features (comparator pan/zoom, draw/design tabs on desktop, `AiStudioUpload` empty state).

**Architecture:** Surgical edits in one file, `components/BGRemoveWorkspace.tsx`, against committed HEAD. Reuse HEAD's existing `selectFeature(tab, subTab?)` (HEAD:2152) which already implements old toggle semantics (same-tab closes sheet, Adjust saves fabric transform). No new components, no CSS rebuild.

**Tech Stack:** Next.js / React / Tailwind (`lg:` = 1024px breakpoint).

**Spec:** Approach B as presented to the owner 2026-12-15 (surgical restore). Old reference: `origin/main:components/BGRemoveWorkspace.tsx`. Line refs below are HEAD (776d397 on `feature/ai-studio-parity`) unless prefixed `old:` or `dirty:`.

## Global Constraints

- Mobile scope only: changes apply below `lg` (1024px). Desktop left feature rail (HEAD:2427ff) and desktop top toolbar pill stay unchanged.
- Base = committed HEAD, **not** the dirty working tree (dirty tree deletes the bottom-nav tabs and `selectFeature`; see Task 0).
- Keep current empty state (`AiStudioUpload`, HEAD:2115ff) — restoring old `UploadArea` is out of scope unless owner reverses.
- Draw/Brushes tab: desktop-only after this change; mobile gets the old 5 tabs. Re-adding it to mobile is a follow-up, not this plan.
- Deliberate deviations from old verbatim: safe-area bottom padding on fixed bars; `dvh` sheet heights; Layers button opens Design at `layers` sub-tab (label intent).

## Review Focus

- 320–360px wide phones: Download + 5 tabs fit with no horizontal scroll and no truncated labels.
- Resize/rotate across 1024px with sheet open and closed: panel switches fixed↔relative; desktop panel must not disappear when `mobileSheetOpen=false`.
- Processing/busy state: tabs and Layers button disabled via `isWorkspaceBusy`; auto-open after processing completes still fires below 1024px; no sheet trap while downloading.
- No layers / nothing selected: Layers count omitted at 0; compare/undo/redo disabled states unchanged.
- Notched phones (portrait + landscape): bottom nav and sheet clear the home indicator (`env(safe-area-inset-bottom)`), canvas clears fixed nav (`pb-24` root, HEAD:2177).

---

### Task 0: Checkpoint the dirty tree (blocks everything)

**Files:** none modified — git state only.

- [ ] **Step 1: Preserve WIP reversibly**

Recommended: `git checkout -b backup/wip-20261215-pre-bg-mobile && git add -A && git commit -m "wip: checkpoint before bg mobile restore"` then return to `feature/ai-studio-parity`. (Alternative if owner confirms WIP is dead: `git stash push -m "pre-bg-mobile"`.) Confirm with owner before stashing/committing someone else's WIP.

- [ ] **Step 2: Verify clean base**

Run: `git status --short && git rev-parse HEAD`
Expected: clean tree, HEAD `776d397…`. All line refs below now match the working files.

### Task 1: Failing contract test

**Files:**
- Create: `tests/bg-mobile-ui.test.mjs`
- Test harness: mirror `tests/workspace-editing.test.mjs` (node:test, reads source files).

**Interfaces:**
- Consumes: source text of `components/BGRemoveWorkspace.tsx`.
- Produces: assertions later tasks must satisfy (names stable for Tasks 2–5).

- [ ] **Step 1: Write the test**

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../components/BGRemoveWorkspace.tsx', import.meta.url), 'utf8');

test('mobile sheet starts closed', () => {
  assert.match(src, /const \[mobileSheetOpen, setMobileSheetOpen\] = useState\(false\)/);
});

test('mobile bottom nav has the old 5 tabs', () => {
  for (const label of ['Background', 'Cutout', 'Adjust', 'Effects', 'Design']) {
    assert.match(src, new RegExp(`label: '${label}'`));
  }
  assert.doesNotMatch(src, /label: 'Brushes'/);
  assert.doesNotMatch(src, /label: 'Text'/);
});

test('mobile top toolbar has Layers button', () => {
  assert.match(src, /title="Layers & Design"/);
});

test('closed settings panel still shows on desktop', () => {
  assert.match(src, /'hidden lg:block'/);
});
```

- [ ] **Step 2: Run, verify failure**

Run: `node --test tests/bg-mobile-ui.test.mjs`
Expected: FAIL (default `true`, 8-tab list, no Layers title, `'hidden'`).

### Task 2: Sheet closed by default; drop dead grid classes

**Files:**
- Modify: `components/BGRemoveWorkspace.tsx:411` (state), `:2424` (grid className)

**Interfaces:**
- Consumes: `mobileSheetOpen` state.
- Produces: initial `false`; grid className back to plain `bgremove-workspace-grid` (HEAD `panel-open`/`panel-closed` have no CSS anywhere — grep confirms).

- [ ] **Step 1: Flip default** — `useState(true)` → `useState(false)` at `:411`.
- [ ] **Step 2: Remove dead classes** — `${mobileSheetOpen ? ' panel-open' : ' panel-closed'}` → plain class.
- [ ] **Step 3: Run test** — sheet-closed assertion passes; others still fail.
- [ ] **Step 4: Commit** — `git commit -m "fix(bg-remover): start mobile sheet closed like old UI"`

### Task 3: Restore Layers button in mobile top toolbar

**Files:**
- Modify: `components/BGRemoveWorkspace.tsx:2373` (replace filename `<span>`)

**Interfaces:**
- Consumes: `selectFeature(tab, subTab?)` (HEAD:2152), `textLayers`, `elementLayers`, `isWorkspaceBusy`.
- Produces: `lg:hidden` toolbar left button; right Compare/Undo/Redo cluster (HEAD:2375-2421) untouched.

- [ ] **Step 1: Paste adapted old button** (from `old:1895-1916`): Layers icon, `Layers` label + count when `textLayers.length + elementLayers.length > 0`, `title="Layers & Design"`, active style when `activeTab==='design' && mobileSheetOpen`, old pill classes. One deliberate change: opening calls `selectFeature('design', 'layers')` instead of old bare `setActiveTab('design')`, so the button lands on Layers as labelled. Closing when already on design+open comes free from `selectFeature`.
- [ ] **Step 2: Run test** — Layers-title assertion passes.
- [ ] **Step 3: Commit** — `git commit -m "feat(bg-remover): restore Layers button in mobile toolbar"`

### Task 4: Bottom nav back to old 5 tabs

**Files:**
- Modify: `components/BGRemoveWorkspace.tsx`, MOBILE BOTTOM NAVIGATION BAR block (HEAD:4342ff, container `:4344`, tab array at `:4422-4431`)

**Interfaces:**
- Consumes: `selectFeature` (HEAD:2152) — signature unchanged.
- Produces: array of exactly 5 items; active logic `activeTab === tab.id && (!tab.subTab || designSubTab === tab.subTab) && mobileSheetOpen` with `subTab: undefined` for all five (Design lands on preserved `designSubTab`, default `'text'`, HEAD:399).

- [ ] **Step 1: Replace tab array** with old list (old:3770-3776), order and icons verbatim:

```ts
{ id: 'background' as TabType, label: 'Background', Icon: ImageIcon },
{ id: 'cutout' as TabType, label: 'Cutout', Icon: Scissors },
{ id: 'adjust' as TabType, label: 'Adjust', Icon: SlidersHorizontal },
{ id: 'effects' as TabType, label: 'Effects', Icon: Sparkles },
{ id: 'design' as TabType, label: 'Design', Icon: PanelsTopLeft },
```

(Use `PanelsTopLeft` icon name as in old; verify import exists, add to lucide import if missing.) Remove `onClick` divergence — keep `onClick={() => selectFeature(tab.id, tab.subTab)}` (HEAD:4438), which already contains old:3785-3803 behaviour.

- [ ] **Step 2: Safe-area padding** — on the fixed nav container, replace `py-2` with `pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))]`.
- [ ] **Step 3: Run test** — all assertions pass.
- [ ] **Step 4: Commit** — `git commit -m "fix(bg-remover): restore 5-tab mobile bottom nav"`

### Task 5: Settings panel closed-state + sheet heights

**Files:**
- Modify: `components/BGRemoveWorkspace.tsx:2706` (closed class), `:2705` + `:2722` + `:2747` (`82vh` heights)

**Interfaces:**
- Consumes: `mobileSheetOpen`.
- Produces: closed branch `'hidden lg:block'` (old:2134); open branch unchanged (already old-verbatim on HEAD); mobile sheet header already old-verbatim on HEAD (:2723-2744) — verify only, no edit.

- [ ] **Step 1: Closed class** — `: 'hidden'` → `: 'hidden lg:block'` at `:2706`.
- [ ] **Step 2: dvh heights** — `max-h-[82vh]` → `max-h-[82dvh]`; `max-h-[calc(82vh-2rem)]` → `…82dvh…`; `max-h-[calc(82vh-7rem)]` → `…82dvh…`. Desktop `calc(100vh-…)` untouched.
- [ ] **Step 3: Run test** — all pass.
- [ ] **Step 4: Commit** — `git commit -m "fix(bg-remover): desktop panel visible when mobile sheet closed"`

### Task 6: CSS audit (verify-only unless drift found)

**Files:**
- Inspect: `styles/index.css` bgremove block (~`:1656-1930` on HEAD)
- Reference: `git show origin/main:styles/index.css` same block

- [ ] **Step 1: Diff the bgremove selectors** (`bgremove-workspace-grid`, `-canvas-column`, `-settings-column`) HEAD vs origin/main. Expected differences are desktop-only (settings width 430px vs 450/380px) — leave them.
- [ ] **Step 2:** Only if a `<1024px` rule drifted from old, restore that declaration. Otherwise no edit, no commit.

### Task 7: Full verification

- [ ] **Step 1: Build + existing tests**

Run: `npm run build` and `node --test tests/bg-mobile-ui.test.mjs tests/workspace-editing.test.mjs`
Expected: build passes; tests pass.

- [ ] **Step 2: Manual device matrix** (real phone preferred; emulation minimum)

Widths 360×740, 390×844, 768, 1024-boundary. Check per Review Focus: cold load sheet-closed; upload→done auto-opens sheet <1024; each tab opens/closes (same-tab toggle); backdrop + floating X + drag handle close; Layers button lands on Layers sub-tab with count; download popup opens above nav; resize across 1024 with sheet open and closed (desktop panel correct in both); notched landscape nav clearance.

- [ ] **Step 3: Final commit** (if Task 6 edited CSS) — `git commit -m "fix(bg-remover): restore old mobile grid CSS"`

## Self-Review Notes

- Spec coverage: B's four restorations map to Tasks 2 (default), 3 (toolbar), 4 (bottom nav), 5 (panel). Empty-state and wrapper behaviour explicitly kept, per Global Constraints.
- Type consistency: `selectFeature(tab: TabType, subTab?: DesignSubTab)` used identically in Tasks 3–4; `TabType` already includes `'draw'` (HEAD:57) — no type change needed.
- Known conflict: if the dirty Upscaler-style panel WIP (Tasks refs `dirty:` in chat) is later restored, Tasks 3–5 conflict in header/tab wiring — re-audit then; backup branch from Task 0 preserves it.
