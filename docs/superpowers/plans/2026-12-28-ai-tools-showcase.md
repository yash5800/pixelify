# AI Tools Orbit Showcase Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a dark, interactive orbit showcase of real Face Enhancer, Photo Colorizer, and Object Remover results to the home page between the AI Upscaler section and the Workflow section.

**Architecture:** A pure data module holds 12 verified before/after result pairs; a pure geometry module computes superellipse orbit slots and grid slots; one client component (`AIToolsShowcaseSection`) renders the header, chips, cards, panel with `ImageCompare`, and owns a ref-based RAF transform engine; all visuals live in a scoped `.ait-` CSS file. `HomePage` mounts the section between `AIUpscalerSection` and `WorkflowSection`.

**Tech Stack:** Next.js 14 / React 18, TypeScript, existing `useApp().navigateTo`, existing `ImageCompare`, existing `lib/aiTools.ts`, existing `useTranslation()`, plain CSS, `node --test` with native TS stripping.

**Spec:** `docs/superpowers/specs/2026-12-28-ai-tools-showcase-design.md`

## Global Constraints

- Scrollable section only: no `position: fixed`, no global `body.*` classes, no `preventDefault` on wheel events, `touch-action: pan-y` on the stage. Never hijack vertical scroll.
- No new dependencies, no new image/font assets, no backend, no new routes.
- Only existing verified before/after pairs from the spec's 12-card table; only result frames in the initial DOM; before frames load only when a panel opens (`ImageCompare` is mounted only when a result is selected).
- All CSS selectors scoped `.ait-`, no `!important`, include a `@media (prefers-reduced-motion: reduce)` block that forces the static grid and removes transforms/transitions.
- Reuse `ImageCompare` from `components/home/ImageCompare.tsx`; reuse `AI_TOOLS` from `lib/aiTools.ts` for labels/routes/CTA; routes navigate via `useApp().navigateTo(tool)`.
- Copy: add `aiToolsShowcase` block to all nine locale files with identical key structure; keep `{count}` / `{title}` placeholders intact; editorial result titles (`Studio portrait`, `The old tree`, …) stay English.
- The repo already has unrelated staged changes (footer balloons, etc.). Preserve them: never run `git add -A` or a bare `git commit`; make no commits in this plan unless the human explicitly asks.
- Reference IDs (`#stage`, `#hero`, `#panel`, `#chips`, `#top`, `#nav`) must not be reused in markup or CSS.

## Review Focus

- **Vertical scroll over the stage:** mouse drag, wheel, and touch swipes over the orbit must leave normal page scrolling intact (touch-action `pan-y`, no wheel listener). Pinned by the CSS test in Task 3 and manual check in Task 4.
- **Filtering edge cases:** selecting `Face Enhancer` leaves 2 cards, which must center as a pair, and filtering out the selected card must close the panel and clear selection. Pinned by `orbitSlot` tests (Task 1) and filter-close logic in Task 3.
- **Reduced motion / narrow viewport:** at `<900px` or `prefers-reduced-motion`, only the static grid renders, panel flows below the grid, and there is no RAF motion. Pinned by CSS/source checks in Task 3 and manual check in Task 4.
- **Keyboard & focus containment:** Left/Right cycles only when focus is in the panel or on the selected card; Escape closes; closing returns focus to the triggering card; no focus trap. Pinned by source checks in Task 3 (event handlers live on panel/card/section, not `window`) and manual check in Task 4.
- **Unmount / StrictMode safety:** RAF, ResizeObserver, IntersectionObserver, matchMedia, visibilitychange, and pointer listeners are all cleaned up; no per-frame React state updates. Pinned by source checks in Task 3 and production build/StrictMode check in Task 4.

---

### Task 1: Data and geometry modules

**Files:**
- Create: `components/home/ai-showcase-data.ts`
- Create: `components/home/ai-showcase-geometry.ts`
- Test: `tests/ai-tools-showcase.test.mjs`

