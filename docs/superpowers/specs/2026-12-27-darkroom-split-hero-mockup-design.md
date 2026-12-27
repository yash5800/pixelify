# Darkroom Split Hero Mockup — Design

Date: 2026-12-27
Status: awaiting approval

## Intent

Give Pixelify a cinematic home hero modelled on the supplied darkroom reference: an amber-lit developing tray holding a tree print that comes alive in color. The visual is the metaphor for Pixelify's Photo Colorizer. The Flow watermark on the clip is left untouched.

The hero must still read as Pixelify, not a generic dark landing page: on-device processing, no uploads, free use, no account.

## Goals

- Build a standalone preview route at `/hero-mockup` that renders the new hero without touching the live home page.
- Make the developing tree print the focal point, with copy on the left in the dark negative space.
- Shift the hero atmosphere from cool green to warm amber while keeping Pixelify's dark studio identity.
- Keep the supplied clip intact, including its watermark. No inpainting, blurring, cropping tricks, or overlays in the lower-right corner.
- Carry trust cues for on-device, no-upload, free use, and keep the real tree before/after assets available as proof elsewhere on the page.
- Keep the existing leaderboard announcement strip and below-the-fold home content out of scope.

## Non-goals

- Replacing the live `Hero.tsx`, `HomePage.tsx`, or locale strings.
- Removing the watermark or rerunning any video generation/upscaling pipeline.
- Redesigning navigation, below-the-fold sections, or other tool pages.
- Adding new product claims, statistics, or testimonials.

## Anti-goals

- A centered staircase headline floating over the developing print.
- Green neon glow, generic AI gradient blobs, or glassmorphism panels.
- Covering the tree print or the watermark with CTA cards, badges, or proof widgets.
- Copy that implies cloud processing or an account.

## Chosen approach

**Darkroom Split (user-selected).** A full-bleed darkroom clip with the developing tray and tree print weighted to the right. A left-aligned editorial copy column sits over a dark left-to-right gradient so the print stays visible. Warm amber grading and glow replace the hero's current green accents.

Alternatives considered and dropped:

- **The Print Is The Proof** — left copy panel plus a framed before/after tree toggle on the right. Strong proof, but less faithful to the full-bleed darkroom reference and more UI-heavy.
- **Midnight Contact Sheet** — centered poster headline with a floating before/after print card. Closest to the current centered structure, but it would cover the developing print and soften the cinematic reference.

## Layout and visual direction

- **Route:** `app/hero-mockup/page.tsx`, scoped component `components/hero-mockup/DarkroomHero.tsx`, styles `styles/darkroom-hero.css` with a `.dh-` prefix.
- **Assets:** copy the untouched clip and reference still into `public/hero-mockup/` as `darkroom.mp4` and `darkroom-poster.jpg`. The video keeps its original bytes and watermark. The poster is used for first paint and reduced-motion fallback.
- **Canvas:** warm near-black `#050403`; warm white text `#fff6ea`; muted copy `#c9b8a6`; amber accent around `#f0a45d`. The site's dark canvas `#090909` continues below the hero.
- **Composition:** video covers the hero; a left-to-right dark gradient protects copy contrast, and a bottom fade blends into the page. The text column occupies the left ~42% on desktop. No UI is placed over the lower-right watermark area.
- **Type:** Playfair Display for the editorial serif phrase; Plus Jakarta Sans for supporting copy and buttons; monospace for the small eyebrow label.
- **Hero copy:**
  - Eyebrow: `ON-DEVICE PHOTO LAB`
  - Headline: *Let the past* / **develop in color.**
  - Subcopy: "Restore natural color to black-and-white and faded family photos. Pixelify runs entirely in your browser — no uploads, no account, free to use."
  - Primary CTA: `Colorize a photo` → `/photo-colorizer/`
  - Secondary CTAs: `BG Remover` → `/bg_remove/`, `AI Upscaler` → `/upscaler/`
  - Trust row: `No uploads · No account · Free`
- **Details:** small amber status dot beside the eyebrow; thin hairline divider above the trust row; understated scroll cue that scrolls to a short review note below the hero.

## Motion and behavior

- Video: autoplay, loop, muted, playsInline, poster first frame.
- `prefers-reduced-motion: reduce`: show poster still, skip entrance animations.
- Entrance: subtle staggered fade/rise for eyebrow, headline, subcopy, CTAs, and trust row. No parallax or scroll hijacking.
- Buttons: pill-shaped, white primary and dark translucent secondaries; hover lifts slightly and moves the arrow. Keyboard focus ring in warm white.
- The preview page does not use the `.fh-page` wrapper, so existing home overrides cannot leak in. The future live integration point is documented in the component.

## Constraints

- Supplied clip: 640×360, 24 fps, 8.04 s, H.264 + AAC; reference still: 1337×746.
- Fonts are already imported by `styles/index.css`; no new font dependency.
- Existing home hero is fixed-height under a 114 px header offset. The mockup should fill the viewport below a matching top offset while allowing content not to clip on short screens.
- Responsive behavior: on mobile the copy stacks above the lower part of the print, the video crop favors the tree print, CTAs wrap, and the watermark is not deliberately covered by copy.

## Left to the builder my call

- Exact gradient stops, spacing, and mobile breakpoint values after visual verification.
- Whether the scroll cue uses the existing pill treatment or a simpler line; either way it stays centered and away from the watermark.
- Review note styling below the hero.

## Verification

- Run the route locally and inspect at desktop (1440×900), tablet, and mobile (390×844).
- Confirm the clip's watermark is visible and unmodified, copy remains legible over the footage, and reduced-motion shows the poster.
- Confirm `git diff` leaves the live home hero untouched.
