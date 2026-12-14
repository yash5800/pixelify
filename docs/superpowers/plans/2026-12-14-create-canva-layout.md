# Create Page Canva-Layout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild `/create` as a Canva-structured dashboard (sidebar, search hero, quick actions, template/project rails, sizes) in Pixelify's dark DESIGN.md theme, with every control wired to existing flows.

**Architecture:** Rewrite `components/CreateHub.tsx` from dialog-hub to dashboard shell. Pure config/filter helpers extracted to `lib/createDashboard.ts` (nav items, quick actions, section filtering) and unit-tested; rails reuse Lane G real thumbnails (`buildTemplatePreviewPage`/`loadTemplateThumbnail`), Task 9 lazy taxonomy (`loadSizePresetGroups`/`filterPresetGroups`), Task 6 smart-field interception on apply, and `lib/localProjects.ts` project listing. Site Navbar/Footer not rendered on this page (editor-style app shell); other pages untouched.

**Tech Stack:** Next.js 14.2.33, React 18.3, Tailwind 3.4, lucide-react. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-14-create-canva-layout-design.md`

## Global Constraints

- Theme tokens (DESIGN.md, Direction B — no light exception): canvas `#090909`, surface-1 `#141414`, surface-2 `#1c1c1c`, hairline `#262626`, ink-muted `#999999`, accent `#0099ff` selection/focus only (never fill), white pill primary CTA, radii lg 15px / xl 20px / pill 100px, 44px targets, 150–180ms ease-out, reduced-motion honored.
- No Canva logo/branding/trademark copy; Pixelify name/content throughout. Generic labels only.
- Every control wired (no dead buttons); sidebar/quick actions resolve only to real routes/preset ids.
- Lazy discipline: taxonomy via existing dynamic import; template thumbnails via Lane G lazy IntersectionObserver + cache; never mount/render 551 templates or 325 presets eagerly.
- Preserve flows: preset click → editor dims via existing `buildStudioEditorUrlParams`; custom-size dialog; starter apply; smart-template fill interception (Task 6) incl. deep-link deferral (cross-check fix: cancel must not leave markers); existing 43 quick presets unchanged.
- Tests: `node --import ./scripts/ts-resolve-hooks.mjs --test scripts/<name>.test.mjs`; `npm run build` green per task gate. No new test framework.

## Review Focus

1. **Smart template clicked from rail** → fill dialog opens, cancel leaves no marker pages in any savable state (Task 6 deferral intact) — Task 2 tests + code-path evidence.
2. **Preset/quick-action with stale/unknown id** (deep link, taxonomy id) → resolves via existing lookup or no-ops safely, never crashes page — Task 1 config tests pin every id exists.
3. **Search with no matches / taxonomy load failure** → empty state with clear action; page still usable — Task 3.
4. **Zero local projects** → empty projects rail with working Create CTA, no broken thumbnails — Task 2.
5. **Mobile 390px** → sidebar collapsed, hero/search/Create reachable, rails scroll horizontally, no horizontal page overflow — Task 4 screenshot check.

---

### Task 1: Dashboard shell — sidebar, hero/search, quick actions

**Files:**
- Create: `lib/createDashboard.ts` (pure config + filtering), `scripts/create-dashboard.test.mjs`
- Modify: `components/CreateHub.tsx` (shell structure; keep existing handlers: preset open, custom-size dialog, starter data)

**Interfaces:**
- Produces: `CREATE_NAV_ITEMS: {id,label,href,icon}[]`, `CREATE_QUICK_ACTIONS: {id,label,presetId?,customSize?}[]`, `filterDashboardTemplates(query, category)` pure helpers consumed by Task 2 rails.
- Consumes: existing `STUDIO_FORMAT_PRESETS`, `buildStudioEditorUrlParams`, custom-size dialog state/handlers already in CreateHub.

- [ ] **Step 1: Write failing config tests** — every nav href is an existing route (`/`, `/create`, `/editor`, AI tool routes); every quick-action presetId exists in `STUDIO_FORMAT_PRESETS`; custom-size action flagged; filter matches label/title/tags case-insensitively, empty query returns all.
- [ ] **Step 2: Run to verify failure.** `node --import ./scripts/ts-resolve-hooks.mjs --test scripts/create-dashboard.test.mjs` → FAIL (module missing).
- [ ] **Step 3: Implement `lib/createDashboard.ts`** + shell in CreateHub: sidebar (desktop), top app-bar (mobile: logo, search, Create), hero heading + single search surface, white-pill Create button (existing custom-size/blank path), quick-action circles row. DESIGN.md tokens only.
- [ ] **Step 4: Run tests + build.** PASS; build green.
- [ ] **Step 5: Commit** `feat(create): Canva-layout dashboard shell (sidebar, hero, quick actions)`.