**Interfaces:**
- Consumes: `AiToolKey` type from `lib/aiTools.ts` (relative import `../../lib/aiTools` so Node tests resolve it).
- Produces:
  - `type ShowcaseTool = 'faceEnhancer' | 'photoColorizer' | 'objectRemover'`
  - `const SHOWCASE_TOOLS: ShowcaseTool[]` (order `faceEnhancer`, `photoColorizer`, `objectRemover`)
  - `interface ShowcaseResult { id: string; tool: ShowcaseTool; title: string; before: string; after: string; beforeAlt: string; afterAlt: string; position?: string }`
  - `const SHOWCASE_RESULTS: ShowcaseResult[]` (12 records, interleaved face → colorizer → object)
  - `interface ShowcasePath { points: Array<{ x: number; y: number; len: number }>; length: number }`
  - `function buildShowcasePath(rx: number, ry: number, samples = 720): ShowcasePath`
  - `function pointOnShowcasePath(path: ShowcasePath, u: number): { x: number; y: number }`
  - `function orbitSlot(input: { index: number; count: number; phase: number; rx: number; ry: number; centerX: number; centerY: number }): { x: number; y: number; scale: number; opacity: number; depth: number }`
  - `function gridSlot(input: { index: number; count: number; columns: number; cellWidth: number; cellHeight: number; centerX: number; topY: number }): { x: number; y: number }`

- [ ] **Step 1: Write failing tests for data records, assets, and geometry**

Create `tests/ai-tools-showcase.test.mjs` with these imports and tests:

```js
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { SHOWCASE_RESULTS, SHOWCASE_TOOLS } from '../components/home/ai-showcase-data.ts';
import {
  buildShowcasePath,
  gridSlot,
  orbitSlot,
  pointOnShowcasePath,
} from '../components/home/ai-showcase-geometry.ts';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const publicFile = (path) => new URL(`../public${path}`, import.meta.url);

test('showcase data has 12 interleaved results with counts 2/5/5 and unique ids', () => {
  assert.equal(SHOWCASE_RESULTS.length, 12);
  assert.deepEqual(SHOWCASE_TOOLS, ['faceEnhancer', 'photoColorizer', 'objectRemover']);
  const counts = Object.fromEntries(
    SHOWCASE_TOOLS.map((tool) => [tool, SHOWCASE_RESULTS.filter((r) => r.tool === tool).length])
  );
  assert.deepEqual(counts, { faceEnhancer: 2, photoColorizer: 5, objectRemover: 5 });
  assert.equal(new Set(SHOWCASE_RESULTS.map((r) => r.id)).size, 12);
  assert.equal(new Set(SHOWCASE_RESULTS.slice(0, 3).map((r) => r.tool)).size, 3);
});

test('every showcase before/after file exists and is a webp pair', () => {
  for (const result of SHOWCASE_RESULTS) {
    assert.notEqual(result.before, result.after);
    assert.match(result.before, /^\/.*\.webp$/);
    assert.match(result.after, /^\/.*\.webp$/);
    assert.ok(existsSync(publicFile(result.before)), `missing ${result.before}`);
    assert.ok(existsSync(publicFile(result.after)), `missing ${result.after}`);
    assert.ok(result.title.trim().length > 0);
    assert.ok(result.beforeAlt.trim().length > 0 && result.afterAlt.trim().length > 0);
  }
});

test('superellipse path is bounded, closed, evenly spaced and wraps at 0/1', () => {
  const path = buildShowcasePath(400, 300);
  assert.ok(path.length > 0);
  for (const p of path.points) {
    assert.ok(Math.abs(p.x / 400) ** 4 + Math.abs(p.y / 300) ** 4 <= 1.001);
  }
  const at0 = pointOnShowcasePath(path, 0);
  assert.ok(Math.abs(at0.x - 400) < 1 && Math.abs(at0.y) < 1);
  const atQuarter = pointOnShowcasePath(path, 0.25);
  assert.ok(Math.abs(atQuarter.x) < 1 && Math.abs(atQuarter.y - 300) < 1);
  assert.deepEqual(pointOnShowcasePath(path, -0.25), pointOnShowcasePath(path, 0.75));

  const pts = Array.from({ length: 12 }, (_, i) => pointOnShowcasePath(path, i / 12));
  const gaps = pts.map((p, i) => {
    const q = pts[(i + 1) % 12];
    return Math.hypot(q.x - p.x, q.y - p.y);
  });
  assert.ok(Math.max(...gaps) / Math.min(...gaps) < 1.05);
});

test('orbitSlot centers cards, respects filtering and scales front cards larger', () => {
  const base = { count: 12, phase: 0, rx: 400, ry: 300, centerX: 500, centerY: 400 };
  const xs = Array.from({ length: 12 }, (_, i) => orbitSlot({ ...base, index: i }).x);
  const ys = Array.from({ length: 12 }, (_, i) => orbitSlot({ ...base, index: i }).y);
  assert.ok(Math.abs(Math.min(...xs) + Math.max(...xs) - 1000) < 1);
  assert.ok(Math.abs(Math.min(...ys) + Math.max(...ys) - 800) < 1);
  const front = orbitSlot({ ...base, index: 3 }); // u = 0.25 -> bottom, y = +ry
  const back = orbitSlot({ ...base, index: 9 }); // u = 0.75 -> top, y = -ry
  assert.ok(front.y > 400 && back.y < 400);
  assert.ok(front.scale > back.scale && front.opacity > back.opacity);
  assert.equal(front.depth, 1);
  assert.equal(back.depth, -1);

  const pair = [0, 1].map((index) => orbitSlot({ ...base, count: 2, index }).x);
  assert.ok(Math.abs(pair[0] + pair[1] - 1000) < 1e-6);
});

test('gridSlot centers full rows and the last partial row', () => {
  const cell = { count: 4, columns: 2, cellWidth: 200, cellHeight: 260, centerX: 500, topY: 100 };
  assert.deepEqual(gridSlot({ ...cell, index: 0 }), { x: 400, y: 230 });
  assert.deepEqual(gridSlot({ ...cell, index: 1 }), { x: 600, y: 230 });
  assert.deepEqual(gridSlot({ ...cell, index: 2 }), { x: 400, y: 490 });
  const odd = gridSlot({ ...cell, count: 5, index: 4 });
  assert.deepEqual(odd, { x: 500, y: 750 });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --import ./scripts/ts-resolve-hooks.mjs --test tests/ai-tools-showcase.test.mjs`
