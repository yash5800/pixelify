# Pixelify AEO — TODO

Source: `aeo/competitors.md` + `aeo/report.md` fix list. Checked 24 Dec 2026.
Status key: `[x]` done in repo (uncommitted/undeployed unless noted) · `[ ]` open

## Blocker: ship what's built

- [ ] Commit + deploy all AEO changes — AI engines only see the live site, so nothing below moves answers until this ships
  - [x] `/pricing/` page (en + localized) built
  - [x] Tool pages problem fixed in repo: colorizer/object-remover/face-enhancer routes + landings + FAQs already existed; docs articles + `/products/` five-tool update added (`competitors.md` §2/§5 predate this)
  - [x] `/llms.txt` added
  - [x] Play Store links removed from `aeo/` answers/notes/results

## Build next (code, in `aeo/fixes/` order) — done in repo 24 Dec 2026, pending commit/deploy

- [x] Fix 03 — vs/alternatives pages (draft: `aeo/fixes/03-vs-and-alternatives-pages.md`):
  - [x] Pixelify vs Upscayl (`/vs/upscayl/`)
  - [x] Pixelify vs Topaz Gigapixel (browser alternative) (`/vs/topaz-gigapixel/`)
  - [x] "Remove.bg is now Canva: free no-upload alternatives" (`/alternatives/remove-bg/`)
  - [x] Photoroom alternatives for free background removal (`/alternatives/photoroom/`)
  - [x] Upscayl alternatives that run in the browser (`/alternatives/upscayl/`)
  - [x] `/compare/` hub + footer "Compare" link + links from `/products/`; competitor facts checked 24 Dec 2026 on upscayl.org, photoroom.com/pricing, topazlabs.com/pricing, remove.bg (data-driven: `lib/comparisons.ts`)
- [x] "Restore a faded scanned photo at home without uploading it" guide page (`/restore-old-photos/`, targets p06, p21, p24)
- [x] Sitemap `lastmod` for static + docs + localized routes (`CONTENT_UPDATED` constant in `app/sitemap.ts`; blog posts keep their own dates). Note: English-only pages (compare/alternatives/vs/restore/docs) are excluded from localized sitemap entries, following the docs precedent
- [x] Brand-name consistency: page titles now end "| Pixelify.me" across `lib/seo-pages.ts` (all languages) and app/lib/components route metadata (49 titles)

## External — needs your accounts / public posting (won't do unprompted)

- [ ] Create G2 product profile — consistent description: "Free on-device AI photo editor in the browser: 4x/8x upscaling, background removal, object removal, face enhancement and black-and-white photo colorization. No upload, no account, no watermark."
- [ ] Create Capterra product profile (same description)
- [ ] Create Product Hunt listing (same description)
- [ ] Claim/fix Gridinsoft profile — remove "Sports" category, add real product description
- [ ] Pitch roundup lists that AI cites and never name Pixelify (`competitors.md` §3–4):
  - [ ] jitendra.co, techpilot.ai, saastrials.com, specifiction.org (best upscaler lists)
  - [ ] theinterregnum.net, statwharf.com, rankozo.com, saaspicks.org, goodlisticle.com (bg remover lists)
  - [ ] aipresso.com, retailpresso.com ("Photoroom alternatives")
- [ ] Reddit — reply honestly in existing threads (`competitors.md` §4): r/MerchByAmazon, r/software (×2), r/upscaling, r/ProductivityApps
- [ ] YouTube — pitch demo/review to Curious Refuge, Take Better Photos, PiXimperfect
- [ ] Google Search Console + Bing Webmaster Tools: submit sitemap; consider IndexNow
- [ ] Verify real AI-crawler access in Cloudflare/server logs (user-agent test in `site-check.json` can't prove it)

## Verify & measure

- [ ] Spot-check 2–3 category queries on google.com by hand (`competitors.md` §3 caveat — web search ≠ Google)
- [ ] Collect other engines via `aeo/paste-pack.md`: Gemini, Perplexity, Google AI Mode, Copilot, claude.ai (consumer apps, temp chat); optional app-vs-API + second-country spot checks
- [ ] 2–4 weeks after deploy: re-run same prompts, same way → `aeo/answers-<date>/`, rescore with `score_answers.py`, compare against `aeo/results.json`
- [ ] Track AI referrals (ChatGPT/Perplexity/Gemini/Copilot referrers, `utm_source=chatgpt.com`) in site analytics; baseline last 30 days of AI-crawler hits in logs
