# Branded accuracy check — Pixelify

Engine: ChatGPT (Codex CLI agent + web search). One sample per branded prompt.
Collected: 17 December 2026. Live pages checked: `/`, `/products/`, `/privacy/`, `/terms/`, `/docs/getting-started/`, `/docs/ai-upscaler/`.

## Summary

- 5 of 5 branded answers describe Pixelify.me correctly on price, on-device processing, features and limits.
- No wrong claim about Pixelify was found in the branded answers or in the 24 discovery answers.
- One accuracy/discoverability gap: b05 says Pixelify has no "specific colorization tool", and no "dedicated repair for tears or scratches". That is true of the public website and docs as crawled on 17 December 2026, but the app code has a Photo Colorizer, an Object Remover and a Face Enhancer (`PRODUCT.md`, `components/views/PhotoColorizerView.tsx`, `ObjectRemoverView.tsx`, `FaceEnhancerView.tsx`). AI can only describe what the public pages say, so buyers are told Pixelify lacks tools it already has.
- Another naming issue: Pixelify.me is regularly described next to the unrelated `pixelify.app` Android app and a Shopify app. The answers warn about this, but it dilutes the brand. The site's `not_confused_with` in `brand.json` now handles the Android app.

## Claim-by-claim

| Prompt | Claim in the answer | Live source | Verdict |
|---|---|---|---|
| b01 "what is Pixelify?" | Pixelify.me is a browser-based image editor for enlarging images and removing backgrounds; processing happens in the browser and images are not uploaded. | Homepage, `/products/` | Correct. |
| b01 | A separate Pixelify app turns photos into pixel art. | Separate unrelated product with the same name; not Pixelify.me (which has no mobile app) | Correctly distinguished. |
| b02 "how much does Pixelify cost?" | Pixelify.me is free, with unlimited upscaling and background removal; no subscription, account or watermark. | `/products/` section 06 Pricing: "free with unlimited use: no credits, no subscription, no trial timer, no watermark, no account." | Correct. |
| b02 | Other products named Pixelify (Shopify app, pixel-art app) may have different pricing. | Other products | Correct caveat. |
| b03 "on-device or server?" | Processes photos on the device; privacy policy says images stay in browser memory and are not uploaded. | `/privacy/` sections 01–03 | Correct. |
| b03 | "Both products say they send some non-photo data, such as site usage or app diagnostics." | `/privacy/` says an anonymous browser ID records page views and leaderboard points, and Google AdSense sets its own cookies. No account data. | Substantially correct for Pixelify.me; "diagnostics" is a reasonable summary of the app claim, not a website claim. |
| b04 "Pixelify vs Remove.bg" | Pixelify is free, unlimited, no account, no watermark; images stay on-device. | Homepage, `/products/` | Correct. |
| b04 | remove.bg closed as a standalone service on 1 December 2026 and its remover moved to Canva. | Claim about a competitor, cited to `remove.bg/faq.md`; not independently re-checked in this audit. Two third-party pages in web search repeat the same date (goodlisticle.com, backgroundless.io). | Plausible; not a Pixelify claim. |
| b05 "good for restoring old family photos?" | Offers denoising, sharpening, face restoration, color correction and upscaling, all in the browser. | `/docs/ai-upscaler/`, `/products/`, `/privacy/` | Correct. |
| b05 | Terms warn that face restoration may not match the original person and can invent plausible detail. | `/terms/` section 05 AI output: "Face restoration moves a blurry face toward a learned ideal, not necessarily the original person." | Correct. |
| b05 | "Its listed features don't include dedicated repair for tears or scratches, or a specific colorization tool." | Public `/products/` lists two tools (AI Image Upscaler, Background Remover) plus the enhancement suite. No public page lists a colorizer, scratch repair or object remover; these are not in the sitemap. App code does have a Photo Colorizer and Object Remover. | True of the public site, but the site hides real features. Fix the site, not the answer. |

## Fixes

1. Publish indexable pages and docs for the Photo Colorizer, Object Remover and Face Enhancer, and add them to the sitemap and `/products/`. See `aeo/fixes/01-missing-tool-pages.md`.
2. Keep the "AI can change faces" caution on those pages, as the Terms already do. It builds trust and stops the answer from recommending blind restoration.
3. Make the product name consistent ("Pixelify.me" vs "Pixelify") so the three same-name products stay separate in answers.