Expected: FAIL with module-not-found for `components/home/ai-showcase-data.ts`.

- [ ] **Step 3: Implement data module**

In `components/home/ai-showcase-data.ts`, export the types/constants above. Use exactly the 12 rows from the spec's asset table in this interleaved id order:

1. `studio-portrait` (faceEnhancer, Studio portrait)
2. `the-old-tree` (photoColorizer, The old tree)
3. `yellow-armchair` (objectRemover, Yellow armchair)
4. `cafe-portrait` (faceEnhancer, Café portrait)
5. `ridgeline` (photoColorizer, Ridgeline)
6. `desert-ridge` (objectRemover, Desert ridge)
7. `the-photographer` (photoColorizer, The photographer)
8. `red-sneaker` (objectRemover, Red sneaker)
9. `after-hours` (photoColorizer, After hours)
10. `tokyo-scooter` (objectRemover, Tokyo scooter)
11. `cinquecento` (photoColorizer, Cinquecento)
12. `empty-shore` (objectRemover, Empty shore)

Paths and alt text are English and descriptive (e.g. beforeAlt `"Black-and-white photograph of an old tree"`, afterAlt `"Colorized photograph of an old tree"`).

- [ ] **Step 4: Implement geometry module**

In `components/home/ai-showcase-geometry.ts`:
- `buildShowcasePath(rx, ry, samples = 720)`: sample `i = 0..samples` of superellipse exponent 4: `c = cos(a)`, `s = sin(a)`, `x = Math.sign(c) * Math.sqrt(Math.abs(c)) * rx`, `y = Math.sign(s) * Math.sqrt(Math.abs(s)) * ry`; store cumulative arc length `len` on each point and total `length`.
- `pointOnShowcasePath(path, u)`: wrap `u` into `[0, 1)` (`((u % 1) + 1) % 1`), binary-search the segment containing `u * path.length`, linearly interpolate `x/y`.
- `orbitSlot`: `u = phase / (2 * Math.PI) + index / count`; point from `pointOnShowcasePath`; `depth = clamp(point.y / ry, -1, 1)`; `scale = 0.82 + 0.18 * ((depth + 1) / 2)`; `opacity = 0.55 + 0.45 * ((depth + 1) / 2)`; return centered coordinates.
- `gridSlot`: rows = `Math.ceil(count / columns)`, `row = Math.floor(index / columns)`, `inRow = row === rows - 1 ? count - row * columns : columns`, `col = index % columns`, `x = centerX + (col - (inRow - 1) / 2) * cellWidth`, `y = topY + row * cellHeight + cellHeight / 2`.

- [ ] **Step 5: Run test to verify it passes**

Run: `node --import ./scripts/ts-resolve-hooks.mjs --test tests/ai-tools-showcase.test.mjs`
Expected: PASS (5 tests).

---

### Task 2: Locale blocks in all nine languages

**Files:**
- Modify: `locales/en.json`, `locales/es.json`, `locales/fr.json`, `locales/hi.json`, `locales/ja.json`, `locales/ko.json`, `locales/pt.json`, `locales/ru.json`, `locales/zh.json`
- Test: `tests/ai-tools-showcase.test.mjs`

