# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: people restoring family-history photographs — scanning old family albums, inherited prints, and archive photographs, often working through a batch at a desk or laptop. They need believable color that does not damage the original detail, and they need to keep private family photos private. Casual owners of one old or faded photo are also served, but the page is designed first for the person who cares about the archive.

## Product Purpose

Pixelify's Photo Colorizer restores natural color to black-and-white and faded photographs entirely in the browser. Success means a first-time visitor trusts the page enough to drop a private photograph, sees a believable color result at the original resolution, and can download it without an account.

## Positioning

The colorizer predicts chroma only and keeps the original luminance, so detail and grain survive at source resolution. The Mjolnir model runs on-device in the browser: the photo is never uploaded, there is no account, and the tool is free. Cloud colorization services and hand-painted restorations cannot truthfully copy that combination.

## Operating Context

Users bring scanned prints, archive photographs, and faded digital files — JPG, PNG, WebP, or AVIF, up to 25 MB. Desktop or laptop is recommended for speed. The model is fetched on first use (~110 MB) and reused from the browser cache. Users upload one or several images, compare original and colorized with a slider, adjust color strength, brightness, contrast, and saturation without another inference, then download a PNG. The shared Pixelify studio adds a job filmstrip, automatic run on upload, model-download progress, success chimes, and points for completed runs.

## Capabilities and Constraints

Implemented: drag-and-drop or file picker; multiple images with a job strip; auto-run after upload; on-device inference via WebGPU with WASM fallback; model progress and cancellation; before/after comparison; live color adjustments; PNG download; local model caching; anonymous visitor tracking and a community leaderboard; reward points for successful runs. The experience is dark-only inside the AI studio. A real browser is required; performance depends on the device, and very large images are bounded by the tool's max source side. Do not claim genealogy-specific features, batch export, cloud backup, or account features that do not exist.

## Brand Commitments

Pixelify name and logo. The dark AI-studio visual identity (confirmed by the user) with the shared navigation and footer. On-device privacy and free, no-account use are product commitments the page must state truthfully. The model may be named Mjolnir but the naming is not mandatory. Retain the lone-tree before/after pair as demo proof.

## Evidence on Hand

Demo before/after pair: `public/photo-colorizer/tree-bw.webp` (original) and `public/photo-colorizer/tree.webp` (colorized). The earlier horse pair is still on disk. No other verified colorizer results, customer quotes, press, case studies, or usage benchmarks exist. Never fabricate testimonials, customers, accuracy benchmarks, or archive provenance.

## Product Principles

- Privacy is the product, not a footnote: the photo stays on the device.
- Prove the result with real evidence; one honest before/after beats invented archives.
- Color must look believable and preserve the photograph's original grain and detail.
- Make the first try immediate: upload, see the comparison, adjust, download.
- Keep the calm, dark Pixelify studio identity; brand lives in precise details, not decoration.

## Accessibility & Inclusion

The comparison slider is keyboard-operable (arrow keys, Home/End) and the page honors `prefers-reduced-motion`. Preserve keyboard access, visible focus states, and reduced-motion behavior in any redesign.
