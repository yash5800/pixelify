# Pixelify — AEO report

17 December 2026 · market: US

## 1. The verdict

ChatGPT (Codex CLI agent + web search) recommended Pixelify in **0 of 24** discovery answers. It did not name Pixelify or cite pixelify.me once, even when the question described the exact problem Pixelify solves: cut a background without uploading (p04), remove backgrounds in bulk for a shop without per-photo fees (p09), or colorize a black-and-white family photo without sending it to a website (p22). On the 10 buying-stage prompts (alternatives, vs, price), Pixelify appeared in **0 of 30** answers across three samples each.

## 2. Where you stand

Pixelify mention rate: **0% (0/24)**. Recommended rate: **0% (0/24)**. Own site cited: **0% (0/24)**.

For comparison, examples from Jam's published audits (these are mention rates from Jam's case studies, not targets): a category leader about 29%, a strong niche brand 16.7% of category answers, a rarely-named early brand 8.9%, a new brand 0 of 720. Zero is a common starting point; this audit shows the cause is structural (nothing on the public site targets these questions), not just low brand awareness.

## 3. Assumptions

| Item | Value |
|---|---|
| Brand | Pixelify (pixelify.me) |
| Sells | Free, on-device browser photo editor: AI upscaling and background removal; the repo also has Object Remover, Face Enhancer and Photo Colorizer, but they are not on public indexable pages |
| Buyers | Family-photo restorers, casual photo owners, small online sellers, privacy-conscious users |
| Market | US |
| Engine collected | ChatGPT via Codex CLI agent + web search (model reported: gpt-6-luna) |
| Samples | 1 per discovery prompt (24 total); 3 samples per prompt for p11–p20 (30 answers total). Branded prompts b01–b05, one sample each |
| Date | 17 December 2026 |
| Prompt set | `aeo/prompts.md` (24 discovery + 5 branded) |
| Prior subagent answers | The earlier session's opencode/antigravity subagent answers were **not** used for scoring (different agent, several missing/truncated, possibly contaminated by local instructions) and were deleted on 24 Dec 2026 as unused clutter |

## 4. Scoreboard

Discovery prompts only (branded excluded).

| Metric | Result |
|---|---|
| Recommended | 0/24 |
| Mentioned | 0/24 |
| Own site cited | 0/24 |
| First place | 0/24 |
| Share of voice | 0% (0 of 54 recommendations given) |

By prompt type:

| Type | Count | Recommended | Mentioned | Own site cited |
|---|---|---|---|---|
| best | 6 | 0/6 | 0/6 | 0/6 |
| persona | 4 | 0/4 | 0/4 | 0/4 |
| alternatives | 4 | 0/4 | 0/4 | 0/4 |
| vs | 3 | 0/3 | 0/3 | 0/3 |
| price | 3 | 0/3 | 0/3 | 0/3 |
| howto | 4 | 0/4 | 0/4 | 0/4 |

By words (category vs buyer):

| Words | Count | Recommended | Mentioned |
|---|---|---|---|
| category | 12 | 0/12 | 0/12 |
| buyer | 12 | 0/12 | 0/12 |

The words gap is **0 points**: both sides are zero. Jam's audits usually find brands win category words and vanish on buyer words. Pixelify vanishes on both, so the gap is not the first problem here; the absence of question-matching public pages is.

Three-sample check (p11–p20, 10 prompts × 3 samples): brand named **0/30**, own site cited **0/30**. Per prompt: 0/3 on every one of p11–p20.

## 5. Why you lost

| Label | Count | Prompts |
|---|---|---|
| Not in the running | 22 | p01–p07, p09–p20, p22–p24 |
| Open ground (no vendor recommended) | 2 | p08 (clean white-background product photos on a budget), p21 (fix a blurry photo of grandparents and print it big) |
| Cited, not picked | 0 | — |
| Named, not picked | 0 | — |
| Wrong facts | 0 | — |

Example for the biggest label: p22 asks how to turn a black-and-white family photo into colour without sending it to a website. The answer recommended Photoshop Neural Filters Colorize and GIMP; it did not name Pixelify, although the app has a Photo Colorizer. Its own answer to the branded question b05 says Pixelify has no "specific colorization tool", because no public page says it does.