**Interfaces:**
- Consumes: nothing.
- Produces: `t.aiToolsShowcase` on every locale dictionary.

Key structure (exact English values; all nine files must have the same nested keys):

```json
"aiToolsShowcase": {
  "eyebrow": "More AI Tools",
  "titleLead": "Restore. Colorize.",
  "titleAccent": "Erase.",
  "lede": "Three more on-device studios for the photos you already have. Real results, rendered in your browser — no uploads, no account.",
  "allResults": "All results",
  "orbit": "Orbit",
  "grid": "Grid",
  "hint": "Drag to spin · Click a result",
  "selectHint": "Select a result to compare before and after.",
  "before": "Before",
  "after": "After",
  "open": "Open",
  "close": "Close",
  "previous": "Previous result",
  "next": "Next result",
  "cardAction": "Open details",
  "resultLabel": "result",
  "statusFilter": "Showing {count} results",
  "statusSelected": "{title} selected",
  "descriptions": {
    "faceEnhancer": "Visage detects each face, aligns it, and restores detail, clarity, and natural skin texture.",
    "photoColorizer": "Mjolnir predicts natural color from a black-and-white frame while preserving grain, contrast, and detail.",
    "objectRemover": "Paint over an object and Eren rebuilds the surrounding background with coherent texture."
  }
}
```

- [ ] **Step 1: Add a failing locale parity test**

Append to `tests/ai-tools-showcase.test.mjs`:

```js
test('all nine locales contain the aiToolsShowcase block with identical keys', () => {
  const locales = ['en', 'es', 'fr', 'hi', 'ja', 'ko', 'pt', 'ru', 'zh'];
  const required = [
    'eyebrow', 'titleLead', 'titleAccent', 'lede', 'allResults', 'orbit', 'grid', 'hint',
    'selectHint', 'before', 'after', 'open', 'close', 'previous', 'next', 'cardAction',
    'resultLabel', 'statusFilter', 'statusSelected',
  ];
  const shape = (value) => {
    if (typeof value === 'string') return 'string';
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.keys(value).sort().map((k) => [k, shape(value[k])]));
    }
    return typeof value;
  };
  let expectedShape = null;
  for (const locale of locales) {
    const dict = JSON.parse(read(`../locales/${locale}.json`));
    const block = dict.aiToolsShowcase;
    assert.ok(block, `${locale}.json missing aiToolsShowcase`);
    for (const key of required) {
      assert.equal(typeof block[key], 'string', `${locale}.json aiToolsShowcase.${key}`);
      assert.ok(block[key].trim().length > 0, `${locale}.json aiToolsShowcase.${key} empty`);
    }
    for (const tool of ['faceEnhancer', 'photoColorizer', 'objectRemover']) {
      assert.ok(block.descriptions?.[tool]?.trim(), `${locale}.json missing description ${tool}`);
    }
    for (const [key, value] of [['statusFilter', '{count}'], ['statusSelected', '{title}']]) {
      assert.ok(block[key].includes(value), `${locale}.json aiToolsShowcase.${key} missing ${value}`);
    }
    const current = shape(block);
    expectedShape ??= current;
    assert.deepEqual(current, expectedShape, `${locale}.json aiToolsShowcase keys differ from en`);
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --import ./scripts/ts-resolve-hooks.mjs --test tests/ai-tools-showcase.test.mjs`
Expected: FAIL `en.json missing aiToolsShowcase`.

- [ ] **Step 3: Add translated blocks to all nine locales**

Insert the `aiToolsShowcase` object as the last top-level key in each locale file (2-space indentation, valid JSON). Use the English strings above for `en.json`; write natural translations for the other eight, keeping `{count}` / `{title}` placeholders verbatim and tool/model names (`Visage`, `Mjolnir`, `Eren`) unchanged.

- [ ] **Step 4: Validate JSON and run test**

Run: `node -e "for (const l of ['en','es','fr','hi','ja','ko','pt','ru','zh']) JSON.parse(require('fs').readFileSync('locales/'+l+'.json'))"` and re-run the test file.
Expected: PASS (6 tests).

---

### Task 3: Showcase section, styles, and HomePage mount

**Files:**
- Create: `components/home/AIToolsShowcaseSection.tsx`
- Create: `styles/ai-tools-showcase.css`
- Modify: `components/HomePage.tsx` (import + mount between `<AIUpscalerSection />` and `<WorkflowSection />`)
- Test: `tests/ai-tools-showcase.test.mjs`

