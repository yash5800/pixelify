# AI Studio parity with Upscaler / BG Remover

Date: 2026-12-02
Status: approved

## Goal

Bring Object Remover, Face Enhancer, and Photo Colorizer to parity with the
Upscaler and BG Remover:

- Hugging Face hosted models only, fetched through the existing `onnx-models`
  Cache API store.
- A real model-download overlay on the processing canvas, driven by actual
  download progress.
- Reward points after every successful result.
- Cache clearing that actually removes the weights.
- Documentation that matches the shipped architecture.

## Non-goals

- Upscaler and BG Remover model hosting/fallback changes.
- Diablo edge-matting changes.
- A full rewrite of `design.md`.

## 1. Model registry

`lib/aiTools.ts` becomes a fixed Hugging Face registry. Remove
`NEXT_PUBLIC_AI_MODEL_BASE_URL`, `AI_MODEL_BASE_URL`,
`NEXT_PUBLIC_AI_MODEL_URLS`, and the `/models/` base entirely.

| Key | URL |
| --- | --- |
| `objectRemover` | `https://huggingface.co/Joker5800/pixelify/resolve/main/Eren.onnx` |
| `faceEnhancer` | `https://huggingface.co/Joker5800/pixelify/resolve/main/Visage.onnx` |
| `photoColorizer` | `https://huggingface.co/Joker5800/pixelify/resolve/main/Mjolnir.onnx` |
| `faceDetect` | `https://huggingface.co/Joker5800/pixelify/resolve/main/face_detection.onnx` |

Delete `public/models/Eren.onnx`, `Visage.onnx`, `Mjolnir.onnx`, and
`face_detection.onnx` (file + git index entry). Keep
`public/models/studioludens/chopper/`.

The worker already streams `fetch` responses into `onnx-models`, reports
`phase: 'downloading'`, `progress`, `loadedBytes`, and `totalBytes`. The size
constants in `workers/aiTool.worker.ts` already match the HF files.

## 2. Download and overlay behavior

Rule from the Upscaler: background prefetches must not block browsing.

- Each workspace calls `prewarm()` on mount so the heavy model starts
  downloading before an upload. Face Enhancer also keeps warming the detector
  on mount and warms Visage on mount instead of waiting for the first job.
- The canvas overlay is active while a run is in flight (`processing`) or the
  auto-run effect is about to start. It is not shown merely because a
  background download is happening.
- While the active model is downloading, the overlay shows the model's real
  `state.progress` and a `Downloading <model> model` label. When ready, it
  switches to the job pipeline progress.
- If an upload happens after a download started and the model is still
  downloading, the run waits on the same download and the overlay shows its
  remaining progress. No second fetch.
- Face Enhancer chooses the downloading model (detector or Visage) to drive the
  label and percentage; after both are ready it shows restoration progress.
- Object Remover still needs a mask, so the overlay begins when the user
  presses Run. Face Enhancer and Photo Colorizer auto-run on upload, so the
  overlay begins automatically.

## 3. Rewards and activity

New actions: `object_removal`, `face_enhancement`, `photo_colorization`.
One point per successful run, using `crypto.randomUUID()` for the operation
ID. The existing 60-per-hour server rate limit remains the cap.

Client:

- Extend `RewardAction` and the pending-reward validator in `lib/visitor.ts`.
- In each workspace's success branch, after the completed job is stored,
  `void awardPoint('<action>', crypto.randomUUID())`.

Server and data:

- Add the actions to the `app/api/rewards/route.ts` allowlist.
- Add the actions to the `app/api/activity/route.ts` filter allowlist.
- New migration `supabase/migrations/202612020000_ai_studio_rewards.sql`:
  - drop/recreate `score_transactions_action_check` with all five actions;
  - replace `award_operation_point` with the new action validation;
  - replace `get_activity_data` so `p_type` matches the action directly.
- Activity UI: extend `ActivityType`, `typeLabels`, and item icons/titles/copy
  for the three new actions. Existing summary fields and stat cards stay
  unchanged; new actions still count toward `points` and `total`.
- Add the new type labels and item copy to all nine locale JSON files under
  `leaderboardActivity`.
- The migration must be applied in Supabase before the new rewards work in
  production.

## 4. Cache clearing

`public/sw.js`:

- Do not intercept/cache `.onnx` requests or Hugging Face model hosts.
- On activate, preserve known model caches (`onnx-models`,
  `litert-upscaler-models*`, `transformers-cache`, `ort-runtime*`) instead of
  deleting every cache except `pixelify-cache-v2`.

`utils/modelCache.ts`:

- Keep deleting the model cache names.
- Also open `pixelify-cache-v2` and delete legacy entries whose URL is an
  `.onnx`/`.tflite` file or a Hugging Face host, leaving the offline shell
  intact.

The existing clear flow stays: `resetAiToolClients()` then
`clearDownloadedModelCaches()`. The next run re-downloads from HF into
`onnx-models`.

## 5. Documentation

- `README.md`: replace the stale `/models/*` and local-ONNX claims with the HF
  model table, the download/cache behavior, and the new reward actions.
- `public/models/README.md`: rewrite for HF hosting; the folder only holds BG
  Remover assets.
- `design.md`: refresh the model-hosting and AI Studio sections. Leave the
  rest of the historical document alone.

## 6. Verification

Automated:

- `npm run build`
- `npm run lint`

Runtime checklist:

1. Clear downloaded models.
2. Open each AI tool with DevTools offline storage open.
3. Confirm the overlay shows real download percentages while the model
   downloads, then processing progress.
4. Confirm the result renders and exactly one point is awarded.
5. Confirm the activity page shows the correct action, icon, and copy.
6. Reload and confirm the cached model is reused without a new download.
7. Re-run clear and confirm `onnx-models` and legacy HF entries are gone while
   the app shell still loads offline.

## Risks

- Hugging Face CORS/redirect behavior under COEP: the final CDN response sends
  `access-control-allow-origin: *`; verify in the deployed browser.
- Applying the new SQL migration is an operational step; without it the API
  rejects the new actions.
- Removing local files changes git state for staged additions; remove the
  index entries with the files.