Open ground examples:
- p08: the answer gave a photography setup (white poster board, window light) and did not recommend any software. A "how to get white-background product photos on a budget" page could own this.
- p21: the answer gave scanning, sharpening and print-size steps with Photoshop as a passing example, and recommended no tool vendor. A "fix a blurry photo of your grandparents for printing" page could own this.

## 6. Who AI recommends instead

Brands recommended in 2 or more discovery answers (all 24):

| Brand | Answers recommended in | Share of voice |
|---|---|---|
| Upscale.media | 5 | 9.3% |
| Upscayl | 5 | 9.3% |
| GIMP | 5 | 9.3% |
| Topaz Labs | 4 | 7.4% |
| Adobe Photoshop | 4 | 7.4% |
| Pixelcut | 3 | 5.6% |
| Photopea | 3 | 5.6% |
| Pixlr | 3 | 5.6% |
| Unbagrnd | 2 | 3.7% |
| Remove.bg | 2 | 3.7% |
| Magnific | 2 | 3.7% |
| LetsEnhance | 2 | 3.7% |

Brands recommended in 1 answer: Photoroom (only 1 in discovery; 3 mentions overall including vs prompts), Preview, BG Remover Bulk, Apple Photos, Rescroll, OpenPixels, ImgUpscaler, Adobe Express, Canva, Krea, Clipdrop, Stayput, Cleanup.pictures, Google Photos.

Untracked competitors found and added to `brand.json` during scoring: Photopea, Upscale.media, Pixlr, GIMP, Magnific, Unbagrnd, Adobe Photoshop, Canva. Twelve single-answer names were left untracked: Preview, BG Remover Bulk, Apple Photos, Rescroll, OpenPixels, ImgUpscaler, Adobe Express, Krea, Clipdrop, Stayput, Cleanup.pictures, Google Photos.

## 7. Up for grabs

- p08 — clean white-background product photos on a budget: no software vendor recommended.
- p21 — fix a blurry photo of grandparents and print it big: no vendor recommended (answers differ across samples; see Limits).

p19 (free background removal, no watermark, no account) is close: it recommended a small untracked tool, Stayput, in sample 1, and named no tracked brand. That is a winnable price/buyer question.

## 8. Engines compared

Only one engine was collected: ChatGPT via Codex CLI agent + web search. No engine comparison, no app-vs-API spot check, no country spot check. See Limits.

## 9. Wrong facts

No wrong facts about Pixelify were found in the branded answers. All 5 branded answers match the live site on price, on-device processing, features and AI-output caveats. One gap is covered in `aeo/accuracy.md`: answers describe Pixelify as lacking a colorizer and scratch/tear repair, which is true of the public website but not of the app code.

## 10. Why competitors win

Full notes: `aeo/competitors.md`. Short version:

- ChatGPT cited vendors' own tool, docs and pricing pages most: Adobe, Upscayl, Upscale.media, Topaz, LetsEnhance, Photopea, Pixlr, Remove.bg, Pixelcut, Photoroom. Pixelify's domain was cited 0 times.
- Pixelify's public site only exposes two tools (Upscaler, Background Remover). Colorizer, Object Remover and Face Enhancer exist in the app but have no public indexable page; answers recommending tools for those jobs cannot find them.
- Competitors have free-limit and pricing text on dedicated pages, so answers can quote numbers. Pixelify has no `/pricing` page (404).
- Pixelify has no "vs" or "alternatives" pages, while third-party "Photoroom alternatives" and "free background remover" lists name Pixelcut, Photoroom, Upscayl, Remove.bg, Photopea and Pixlr, and do not name Pixelify.
- Reddit threads and YouTube comparisons in this category recommend Upscayl, Topaz, Photopea, GIMP, Magnific, MyHeritage, Bigjpg and browser-local tools like OpenPixels, Rescroll, Stayput and krakenhub; none seen in search named Pixelify.

## 11. Site problems

From `aeo/site-check.json` (run 17 December 2026), worst first:

1. **Missing public pages for three app features.** The sitemap (178 URLs) has upscaler, bg_remove, docs, products, blog and legal pages, but no colorizer, object remover or face enhancer page. `/products/` says Pixelify is "one site with three surfaces" and names only two tools. AI cannot recommend what public pages do not state.
2. **`/pricing` returns 404.** No plain-text price page exists. Free/unlimited/no-account terms are on `/products/` section 06 and the homepage, but not on a page AI treats as pricing, and the pricing check failed.
3. **No comparison or alternatives pages.** No "Pixelify vs Upscayl", "vs Topaz", "vs Remove.bg", "vs Photoroom", or "Remove.bg alternatives" page in the sitemap.
4. **`/llms.txt` returns 404.** Low-cost fix; helps coding agents more than chat answers.
5. **Sitemap freshness incomplete.** 178 URLs counted, only 72 have `lastmod`; newest `2026-11-26`; 8 distinct dates. Many localized pages repeat the same content across 10 languages.
6. **JS-only tool workspaces.** The marketing and docs text is in raw HTML (homepage 11,119 text chars), so crawlers get page copy; the editor itself needs JavaScript. That is expected for a browser tool, but it means each tool needs its own text page.
7. **Crawler access is fine.** robots.txt allows all (`Allow: /`); all 13 tested AI crawler user agents got HTTP 200 with no challenge; no noindex in the 40-page crawl; 39 of 40 pages returned 200 (only `/pricing` 404); canonicals present on all crawled pages except the 404. Schema on the homepage includes Organization, WebApplication, Offer, FAQPage, Question, Answer, WebSite, ImageObject. CDN test caveat applies: user-agent tests from our IP do not prove real bot access; check Cloudflare/server logs to confirm.
8. **No dedicated brand profile on tool review sites.** Search found only a Gridinsoft safety page that mislabels the site under "Sports, Artificial Intelligence", and no G2, Capterra or Product Hunt listing. Competitors have these.

## 12. Agent check

Skipped. `brand.json` has `devtool: false`; Pixelify is a consumer photo tool, not a developer tool.

## 13. Fix list

Ranked by how many buyer prompts each can move, with prompt types weighted (alternatives, vs, price before best before howto/persona).

1. **Publish standalone indexable pages for Photo Colorizer, Object Remover and Face Enhancer.** Add them to `/products/`, the docs sidebar, internal links, sitemap and JSON-LD (`WebApplication` + `Offer` price 0). Each page title should be the buyer question, and the first two sentences should answer it directly with "runs in your browser, no upload, free, no account". Targets: p06, p22, p23, p24 (colorize / remove object / restore scans), plus p02, p07, p21 (face/old-photo restoration). See `aeo/fixes/01-missing-tool-pages.md`.
2. **Create a `/pricing` (or `/free`) page with plain-text terms.** State: free, unlimited, no account, no watermark, no subscription, no cloud upload; list which tools are included and what runs on-device. Add it to the nav, footer and sitemap, and reference it from FAQ. Targets: p04, p05, p09, p10, p11, p18, p19, p20. See `aeo/fixes/02-free-pricing-page.md`.
3. **Build "vs" and "alternatives" pages:** "Pixelify vs Upscayl", "Pixelify vs Topaz Gigapixel (browser alternative)", "Remove.bg alternatives that are free and don't upload your photos", "Photoroom alternatives for free background removal", "Upscayl alternatives that run in the browser". Use a real comparison table with price, upload behavior, limits and platforms; include who should pick the competitor. Targets: p11, p12, p13, p14, p15, p16, p17, p18. See `aeo/fixes/03-vs-and-alternatives-pages.md`.
4. **Get Pixelify onto the roundup pages AI already cites or that rank for these questions.** Pitch the upscaler and bg-remover lists found in `aeo/competitors.md` (jitendra.co, techpilot.ai, saastrials.com, specifiction.org, theinterregnum.net, statwharf.com, rankozo.com, saaspicks.org, goodlisticle.com, aipresso.com/retailpresso.com Photoroom alternatives). Lead with the differentiator they all miss: free, unlimited, no upload, no account, browser-only. Targets: p01, p03, p08, p09, p11–p20.
5. **Add an "Upscayl vs Pixelify" / "browser upscaler privacy" presence on Reddit and YouTube.** Answer threads in r/software, r/upscaling, r/ProductivityApps and r/MerchByAmazon where people ask for no-upload/local tools, with honest comparisons; pitch demo videos to channels that already compare upscalers (Curious Refuge, Take Better Photos, PiXimperial). Targets: p02, p07, p10, p12, p16, p21.
6. **Add a "Remove.bg is now Canva: free no-upload alternatives" page.** Remove.bg's standalone shutdown is repeated in answers and third-party lists; buyers will search for replacements. Position Pixelify as free, unlimited, on-device. Targets: p11, p13, p15, p19.
7. **Add a "Restore a faded scanned photo at home without uploading it" guide** that ends with the on-device steps (color correction, denoise, sharpen, face restoration, upscale, colorize if shipped). Targets: p06, p21, p24.
8. **Create G2, Capterra and Product Hunt profiles** with one consistent description: "Free on-device AI photo editor in the browser: 4x/8x upscaling, background removal, object removal, face enhancement and black-and-white photo colorization. No upload, no account, no watermark." Also claim the Gridinsoft profile to fix the "Sports" category. (Ask user before posting anything public.)
9. **Add `/llms.txt`** listing the tool pages, docs, pricing facts and limits.
10. **Fix sitemap lastmod coverage** (72/178 URLs have dates) and submit sitemap to Google Search Console and Bing Webmaster Tools; consider IndexNow. Verify AI crawler hits in Cloudflare/server logs, because the user-agent test cannot prove real bot access.
11. **Keep the brand name consistent as "Pixelify.me"** in titles, H1 and first paragraph to separate it from the Android photo-to-pixel-art app, the Shopify Pixelify app and pixelify.app.