**Interfaces:**
- Consumes: Task 1 exports (`SHOWCASE_TOOLS`, `SHOWCASE_RESULTS`, `ShowcaseTool`, `ShowcaseResult`, `buildShowcasePath`, `pointOnShowcasePath`, `orbitSlot`, `gridSlot`), Task 2 `t.aiToolsShowcase`, `useApp()` (`navigateTo`, `ViewTab`), `useTranslation()`, `AI_TOOLS` / `AI_TOOL_LIST` from `lib/aiTools.ts`, `ImageCompare` from `./ImageCompare`.
- Produces: default export `AIToolsShowcaseSection()` React component with no props.

- [ ] **Step 1: Add failing wiring and style tests**

Append to `tests/ai-tools-showcase.test.mjs`:

```js
test('home page mounts the showcase between AI Upscaler and Workflow', () => {
  const home = read('../components/HomePage.tsx');
  assert.match(home, /import\s+AIToolsShowcaseSection\s+from\s+['"]\.\/home\/AIToolsShowcaseSection['"]/);
  const upscaler = home.indexOf('<AIUpscalerSection');
  const showcase = home.indexOf('<AIToolsShowcaseSection');
  const workflow = home.indexOf('<WorkflowSection');
  assert.ok(upscaler > -1 && showcase > upscaler && workflow > showcase, 'mount order');
});

test('showcase component wires navigation, comparator, motion lifecycle and a11y', () => {
  const tsx = read('../components/home/AIToolsShowcaseSection.tsx');
  assert.match(tsx, /^'use client';/);
  assert.match(tsx, /useApp\(\)/);
  assert.match(tsx, /navigateTo/);
  assert.match(tsx, /ImageCompare/);
  assert.match(tsx, /useTranslation/);
  assert.match(tsx, /AI_TOOLS/);
  assert.match(tsx, /SHOWCASE_RESULTS/);
  assert.match(tsx, /prefers-reduced-motion/);
  assert.match(tsx, /IntersectionObserver/);
  assert.match(tsx, /ResizeObserver/);
  assert.match(tsx, /visibilitychange/);
  assert.match(tsx, /aria-modal="false"/);
  assert.match(tsx, /aria-live="polite"/);
  assert.match(tsx, /role="dialog"/);
  assert.match(tsx, /id="more-ai-tools"/);
  assert.match(tsx, /ai-tools-showcase\.css/);
  for (const tool of ['faceEnhancer', 'photoColorizer', 'objectRemover']) {
    assert.ok(tsx.includes(tool), `component should reference ${tool}`);
  }
  assert.ok(!/\bwindow\.addEventListener\(['"]keydown/.test(tsx), 'no global keydown listener');
  assert.ok(!/wheel/.test(tsx), 'no wheel hijacking');
  assert.ok(!/document\.body\.classList/.test(tsx), 'no global body classes');
  for (const forbidden of ['position: fixed', '#stage', '#hero', '#panel', '#chips']) {
    assert.ok(!tsx.includes(forbidden), `component must not contain ${forbidden}`);
  }
});

test('showcase stylesheet is scoped, non-fixed, touch-friendly and reduced-motion aware', () => {
  const css = read('../styles/ai-tools-showcase.css');
  assert.ok(css.includes('.ait-'));
  assert.ok(!css.includes('position: fixed'));
  assert.ok(!css.includes('!important'));
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /touch-action:\s*pan-y/);
  for (const forbidden of ['#stage', '#hero', '#panel', '#chips', 'body.']) {
    assert.ok(!css.includes(forbidden), `css must not contain ${forbidden}`);
  }
  const lines = css.split('\n').filter((line) => /^\s*\.[a-z0-9-]+[^{]*\{/.test(line));
  assert.ok(lines.length > 10);
  for (const line of lines) assert.match(line, /\.ait-/, `unscoped selector: ${line.trim()}`);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --import ./scripts/ts-resolve-hooks.mjs --test tests/ai-tools-showcase.test.mjs`
Expected: FAIL reading `AIToolsShowcaseSection.tsx` / missing mount.

- [ ] **Step 3: Implement `components/home/AIToolsShowcaseSection.tsx`**

Structure and behavior (keep state minimal; transforms are written directly to card refs, never via React state per frame):

