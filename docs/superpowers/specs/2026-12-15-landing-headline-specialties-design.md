# Landing headline specialties — design

**Approach chosen:** A — bespoke animated headline per tool, sharing only the
cycle/stagger mechanics proven by the Photo Colorizer headline. (B, one generic
component with a `variant` prop, was rejected: the five effects are genuinely
different — color sweep, blur, erase, snap, checkerboard clip — and a shared
variant API would abstract over animation internals that don't actually repeat.)

## Intent

Each tool's landing hero title should *perform* what the tool does, the way the
colorizer headline already does: gray letters colorize one by one. The other
four landing titles are currently static white text, and colorizer is the only
one demonstrating its feature in the headline itself.

## Current state

| Tool | Headline | Today |
|---|---|---|
| Photo Colorizer | "Bring your photos back to life." | Letters start `#999` gray, sweep rainbow hues staggered, replay per cycle (`PhotoColorizerWorkspace.tsx:58`, `styles/ai-studio-upload.css:93`) |
| Face Enhancer | "Bring faces back into focus." | Static muted gray; "focus." white/glow (`ai-studio-upload.css:79-87`) |
| Object Remover | "Object gone. Photo intact." | Plain white |
| Upscaler | "Every detail, back in place." | Plain white; `.pxup-quiet` has no CSS definition |
| BG Remover | "Keep the subject. Lose the background." | Plain white; `.pxup-quiet` also undefined |

All five render through `AiStudioUpload`'s `title: ReactNode` prop into
`h1.pxup-title` (`components/ai/AiStudioUpload.tsx:221`), so no contract change
is needed — each workspace passes its own headline component, exactly as the
colorizer does.

## Per-title specialty

1. **Photo Colorizer — keep as-is.** Gray → rainbow hue sweep per letter,
   replaying. This is the reference implementation whose mechanics the others
   reuse. No behavior change.
2. **Face Enhancer — blur → focus pull.** Title starts blurred (~10px) and
   muted, pulls sharp; "focus." snaps in last with its existing glow — like
   autofocus hunting then locking. Animate at word level (filter on whole
   words), not per letter, to bound paint cost on the 56–96px headline.
3. **Object Remover — brush erase.** A sweep crosses "Object gone." and those
   letters fade/dissolve in stagger (opacity + slight blur/drift, echoing the
   workspace's brush strokes), leaving "Photo intact." solid; the cycle then
   restores the full title. Resting state is always the complete headline.
4. **Upscaler — snap into place.** Letters start offset/jittered, slightly
   blurred with wide letter-spacing, then snap one by one into final position
   and sharpness — the text gets "back in place" and higher-resolution, as the
   copy says. "place." receives the lock-in emphasis (and `.pxup-quiet` gets
   its first real definition, or is replaced by the new classes).
5. **BG Remover — transparency dissolve.** "Keep the subject." stays solid;
   "background." transitions solid → checkerboard (`background-clip: text`
   with a checker gradient) → near-transparent, then resets next cycle. The
   word removes its own background.

## Shared mechanics

- Per-letter/word spans with CSS custom properties for stagger delay
  (`--pxup-letter-delay`), following `ai-studio-upload.css:93-109`.
- Replay cycle: run animation, rest (pause noticeably longer than the
  colorizer's 5s where the resting title must stay readable — Object/BG),
  remount via `key` change. Extract the timeout cycle from
  `ColorizerHeadline` into a tiny shared hook so all five reuse it.
- `prefers-reduced-motion: reduce`: no animation, static final state
  (existing colorizer pattern).
- Resting state of every title is the full, readable headline; animation is a
  transient performance on top.
- Copy unchanged (titles are hardcoded English in all locales today;
  localized routes reuse the same workspaces), so no i18n regression.

## Files touched

- `styles/ai-studio-upload.css` — shared headline keyframes/classes + reduced-motion rules.
- `components/ai/PhotoColorizerWorkspace.tsx` — keep `ColorizerHeadline`, switch to shared cycle hook.
- `components/ai/FaceEnhancerWorkspace.tsx` — new `FaceHeadline` (blur→focus), replaces inline muted/`.pxup-focus` spans' static treatment.
- `components/ai/ObjectRemoverWorkspace.tsx` — new `ObjectHeadline` (erase sweep) for "Object gone. / Photo intact."
- `components/views/UpscalerView.tsx` — new `UpscaleHeadline` (snap into place).
- `components/BGRemoveWorkspace.tsx` — new `BackgroundHeadline` (checker dissolve).

## Phases

1. Extract shared cycle hook + CSS vars; colorizer behavior identical.
2. Face Enhancer + Upscaler (transform/filter only, lowest risk).
3. Object Remover + BG Remover (erase stagger, `background-clip: text` checker).
4. Verify: reduced-motion static state for all five; mobile legibility;
   localized routes; `tsc --noEmit` clean in touched files; existing node
   tests still pass.

## Risks

- `background-clip: text` checker must stay legible at 56px on mobile and on
  the dark canvas — tune checker contrast, fall back to faint solid if ugly.
- Blur filter on 96px text is GPU-heavy per cycle — keep blur durations
  short and word-scoped (Face), letters only blur briefly (Object/Upscaler).
- Infinite replay must pause long enough that titles read as titles, not
  flicker — this mirrors the colorizer precedent users already accept.