## 14. Limits

- **One engine.** Only ChatGPT via Codex CLI agent + web search was collected. Gemini, Google AI Mode, Perplexity, Copilot and claude.ai were not collected. These results do not show how buyers see Pixelify in those engines.
- **Codex is not the consumer ChatGPT app.** The model (`gpt-6-luna`) and web search may differ from what a logged-out user sees in Temporary Chat. Treat this as "ChatGPT (agent + web search)", directional.
- **Sample size.** 1 sample per prompt for 24 discovery prompts; 3 samples per prompt for p11–p20 only. Answers vary between runs. p19 and p21 in particular showed variation (Stayput appeared in one sample; no vendor in others). All 3 samples agreed on 0 mentions for every buying-stage prompt, which makes the zero stable for this engine.
- **One day, one country.** Snapshot from 17 December 2026, US market. AI answers and competitor pricing change.
- **Hand-filled recommendation lists.** I read every answer and filled `recommended` in `results.json`; a different reviewer could classify marginal tool mentions (for example Photoshop as a passing example in p21/p24) differently. This changes competitor counts slightly, not Pixelify's 0.
- **Not measured:** Google AI Overviews, Gemini, Perplexity, Copilot, claude.ai, app vs API spot check, second-country check.
- **Search tool is not Google.** Search excerpts used for competitor notes came from the agent's web search, not google.com; spot-check 2–3 queries on Google if ranking matters.

## Measurement

No analytics access was requested or checked. To compare the next run with this one, track AI referrals in the site's analytics (GA4, PostHog, Plausible, Fathom or Vercel Analytics): filter referrals from `chatgpt.com`, `perplexity.ai`, `gemini.google.com`, `copilot.microsoft.com`, and URLs carrying `utm_source=chatgpt.com` or `utm_source=openai`. Add "ChatGPT / AI assistant" to any "how did you hear about us" field. In server/CDN logs, count hits and top pages by AI user agents over the last 30 days as a baseline. Many AI visits have no referrer or tag, and Google AI Mode clicks look like normal Google organic traffic, so treat these as lower bounds.

## From the makers of this skill

This is an ad. This audit is a free skill made by Jam (spreadjam.com). It is one snapshot, from ChatGPT (Codex CLI agent + web search), on 17 December 2026. Jam asks AI engines the same kind of questions on a schedule and keeps the history. Nothing in this report depends on it. https://www.spreadjam.com/start?utm_source=openaeo&utm_content=report