- **Imports/constants:** `'use client'`; React `useCallback, useEffect, useId, useMemo, useRef, useState`; `useApp`; `useTranslation`; `AI_TOOLS`; data and geometry modules; `ImageCompare`; `'@/styles/ai-tools-showcase.css'`. Define `type Filter = 'all' | ShowcaseTool`, `type Layout = 'orbit' | 'grid'`.
- **State:** `filter` (`'all'`), `layout` (`'orbit'`), `selectedId` (`string | null`), `reduced` (boolean, initialized `false`, synced in `useEffect` from `window.matchMedia('(prefers-reduced-motion: reduce)')` with change listener), `narrow` (`window.matchMedia('(max-width: 899px)')` with change listener), `inView` via `IntersectionObserver` on `sectionRef` (threshold ~0.15), `hovered`/`focusWithin` booleans on stage wrapper. Derived: `visible = filter === 'all' ? SHOWCASE_RESULTS : SHOWCASE_RESULTS.filter(r => r.tool === filter)`; `effectiveLayout: Layout = reduced || narrow ? 'grid' : layout`; `selected = SHOWCASE_RESULTS.find(r => r.id === selectedId) ?? null` (only if still visible).
- **Markup + a11y:**
  - `<section id="more-ai-tools" className="ait-section fh-section" aria-labelledby={titleId} ref={sectionRef}>` inside `<div className="fh-container">`.
  - Header: eyebrow `t.aiToolsShowcase.eyebrow` with `.fh-eyebrow`, `<h2 id={titleId} className="ait-title fh-h2">` containing `titleLead`, decorative inline `<span className="ait-mini" aria-hidden="true">` 3:4 thumbnail cycling through one result per tool (interval only when `inView && !reduced && !selected && !document.hidden`; static first result under reduced motion; clicking it advances/shuffles nothing stateful beyond the thumbnail), and `<span className="ait-accent">{titleAccent}</span>`. Lede `<p className="ait-lede">`.
  - Filter row: `<div className="ait-chips" role="group" aria-label={t.aiToolsShowcase.eyebrow}>` with buttons for `all` + `SHOWCASE_TOOLS`; label for tool = `AI_TOOLS[tool].label`; count from `SHOWCASE_RESULTS.filter(...)`; `aria-pressed={filter === key}`; active chip toggle-off returns to `'all'`.
  - Stage wrapper `.ait-stage` with `data-layout={effectiveLayout}`; inside: `.ait-cards` containing one real `<button type="button" className="ait-card" data-result-id={result.id}>` per visible result in stable data order, `ref` registered per id, `aria-label={`${result.title} — ${AI_TOOLS[result.tool].label} ${t.aiToolsShowcase.resultLabel}. ${t.aiToolsShowcase.cardAction}.`}`, `aria-pressed={selectedId === result.id}`. Card shows `<img src={result.after} alt="" loading="lazy" decoding="async" draggable={false} style={{ objectPosition: result.position }} />` and `.ait-card-tag` with `AI_TOOLS[result.tool].label` plus the shared model display name (`AI_MODEL_DOWNLOAD_NAMES[AI_TOOLS[tool].model].split(' · ')[1]`, yielding `Visage`, `Mjolnir`, or `Eren`; import `AI_MODEL_DOWNLOAD_NAMES` from `lib/aiTools.ts`).
  - Controls: layout segmented toggle (two `<button>`s Orbit/Grid with `aria-pressed`) rendered only when `!reduced && !narrow`; hint text `t.aiToolsShowcase.hint` hidden when `effectiveLayout === 'grid'`? Keep visible in orbit only. Select hint shown when no selected result.
  - Panel: rendered when `selected` is non-null. Desktop (`effectiveLayout === 'orbit'` or wide grid) `.ait-panel` absolutely positioned inside `.ait-stage`; on narrow/reduced reflows below grid via CSS (`position: static` under the narrow media query). `role="dialog" aria-modal="false" aria-labelledby={panelTitleId}`, `tabIndex={-1}`. Contents: tool eyebrow (`AI_TOOLS[selected.tool].label`), `<h3 id={panelTitleId}>{selected.title}</h3>`, description `t.aiToolsShowcase.descriptions[selected.tool]`, metadata row (shared model display name from `AI_MODEL_DOWNLOAD_NAMES`, plus `t.aiToolsShowcase.before` / `t.aiToolsShowcase.after` labels), `<ImageCompare key={selected.id} before={selected.before} after={selected.after} alt={selected.afterAlt} beforeLabel={t.aiToolsShowcase.before} afterLabel={t.aiToolsShowcase.after} aspect="4 / 5" auto={false} />`, CTA button `{t.aiToolsShowcase.open} {AI_TOOLS[selected.tool].label}` calling `navigateTo(selected.tool)`, prev/next circular buttons with `aria-label` from `t.aiToolsShowcase.previous`/`next` cycling `visible` list and wrapping, close button with `aria-label={t.aiToolsShowcase.close}`.
  - Live region: `<p className="ait-live fh-sr" aria-live="polite">{status}</p>` where status is filter change text with `{count}` replaced or `statusSelected` with `{title}` replaced.
