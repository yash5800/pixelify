# Fix 02 — Create a `/pricing` (or `/free`) page with plain-text terms

- **Action:** Publish a crawlable pricing/free page stating the price, limits, account and watermark terms as plain text, and link it from the nav, footer, FAQ and sitemap.
- **Evidence row:** Report section 11 item 2; `site-check.json` problem "`/pricing` returned 404"; discovery prompts p18, p19, p20 (price) and p04, p05, p09, p10, p11 (free / no upload / no account).
- **Prompts it should move:** p18 (cheapest way to upscale without a subscription), p19 (free background remover no watermark no account), p20 (how much to pay in 2026), p09 (bulk backgrounds without per-photo fees), p10/p11 (free, no cloud upload).
- **Where it goes:** new page `/pricing/` (or `/free/`), linked from header/footer, `/products/` section 06, FAQ schema and `sitemap.xml`.

## Why

`/pricing` returns 404 today. The facts exist on `/products/` (section 06) and the homepage, but answers could not cite a pricing page, and p18/p20 quoted competitor prices from Upscayl, Upscale.media, Topaz and Magnific without mentioning Pixelify. A clear price page is easy for answer engines to quote.

## Draft page

**URL:** `/pricing/`
**Title:** Pixelify pricing: free, unlimited, no account
**Meta description:** Pixelify is free to use with no account, no watermark and no subscription. See what is included and what runs on your device.

**Hero copy (first two sentences):**

> Pixelify is free to use. There is no subscription, no credit system, no watermark and no account to create, and the tools run in your browser so your photos are not uploaded.

**What is included (plain table):**

| Tool | Price | Account needed | Watermark | Where processing runs | Main limits |
|---|---|---|---|---|---|
| AI Image Upscaler | Free, unlimited | No | No | Your browser (WebGPU/WASM) | Model files are downloaded once and cached; large images depend on device memory; exports up to 16,384 × 16,384 (per docs) |
| Background Remover | Free, unlimited | No | No | Your browser | Input up to 20 MB (per docs); edge quality varies on hair, fur and transparent items |
| Photo Colorizer | Free | No | No | Your browser | JPG/PNG/WebP/AVIF up to 25 MB; model about 110 MB downloaded once; desktop recommended |
| Object Remover | Free | No | No | Your browser | One job at a time; check repeated textures and edges |
| Face Enhancer | Free | No | No | Your browser | Restored faces can differ from the real person; keep the original |

Fill in the Object Remover and Face Enhancer rows with the exact limits from the app before publishing; do not publish a number you have not checked.

**Sections:**
- "What 'free' means": no credits, no subscription, no trial timer, no watermark, no account. Compute runs on your own device, which is why there is no per-image cost.
- "What we collect": no accounts; anonymous visit and leaderboard records; Google AdSense ads set their own cookies; preferences and model weights stay in your browser. Link to `/privacy/`.
- "Is there a paid plan?" No. If that ever changes, state the date and terms here first.
- "Compare": one small table is enough — Pixelify (free, on-device) vs paid credit tools generally. Do not quote competitor prices here unless checked; put competitor comparisons on the vs pages (fix 03).
- FAQ (for `FAQPage` schema): Is Pixelify really free? Do I need an account? Is there a watermark? Are my photos uploaded? Do I need a GPU? (No; WebGPU with WASM fallback, slower on CPU.) What is the catch? (Model download on first use; processing speed depends on your device.)
- Footer note: "Last updated: [date]" only when content really changes.

**Also update:**
- Header/footer link "Pricing" or "Free" to `/pricing/`.
- `/products/` section 06 link to `/pricing/`.
- `sitemap.xml`: add `/pricing/` with a real `lastmod`.
- Add `Offer` (`price: "0"`, `priceCurrency: "USD"`) to the `WebApplication` schema.
- Optionally make `/pricing` redirect to `/pricing/` if both are requested.

## Checklist

- True to live site: free, unlimited, no account, no watermark, no upload are all stated on `/products/`, `/privacy/` and `/terms/`. Limits above come from the live docs; verify the two blank rows before publishing.
- No invented stats or competitor prices.
- First two sentences answer the question.
- Prices and limits are text.
- One topic: price and terms.
