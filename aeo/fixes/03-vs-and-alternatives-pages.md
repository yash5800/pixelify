# Fix 03 — Build "vs" and "alternatives" pages

- **Action:** Publish comparison pages against the tools AI actually recommends, plus "alternatives" pages for Remove.bg, Photoroom and Upscayl. Use real numbers and say who should choose the other tool.
- **Evidence row:** Report section 6 (who AI recommends instead), section 10, `competitors.md` sections 2 and 4; discovery prompts p11–p18 (alternatives and vs; brand named 0/10 across all three samples).
- **Prompts it should move:** p11 (Remove.bg alternatives free no upload), p12 (Upscayl alternatives in browser), p13 (Photoroom alternatives free), p14 (Topaz Gigapixel browser alternatives), p15 (Remove.bg vs Photoroom), p16 (Upscayl vs LetsEnhance), p17 (LetsEnhance vs Topaz), p18 (cheapest upscale without subscription).
- **Where it goes:** new routes such as `/alternatives/remove-bg/`, `/alternatives/photoroom/`, `/alternatives/upscayl/`, `/vs/upscayl/`, `/vs/topaz-gigapixel/`, plus a `/compare/` hub. Add to sitemap and link from every tool page.

## Why

- Remove.bg closed as a standalone service on 1 December 2026 and moved into Canva. Answers and roundups repeat this and are actively listing replacements. Pixelify is not in those lists.
- Upscayl and Upscale.media are recommended in 5 answers each, Topaz Labs in 4, Photoroom in 3 (including mentions), Pixelcut in 3, Photopea in 3, Pixlr in 3. Pixelify has no comparison page.
- The differentiator all these pages miss: free, unlimited, no upload, no account, in the browser.

## Page 1 — Remove.bg alternatives (highest priority)

**URL:** `/alternatives/remove-bg/`
**Title:** Free Remove.bg alternatives that don't upload your photos
**First two sentences:**

> If you want a free background remover that does not upload your photos, use a browser tool that processes the image on your device. Pixelify's Background Remover is free, unlimited, needs no account and adds no watermark; it runs entirely in your browser.

**Content:**
- Short note: remove.bg's standalone site closed on 1 December 2026 and its background remover moved into Canva. Cite remove.bg's own FAQ (`https://www.remove.bg/faq.md`) and date the claim. Do not state Canva's current free limits without checking them.
- Comparison table (check every row before publishing): tool, price/free limit, upload or local, account needed, watermark, batch, platforms. Rows: Pixelify Background Remover, Upscayl (desktop upscaler, not a remover — only include if relevant), Photopea (browser, free with ads), Pixlr, Canva/remove.bg successor, Adobe Express.
- "Who should pick Canva": if you already design in Canva and want a cutout inside a design editor.
- "Who should pick Photopea": if you want manual layer masking and no AI.
- "Who should pick Pixelify": private cutouts, unlimited use, no account, no watermark, no upload.
- FAQ: Is it really free? Does it upload my photo? What are the limits? (20 MB input per docs; edge quality on hair/fur/glass.)
- Schema: `FAQPage` + `WebApplication` offer 0.

## Page 2 — Upscayl alternatives in the browser

**URL:** `/alternatives/upscayl/`
**Title:** Upscayl alternatives that run in the browser (no install, no upload)
**First two sentences:**

> Upscayl is a free desktop app that upscales images on your own computer. If you cannot install software, Pixelify's AI Image Upscaler does the same job in your browser, on your device, with no upload and no account.

**Content:**
- Say plainly what Upscayl is: free, open source, Windows/macOS/Linux desktop, runs Real-ESRGAN-family models on a Vulkan GPU (source: upscayl.org). Upscayl Cloud is a separate paid/credit service (source: upscayl.org).
- Say who should pick Upscayl: batch desktop work, offline, large volumes, you have a Vulkan GPU and can install an app.
- Say who should pick Pixelify: browser-only, no install, phone or laptop, 2×/4×/8× upscaling, face restoration, sharpening, denoising, color correction, HDR boost, free and unlimited, no upload.
- Comparison table: price, local vs cloud, install, account, watermark, platforms, max scale, extras. Use the live Pixelify `/products/` and `/docs/ai-upscaler/` numbers; link Upscayl claims to upscayl.org.
- Mention other browser alternatives honestly (OpenPixels, Rescroll, Upscale.media) and what they charge or require (for example OpenPixels asks for a free sign-in to save; Upscale.media uploads to its servers). Cite their own pages.
- FAQ: Is Pixelify free like Upscayl? Does Pixelify need a GPU? (WebGPU with WASM fallback; slower without a GPU.) Can I upscale to 8×? (Yes, per docs; export up to 16,384 × 16,384.)
- Schema: `FAQPage` + `WebApplication` offer 0.