- **Selection & focus:** `openResult(id, trigger)` sets `selectedId`, stores trigger element; `useEffect` on `selectedId` focuses panel (`panelRef.current?.focus({ preventScroll: true })`) and on narrow/reduced scrolls panel into view (`scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' })`). `closePanel()` clears `selectedId` and restores focus to the trigger card if still mounted. If `selectedId` is no longer in `visible` (filter change), clear it in the filter handler. Panel `onKeyDown` and selected card `onKeyDown`: Escape closes; ArrowLeft/ArrowRight cycle when focus is inside panel or on the selected card; stop there — never attach these to `window`/`document`. Section-level `onKeyDown` on `.ait-stage` for Escape only.
- **Pointer/keyboard card activation:** card `onClick` calls `openResult(result.id, event.currentTarget)` unless the motion engine recorded a drag (`dragMovedRef.current` true; reset on next pointerdown). Keyboard Enter/Space fires click normally.
- **Motion engine (`useEffect`):**
  - Measure stage content box into refs with `ResizeObserver` (also on mount) — no per-frame `getBoundingClientRect`.
  - Maintain per-card refs in a `Map<string, HTMLButtonElement>` via callback refs. Maintain mutable engine state in a ref: `phase` (radians, start ~`-0.35`), `phaseVelocity`, per-id animated `{x,y,scale,opacity,depth}` and spring velocities, hovered id, dragging state, intro progress.
  - Single `requestAnimationFrame` loop inside one `useEffect`; skip scheduling when `!inView || document.hidden`; cleanup cancels RAF and disconnects observers/listeners on unmount.
  - Targets: in `effectiveLayout === 'orbit'`, compute stage `rx = width * 0.42`, `ry = height * 0.43` (shrink both on `<1100px` stage width), center `(width/2, height*0.53)`, and for each visible result `orbitSlot({ index, count: visible.length, phase, ... })`; apply CSS `translate3d`, `scale`, `rotateZ` (small per-card tilt derived from index), opacity, and `zIndex` from `depth`. In `grid` layout, compute grid columns from measured width (4 ≥1100, 3 ≥760, 2 below), cell size from width, and `gridSlot(...)`; set transforms with no depth dimming (`opacity: 1`, `scale: 1`) and static z-index.
  - Auto-rotation: only when `effectiveLayout === 'orbit' && !selected && !hovered && !focusWithin && !dragging && !reduced && inView && !document.hidden`; advance `phase += dt * (2 * Math.PI / 150)` (~150s per revolution). Ease card positions toward targets with a frame-rate-independent damping factor (`1 - Math.exp(-k * dt)`); snap immediately when `reduced` or when entering grid for the first time to avoid long flights.
  - Drag: `onPointerDown` on `.ait-stage` ignores clicks on buttons/panel/controls; only starts stage spin in orbit mode with primary pointer; `touch-action: pan-y` lets vertical touch scroll through; horizontal movement updates `phase` (and `phaseVelocity` for ~0.93/frame decay inertia after release). If pointer starts on a card, card clicks still work: treat movement under 6px as click; ≥6px sets `dragMovedRef.current = true` and suppresses that card's click. Capture pointer only on the stage for drags. Never call `preventDefault` on wheel or touchmove.
  - Selection focus in orbit: selected card target moves left of the panel (e.g. x ≈ `width * 0.34`, y ≈ `height * 0.5`, scale slightly up, opacity 1, z high); other cards target opacity ~0.2–0.35 and drift toward far side. In grid, selected card just scales ~1.03 and gets a highlight ring.
  - Hover: pointerenter/leave on card buttons set hovered id (orbit only); target scale ~1.05 and raise z; CSS handles border/shadow transitions. No cursor-repulsion physics, no throw physics, no `transform-style: preserve-3d` book faces.
  - Intro: first time `inView` and layout is orbit and not reduced, cards start with opacity 0 and offset toward stage center, stagger by ~60ms over ~700ms; one-shot ref so it never replays.
- **Reduced motion / narrow:** `effectiveLayout` is forced `'grid'`; no RAF targets needed beyond static placement, no intro/transitions; layout toggle hidden; panel renders in normal flow under `.ait-cards` (CSS).

