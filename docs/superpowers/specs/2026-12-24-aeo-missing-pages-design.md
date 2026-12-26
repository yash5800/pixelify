# AEO missing pages — short design (Approach A)

Approved by user 2026-12-24: "approach a, and complete what are missing".

## Intent
Close the gaps found by the OpenAEO audit (`aeo/report.md` §11) that remain in this repo, without rewriting existing tool landings.

## Already present (do not recreate)
- Routes `/photo-colorizer/`, `/object-remover/`, `/face-enhancer/` (+ `[lang]` variants) with landing + FAQ components.
- Those three routes are already in `app/sitemap.ts` STATIC_ROUTES.
- Global `WebApplication` JSON-LD with Offer price 0 in `app/layout.tsx`.

## Missing → build
1. `/pricing/` page (en + `[lang]/pricing/`): plain-text free/unlimited/no-account/no-watermark/on-device terms, per-tool table with verified limits, FAQ. Link from footer + Products §6. Add to sitemap STATIC_ROUTES (localized entries auto-generate, so the `[lang]` route is required).
2. Docs articles `photo-colorizer`, `object-remover`, `face-enhancer` in `data/docs/docs-data.ts` (+ sidebar groups), following the `background-remover`/`ai-upscaler` block format.
3. `/products/` five-tool update: lineup section, TOC, meta description/title, per-tool entries linked to routes; pricing callout links to `/pricing/`.
4. `public/llms.txt` listing tools, docs, pricing facts.

## Verified limits (from code, lib/aiTools.ts)
- Object Remover (Eren, 101 MB): JPG/PNG/WebP/AVIF ≤25 MB, max source side 3072.
- Face Enhancer (Visage 162 MB + face detection 228 KB): ≤25 MB, max side 3072.
- Photo Colorizer (Mjolnir, 110 MB): ≤25 MB, max side 2560.
- Upscaler (docs): ≤15 MB input, up to 8×, export ≤16,384×16,384.
- Background Remover (docs-data): up to 20 MB (products page says 15 MB — pricing rows state the docs figure and note model download; do not invent).

## Non-goals
- No rewrites of existing landings/titles/FAQs. No competitor pages (fix 03, later). No deploy/publish.
- No unverified numbers, testimonials, or competitor prices.

## Verification
- `npm run build` (or typecheck) passes; routes `/pricing/`, docs slugs, `/llms.txt` present in build output/sitemap; no other routes touched.
