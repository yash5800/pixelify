# Create page: Canva-layout dashboard in Pixelify dark theme

Date: 2026-12-14
Status: draft — awaiting partner approval. Size: small change (one page).

## Intent

`/create` becomes a Canva-structured dashboard (sidebar · search hero ·
quick actions · template/project rails) rendered in Pixelify's binding
dark `DESIGN.md` theme (partner pick, Direction B). Same recognizable
layout pattern as Canva's home; Pixelify branding, copy, templates, and
data throughout — no Canva logo, assets, or verbatim marketing copy.

## Goals

- `/create` layout matches Canva dashboard structure section-for-section.
- Every control is wired to existing Pixelify behavior (presets, custom
  size dialog, template apply/deep-link, local projects, taxonomy picker).
- Desktop + mobile responsive; lazy template thumbnails (Lane G renderer
  previews); taxonomy stays lazy-loaded (Task 9 pattern preserved).

## Non-goals

- No Canva branding/logo/trademark copy; no light-theme exception
  (DESIGN.md dark tokens govern, per Direction B).
- No changes to other pages' nav, the editor shell, or site Navbar/Footer.
- No new routes: sidebar items link to existing surfaces only.

## Anti-goals

- Dead buttons: every sidebar/quick-action control must navigate or act.
- Eager rendering: 551 templates / 325 presets must never mount eagerly.
- Breaking existing flows: preset click → editor dims, custom-size
  dialog, starter apply, and `?template=` deep links keep working.

## Constraints

- Stack frozen (Next 14.2 / React 18 / Tailwind 3); COMPONENT: `components/CreateHub.tsx` is the page (781 lines, dialog-style today).
- Theme tokens (DESIGN.md): canvas `#090909`, surface-1 `#141414`,
  surface-2 `#1c1c1c`, hairline `#262626`, ink-muted `#999999`, accent
  `#0099ff` selection/focus only, white pill primary CTA, radii
  lg 15px / xl 20px / pill 100px, 44px targets, 150–180ms ease-out,
  reduced-motion honored.
- Data: `STUDIO_FORMAT_PRESETS` (43) + lazy taxonomy groups (Task 8/9),
  `STUDIO_TEMPLATES` (551 incl. converted+variants, Lane G thumbnail
  helper `buildTemplatePreviewPage`/`loadTemplateThumbnail`), local
  projects via `lib/localProjects.ts`, smart-field interception on
  template apply (Task 6 — deep-link deferral must keep working).

## Approach (partner picked)

- **A. Light Canva-faithful** — rejected by partner (breaks dark theme).
- **B. Canva layout, dark Pixelify theme — CHOSEN.** Structure below.
- **C. Reskin current dialog hub only** — rejected (not a dashboard).

## Design (Direction B)

Page shell (replaces dialog hub on `/create`; own app-bar, site nav hidden
here like the editor workspace):

1. **Left sidebar (desktop ≥1024px):** Pixelify logo → `/`; nav:
   Home `/`, Create (active, `/create`), Templates → `/editor`
   (templates drawer surface), Projects → page projects rail anchor
   (scrolls) or `/editor` projects, Brand Kit → `/editor` (Your Kit),
   Apps & AI → `/editor` apps. Bottom: AI tools links (Upscaler,
   BG Remover, Object Remover, Face Enhancer, Colorizer — existing
   routes). No dead items.
2. **Main column top:** search input (filters templates + sizes on-page)
   + prominent white-pill **Create a design** button (own primary action;
   opens custom-size flow / blank editor at last size — reuse existing
   custom-size dialog path).
3. **Hero:** heading “What will you design today?” + short subline;
   search bar is the hero search (single search surface, not duplicated).
4. **Quick actions row:** circular icon buttons bound to existing preset
   ids (Instagram post, Story, YouTube thumbnail, Presentation,
   Poster/Flyer, Resume/Doc) + Custom size (dialog). Each navigates
   exactly like today's preset click (`buildStudioEditorUrlParams`).
5. **Template rails:** category pills (reuse existing filter logic);
   “Recommended for you” rail of real renderer thumbnails (Lane G
   helper, lazy IntersectionObserver, cache), click → existing apply
   flow incl. smart-field interception (Task 6). “See all” → `/editor`.
6. **Your projects rail:** local projects (existing list APIs) as cards
   with thumbnails; empty state with Create CTA. Card click opens the
   existing project-open path.
7. **All sizes section:** existing grouped taxonomy picker (Task 9)
   embedded (search + collapsible groups + custom size), lazy-loaded.
   Starter-layout cards from today's hub become a rail inside/above
   this section (content preserved, premium pilot set unchanged).
8. **Mobile (<1024px):** sidebar collapses to top app-bar (logo, search,
   Create button); nav becomes horizontal pill row under hero;
   quick actions horizontally scrollable; rails scroll horizontally.

States: search no-results (clear action), taxonomy loading skeleton,
empty projects, reduced-motion (no animated transitions beyond 150ms
color/opacity), keyboard focus visible (`#0099ff` ring).

## Acceptance

- Screenshot QA desktop (1440) + mobile (390): section order matches
  Canva pattern checklist (sidebar, hero/search, create CTA, quick row,
  template rail, projects rail, sizes).
- Click-throughs: preset → editor at right dims; custom size dialog;
  template apply (incl. one smart template → fill dialog); project card
  opens; sidebar links resolve.
- No eager mount of 551 thumbs/325 presets (lazy patterns preserved);
  `npm run build` + full script suite green; no console errors on load.
