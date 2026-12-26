# Fix 01 — Publish pages for the Photo Colorizer, Object Remover and Face Enhancer

- **Action:** Create three standalone, indexable pages (plus docs entries) for the app tools that the public site does not describe. Link them from `/products/`, the homepage tools section and the docs; add them to `sitemap.xml` and JSON-LD.
- **Evidence row:** Report section 11 item 1; `accuracy.md` b05; `competitors.md` section 2; discovery prompts p06, p22, p23, p24, p02, p07, p21 (all "Not in the running").
- **Prompts it should move:** p22 (colorize without a website), p23 (remove an unwanted object online free), p06 (clean up faded scans and add colour at home), p24 (make a scanned photo less faded and sharper), p02/p07/p21 (old family photo restoration).
- **Where it goes:** new routes in the site, e.g. `/photo-colorizer/`, `/object-remover/`, `/face-enhancer/` (or `/tools/...`), plus `/docs/photo-colorizer/`, `/docs/object-remover/`, `/docs/face-enhancer/`. Add URLs to sitemap and `/products/`.

## Why this is first

`/products/` and the sitemap describe only the AI Image Upscaler and Background Remover. ChatGPT answer b05 (branded) said Pixelify's "listed features don't include ... a specific colorization tool", and p22 sent buyers to Photoshop and GIMP instead. The app code has all three tools; AI cannot recommend what public pages do not state.

## Page 1 — Photo Colorizer

**URL:** `/photo-colorizer/`
**Title (buyer question):** How to turn a black and white photo into colour without uploading it
**Meta description:** Colorize black-and-white and faded photos in your browser. Free, no account, no upload. Keeps the original detail and lets you adjust the colour.

**First two paragraphs (draft, from `PRODUCT.md`):**

> You can turn a black-and-white family photo into colour in your browser with Pixelify's Photo Colorizer. Drop in a scan and it predicts colour while keeping the photo's original brightness and detail, so grain and features are not redrawn. Your photo never leaves your device, and there is no account to create.
>
> Open the Photo Colorizer, choose a JPG, PNG, WebP or AVIF file up to 25 MB, and let the on-device model run. Drag the before/after slider to compare, then adjust colour strength, brightness, contrast and saturation and download a PNG. The model is about 110 MB and is downloaded once, then reused from your browser cache. A desktop or laptop is recommended for speed.

**Sections to include:**
- Who it is for: people scanning family albums and archive prints; people with one old black-and-white photo.
- How it works: predicts colour only and keeps the original luminance, so detail and grain survive at source resolution. Runs on WebGPU with a WASM fallback.
- Limits: one image at a time (multiple images run through the job strip); no batch export; no genealogy-specific features; no cloud backup; no accounts. Very large images are bounded by the tool's maximum source side.
- What it does not do: it guesses colour; clothes, eyes and backgrounds may not match reality. It does not repair tears or scratches. Pair it with the upscaler and face restoration for damaged scans.
- FAQ (use real answers only): Does it upload my photo? (No, on-device.) Is it free? (Yes, unlimited, no account, no watermark.) Can I adjust the colours? (Yes: colour strength, brightness, contrast, saturation without another model run.) Does it keep the original detail? (Yes, keeps original luminance; check the slider.)
- One honest before/after pair: `public/photo-colorizer/tree-bw.webp` and `public/photo-colorizer/tree.webp`. No invented testimonials, customers or accuracy scores.
- CTA: launch Photo Colorizer.
- JSON-LD: `WebApplication` with `applicationCategory: "PhotoApplication"`, `offers: { "@type": "Offer", "price": "0", "priceCurrency": "USD" }`, and `FAQPage` with the real Q&A above.

**Answer-engine passage to put near the top (2 sentences):**
> To colorize a black-and-white photo without sending it to a website, use a browser tool that runs the model on your device. Pixelify's Photo Colorizer is free, needs no account, and keeps the original brightness and detail while adding colour.

## Page 2 — Object Remover

**URL:** `/object-remover/`
**Title (buyer question):** How to remove an unwanted object from a photo free, without uploading it
**Meta description:** Remove an unwanted object, person or blemish in your browser with Pixelify's on-device Object Remover. Free, no account, no watermark.

**First two paragraphs (draft):**

> You can remove an unwanted object from a photo for free with Pixelify's Object Remover. Brush over the item you want gone and the on-device model rebuilds the area behind it; your photo is processed in your browser and is not uploaded.
>
> Drop a photo into the Object Remover, mask the object including its shadow or edges, and run the tool. When it finishes, compare the result with the original and download the full-resolution image. It is free, needs no account, and adds no watermark.

**Sections:**
- How to get a clean result: include the shadow; go slightly past the object's edge; erase busy backgrounds in smaller parts.
- Limits: one job at a time; results depend on the background; check repeated patterns and fine edges. Do not claim batch export or scratch repair.
- Privacy: same on-device statement as the other tool pages.
- FAQ: Is it free? Does it upload my photo? Does it work without an account? Can I remove a person? (Only where you have the right to edit the image; see Terms section 04.)
- Model note if you want to name it: the pipeline uses an Eren model; only state this if you are comfortable naming it publicly.
- JSON-LD: `WebApplication` + `Offer` price 0 + `FAQPage`.

## Page 3 — Face Enhancer

**URL:** `/face-enhancer/`
**Title (buyer question):** How to sharpen a blurry face in an old photo in your browser
**Meta description:** Improve soft faces in old or blurry photos on your device with Pixelify's Face Enhancer. Free, no account, no upload.

**First two paragraphs (draft, keep cautious):**

> You can make a blurry face in an old photo clearer with Pixelify's Face Enhancer, which runs on your device in the browser. It improves face detail in portraits and family photos without uploading the image or asking for an account.
>
> Open the Face Enhancer, add the photo, and run the enhancement. Compare the face with the original before you save, because restored faces can differ from the real person. Pixelify's terms state that face restoration moves a blurry face toward a learned ideal, not necessarily the original person.

**Sections:**
- Who it is for: old family portraits, group photos and scanned prints with soft faces.
- Honest limits: face restoration can invent plausible details; keep the untouched scan; do not use output as evidence or a record (Terms section 05).
- Privacy and price: on-device, free, no account.
- Related tools: upscaler, photo colorizer, background remover.
- JSON-LD: `WebApplication` + `Offer` price 0 + `FAQPage`.

## Internal links and localisation

- Add a "Tools" group on `/products/` with all five tools: AI Upscaler, Background Remover, Photo Colorizer, Object Remover, Face Enhancer.
- Add the three new pages to the docs sidebar and to the getting-started "Creative Enhancement Suite" section.
- Add to `sitemap.xml` with real `lastmod` dates. Localised versions can follow later; start with the English pages.
- Update `/products/` copy that currently says "one site with three surfaces" and names only two tools.

## Checklist

- True to live site / repo: yes. Colorizer details come from `PRODUCT.md`; object removal uses an Eren model in `utils/ai/pipelines.ts`; face enhancer exists in `workers/aiTool.worker.ts`. Do not add unverified claims.
- No invented numbers, customers, quotes or results.
- First two sentences answer the question.
- Competitors not named; no unfair claims.
- Prices and limits written as text.
- One question per page.