- [ ] **Step 4: Implement `styles/ai-tools-showcase.css`**

All selectors start with `.ait-`. Include:
- `.ait-section` background `#090909` with restrained radial blue bloom + vignette + faint grain (pseudo-element, `pointer-events: none`), padding consistent with `.fh-section`.
- `.ait-stage` relative, `touch-action: pan-y`, `user-select: none`, perspective if used (no `position: fixed`), min-height ~640px desktop, ~560px at 900–1100px.
- `.ait-cards` absolute inset stage (or grid container in grid mode), `.ait-card` absolute top/left 0 with `will-change: transform, opacity`, reset button chrome, width/height from CSS vars set by component (`--ait-card-w`, `--ait-card-h`), 4:5 frame, radius 20px, `#141414` base, `1px solid rgba(255,255,255,.14)`, deep shadow; image `object-fit: cover`; bottom gradient + `.ait-card-tag`; hover/focus-visible border lift; selected ring white/blue.
- Grid mode (`[data-layout="grid"]`): `.ait-cards` relative auto height or cards static/transformed in normal flow such that narrow/reduced pages reflow without overlap; use JS-measured absolute placement only for desktop orbit/grid animation, but CSS at `<900px` and `prefers-reduced-motion` must render `.ait-cards` as a real CSS grid (4/3/2 columns responsive) with static cards and panel below (`position: static`, `margin-top`). Ensure 320px width has no horizontal overflow (min-width 0, chips horizontally scrollable with `overflow-x: auto`).
- Panel: desktop absolute right inside stage (`width: min(400px, 36%)`, max-height calc(100% - 32px), overflow auto, radius 24px, `#111`, border, shadow, z-index above cards); hidden when not in DOM. Mobile/narrow static full-width below cards. Buttons min-height 44px; visible `:focus-visible` outlines (white/blue 2px, offset 2px, plus shadow so visible over imagery).
- Header, chips (active white bg ink text), segmented toggle, hint, `.fh-sr`/screen-reader-only rule, reduced-motion block disabling transitions/animations and forcing grid.
- No `!important`, no global element selectors.

- [ ] **Step 5: Mount in `components/HomePage.tsx`**

Add `import AIToolsShowcaseSection from './home/AIToolsShowcaseSection';` and render `<AIToolsShowcaseSection />` directly after `<AIUpscalerSection onLaunchUpscaler={onLaunchUpscaler} />` and before `<WorkflowSection />`. Change nothing else in the file.

- [ ] **Step 6: Run tests and type check**

Run: `node --import ./scripts/ts-resolve-hooks.mjs --test tests/ai-tools-showcase.test.mjs` → PASS (9 tests).
Run: `npx tsc --noEmit --pretty false` → no errors.

---

### Task 4: Full verification and browser pass

**Files:**
- Verify only; fix within files above if checks fail.

- [ ] **Step 1: Run test suites and type check**

Run:
```bash
node --import ./scripts/ts-resolve-hooks.mjs --test tests/ai-tools-showcase.test.mjs tests/balloon-playground.test.mjs
npx tsc --noEmit --pretty false
npm run build
```
Expected: all tests pass, no TS errors, production build succeeds.

- [ ] **Step 2: Manual browser checks (dev server)**

Start `npm run dev` and check home page at 1440×900, 1024×768, 820×1180, 390×844, 320×844:
- Section appears immediately after AI Upscaler and before Workflow; no layout shift with neighboring sections.
- Desktop: orbit slowly rotates; drag on stage/card spins without blocking page scroll; hover lifts; chips filter with honest counts (2/5/5/12) and 2-card Face Enhancer view centers as a pair; Orbit/Grid toggle animates; clicking a card opens panel left-of-panel focus, comparator drag + keyboard work, prev/next cycles filtered set, CTA navigates to the correct localized tool route, close/Escape restores focus to trigger card; filtering out selected card closes panel.
- Touch/mobile widths: vertical scroll passes through stage; no horizontal overflow at 320px; grid 2 columns (4 desktop, 3 tablet) and panel flows below; chips scroll horizontally.
- Reduced motion (`prefers-reduced-motion: reduce`): static grid immediately, toggle hidden, no rotation/intro, panel/compare usable.
- Offscreen/hidden tab: no RAF work while section out of view; returning resumes without jump.
- Confirm BG Remover, AI Upscaler, Workflow, Footer still unchanged, and pre-existing staged changes were not altered.