### Task 2: Template + projects rails

**Files:**
- Modify: `components/CreateHub.tsx` (rails), reuse Lane G helpers from `Real_Assests/templates/studioTemplates.ts` / StudioSideDrawers thumbnail loader pattern
- Test: extend `scripts/create-dashboard.test.mjs` (filter/category semantics)

**Interfaces:**
- Consumes: Task 1 helpers; `STUDIO_TEMPLATES`; Lane G `buildTemplatePreviewPage` + thumbnail loader/cache; `listLocalProjects` (lib/localProjects.ts); existing apply flow (`?template=` builder / editor navigation used by current hub).
- Produces: Recommended rail (category pills, lazy real thumbnails, click → existing apply incl. smart interception), Starter layouts rail (today's premium cards preserved), Your projects rail (cards from local projects, empty state).

- [ ] **Step 1: Write failing tests** for rail filtering (category pill ∩ search query; empty results) at pure-helper level.
- [ ] **Step 2: Run to verify failure.**
- [ ] **Step 3: Implement rails** — thumbnails lazy (IntersectionObserver + cache, Lane G pattern), horizontal scroll rows with arrow/see-all where pattern fits, project cards via existing open path. No eager mounts.
- [ ] **Step 4: Run tests + build.** PASS. Stroke-check in report: smart template click path reaches Task 6 interception (code trace).
- [ ] **Step 5: Commit** `feat(create): template + projects rails with real thumbnails`.

### Task 3: Sizes section + mobile collapse + search states

**Files:**
- Modify: `components/CreateHub.tsx` (sizes embed, responsive shell)
- Test: extend `scripts/create-dashboard.test.mjs` (search empty-state logic if extracted)

**Interfaces:**
- Consumes: Task 9 `loadSizePresetGroups` + `filterPresetGroups` (lib/studioFormats.ts), existing custom-size dialog.
- Produces: All-sizes grouped section (lazy load on first expand/search), mobile layout (top bar, horizontal nav pills, scrollable quick row/rails), search no-results state with clear.

- [ ] **Step 1: Write failing test** for combined dashboard search semantics (query matches templates OR sizes; clearing restores defaults).
- [ ] **Step 2: Run to verify failure.**
- [ ] **Step 3: Implement** sizes embed reusing Task 9 components/logic from current hub (move, don't duplicate logic), responsive breakpoints, empty/loading states.
- [ ] **Step 4: Run tests + build.** PASS.
- [ ] **Step 5: Commit** `feat(create): grouped sizes embed + mobile dashboard layout`.

### Task 4: Visual QA gate

**Files:**
- Create: none (evidence in report; screenshots to `/tmp/opencode/` not committed unless repo convention dictates)

- [ ] **Step 1: Screenshot desktop 1440 + mobile 390** of `/create` via headless Chromium against the dev preview (or state honest fallback evidence if no browser available).
- [ ] **Step 2: Checklist sign-off in report** — Canva pattern items present in order (sidebar, hero/search, create CTA, quick row, template rail, projects rail, sizes); no dead controls; no horizontal overflow mobile; no console errors on load.
- [ ] **Step 3: Click-through evidence** — preset → editor dims params; custom-size dialog opens; one smart template → fill dialog; project card opens (code-path + URL evidence acceptable where browser is unavailable, labeled as such).
- [ ] **Step 4: Full suite + build** (`scripts/*.test.mjs` all, `npm run build`) green.
- [ ] **Step 5: Commit** any QA fixes as `fix(create): ...` with report reference.

## Self-Review Notes

- Spec coverage: sidebar/hero/quick/rails/sizes/mobile/states map to Tasks 1–3; acceptance (screenshots, click-throughs, lazy discipline, build+suites) = Task 4. Non-goals honored (no Canva branding, no other pages, no new routes).
- Type consistency: helpers named once in Task 1 (`CREATE_NAV_ITEMS`, `CREATE_QUICK_ACTIONS`, `filterDashboardTemplates`) and consumed unchanged in Tasks 2–3.
- Review Focus: items 1–5 pinned in Tasks 2, 1, 3, 2, 4 respectively.
