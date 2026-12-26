# AEO Missing Pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the missing `/pricing/` page, three docs articles, five-tool `/products/` update, and `/llms.txt` (Approach A).

**Architecture:** Mirror existing patterns exactly: pricing follows About/Products (`PricingPage` in `components/pages/` + client `PricingView` wrapper + `app/pricing` and `app/[lang]/pricing` routes). Docs articles follow the `background-remover` block format in `data/docs/docs-data.ts`.

**Tech Stack:** Next.js App Router, TypeScript, Tailwind utility classes already in use.

**Spec:** `docs/superpowers/specs/2026-12-24-aeo-missing-pages-design.md`

## Global Constraints
- No unverified numbers; limits only from spec's verified list.
- No competitor prices/names on pricing page; no testimonials.
- Existing tool landings, titles, FAQs untouched.
- User supplied execution method (native, implement now) — no plan-review wait.

## Review Focus
- Localized `/<lang>/pricing/` sitemap URLs 404 if `[lang]/pricing` route missing → route is a required task, verified in build output.
- Pricing table limits contradicting app code (25 MB / side caps) → values copied from `lib/aiTools.ts`.
- Footer link breaking other locales → use existing `getLangHref('/pricing')` pattern.
- Docs sidebar slug without article (or vice versa) → both added together, build catches missing article render.
- PageShell client-component boundary → pricing page must go through a `'use client'` wrapper like ProductsView.

---

### Task 1: Pricing page
**Files:** Create `components/pages/PricingPage.tsx`, `components/PricingView.tsx`, `app/pricing/page.tsx`, `app/[lang]/pricing/page.tsx`; Modify `app/sitemap.ts` (STATIC_ROUTES), `components/Footer.tsx` (Product/Resources link), `components/pages/ProductsPage.tsx` §6 (link + "both tools"→"all five tools")
- [ ] Write PricingPage with PageShell: hero answer, included-tools table (verified limits), "what free means", "what we collect" (link /privacy/), "paid plan? No", FAQ section.
- [ ] Wrapper + routes mirroring About; metadata canonical `/pricing/` + localizedHref.
- [ ] Sitemap entry `{ path: '/pricing/', changeFrequency: 'monthly', priority: 0.7 }`.
- [ ] Footer link via getLangHref.
- [ ] Build passes; `/pricing/` and `/es/pricing/` in build output.

### Task 2: Docs articles for 3 tools
**Files:** Modify `data/docs/docs-data.ts` (navGroups AI TOOLS + 3 articles: photo-colorizer, object-remover, face-enhancer)
- [ ] Articles in background-remover block format with verified limits (25 MB, side caps 2560/3072/3072, model sizes 110/101/162 MB), honest caveats (color guesses; face may differ from person — link /terms/).
- [ ] Build passes; `/docs/photo-colorizer/` etc. render.

### Task 3: Products five-tool update
**Files:** Modify `components/pages/ProductsPage.tsx`, `app/products/page.tsx` (+ check `[lang]/products`)
- [ ] TOC + lineup + sections for the 3 tools with route links; title/meta updated; pricing callout links `/pricing/`.
- [ ] Build passes.

### Task 4: llms.txt
**Files:** Create `public/llms.txt`
- [ ] Lists all 5 tools, pricing facts, docs links, privacy summary. Served at `/llms.txt`.

### Task 5: Verify
- [ ] `npm run build` clean; grep build output for pricing/docs routes; run existing test script if defined in package.json.
- [ ] No commit unless user asks (working tree has unrelated changes).