## Page 3 — Photoroom alternatives (free background removal)

**URL:** `/alternatives/photoroom/`
**Title:** Free Photoroom alternatives for background removal
**First two sentences:**

> Photoroom is a paid product-photo studio with a limited free plan. If you only need clean cutouts for free, Pixelify's Background Remover removes them in your browser, with no account, no watermark and no upload.

**Content:**
- Fair summary of Photoroom: ecommerce workflow, batch editing, AI backgrounds and shadows, paid plans (check photoroom.com pricing on the day; do not copy stale numbers).
- Who should pick Photoroom: sellers who need AI scenes, shadows, templates and a catalog workflow.
- Who should pick Pixelify: free, unlimited cutouts; privacy (on-device); no account; no watermark; up to 20 MB input; transparent PNG or solid background.
- Mention other free alternatives from the answers: Pixelcut, Pixlr, Photopea, Adobe Express, Canva, and say what their free limits are only if checked.
- FAQ: Is Pixelify free for product photos? Does it upload images? Does it make white-background product photos? (Yes: remove the background and export a transparent PNG or a solid background; see the tool page.)

## Page 4 — Pixelify vs Upscayl (short comparison)

**URL:** `/vs/upscayl/`
**Title:** Pixelify vs Upscayl: browser vs desktop upscaling
- Two-column table: install, price, processing location, account, watermark, platforms, max scale, restoration extras, batch.
- Verdict: Upscayl for offline desktop batch; Pixelify for browser/no-install/phone/private single-photo work.
- Link to the Upscayl alternatives page; use `FAQPage` schema.

## Page 5 — Pixelify vs Topaz Gigapixel (browser alternative)

**URL:** `/vs/topaz-gigapixel/`
**Title:** Pixelify vs Topaz Gigapixel: free browser upscaling vs paid desktop restoration
- Topaz: paid desktop/web tool with models, batch and face recovery; check topazlabs.com on the day for price (answers cited $149–$199/year and $19/month; do not hard-code without re-checking).
- Pixelify: free, browser, on-device, no account, unlimited; upscaling plus face restoration, denoise, sharpen, color correction, HDR; colorizer is a separate tool.
- Who should pick Topaz: heavy professional batch work, dust/scratch restoration workflows, someone who wants desktop controls and paid support.
- Who should pick Pixelify: budget, privacy, no install, occasional photos.

## Internal linking

- Link `/compare/` hub from the nav or footer; link each vs page from the matching alternatives page and tool page.
- Add all comparison URLs to `sitemap.xml`.
- Do not copy competitor marketing text; summarize facts and cite their pages.

## Outreach drafts (never send without the user's OK)

**List inclusion request (under 100 words):**

> Hi — I saw your [list name] of [free upscalers / background removers]. Could you consider Pixelify.me? It is a free browser tool that upscales photos up to 8× and removes backgrounds on the user's device, with no upload, no account, no credit limit and no watermark. It fits your "no sign-up / private" criteria and is free with no paid tier. Happy to send screenshots or a demo file if useful. — [name], Pixelify

**Reddit reply (only in threads asking for no-upload/local tools; state affiliation):**

> I work on Pixelify (pixelify.me), so take this as self-interest. For anyone asking for a no-upload background remover: it runs the model in the browser, is free with no account or watermark, and handles up to 20 MB images. If you need masking control, Photopea or GIMP is still the better pick; if you need batch desktop work, rembg or Upscayl are worth a look.

**YouTube creator note:**

> Hi — for your browser-upscaler comparison, would Pixelify.me be useful as the "free, on-device, no account" option? It upscales 2×/4×/8× in the browser with face restoration and denoise, no upload or watermark. Happy to provide a test image and settings so it is a fair comparison.

## Checklist

- True to live site: Pixelify facts are from `/products/`, `/docs/`, `/privacy/`, `/terms/`, `PRODUCT.md`. Competitor facts must be re-checked on their sites on the publish date and linked.
- No invented numbers, customers or quotes.
- First two sentences answer the question.
- Competitors described fairly, including where they are the better choice.
- Prices and limits as text.
- One comparison per page.
