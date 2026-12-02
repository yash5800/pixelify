# AI Studio Parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the three AI Studio tools to Hugging Face hosted models, show real download progress on the processing canvas, award points on success, make cache clearing effective, and update the docs.

**Architecture:** The existing `workers/aiTool.worker.ts` already fetches a model URL and streams it into the `onnx-models` Cache API with progress events. This plan only changes the model registry, the workspace UI around those events, the reward taxonomy, and the service-worker/cache cleanup. No new inference path is introduced.

**Tech Stack:** Next.js 14, React 18, TypeScript, ONNX Runtime Web, Cache API, service worker, Supabase Postgres RPC, JSON locales.

**Spec:** `docs/plans/2026-12-02-ai-studio-parity-design.md`

## Global Constraints

- Only these model URLs, with `resolve/main` (never `blob/main`):
  - `https://huggingface.co/Joker5800/pixelify/resolve/main/Eren.onnx`
  - `https://huggingface.co/Joker5800/pixelify/resolve/main/Visage.onnx`
  - `https://huggingface.co/Joker5800/pixelify/resolve/main/Mjolnir.onnx`
  - `https://huggingface.co/Joker5800/pixelify/resolve/main/face_detection.onnx`
- Remove `NEXT_PUBLIC_AI_MODEL_BASE_URL`, `AI_MODEL_BASE_URL`, and `NEXT_PUBLIC_AI_MODEL_URLS` from the AI Studio path. Upscaler/BG/Diablo fallbacks are out of scope.
- Keep `public/models/studioludens/chopper/`.
- One point per successful run, with a fresh `crypto.randomUUID()` operation ID.
- New reward actions: `object_removal`, `face_enhancement`, `photo_colorization`.
- Every new `leaderboardActivity` key must exist in all nine locale files: `en`, `hi`, `fr`, `zh`, `ru`, `es`, `pt`, `ja`, `ko`.
- There is no test runner in this repo, and `npm run lint` is not configured (it prompts for setup and exits 1). Task verification uses static Node assertions, `npx tsc --noEmit`, `npm run build`, and the final manual checklist. Do not add an ESLint config as part of this work.
- Do not commit. The working tree contains pre-existing staged and unstaged user changes; leave them alone.
- Keep the existing visual system and `AiGenerationOverlay`; do not add a new overlay component.

## Review Focus

- Clearing models while a tool page is open must delete the weights, must not be undone by the service worker, and the next run must redownload them.
- A Hugging Face redirect under COEP must still deliver the model; verify in a real browser, not just with curl.
- Face Enhancer downloads two models; the overlay must show meaningful progress and processing must not deadlock waiting for either one.
- Reward writes must be idempotent and rate-limited; the new SQL migration must be applied before new actions can score.
- Object Remover must stay usable (mask painting) while its 101 MB model downloads in the background; the overlay starts only when a run begins.

---

### Task 1: Hugging Face-only model registry

**Files:**
- Modify: `lib/aiTools.ts:1-48`
- Delete: `public/models/Eren.onnx`
- Delete: `public/models/Visage.onnx`
- Delete: `public/models/Mjolnir.onnx`
- Delete: `public/models/face_detection.onnx`

**Interfaces:**
- Consumes: `AiModelConfig` and `AiModelKey` from `lib/onnx/types.ts`.
- Produces: `AI_MODELS[key].url` is an absolute HF `resolve/main` URL for all four keys. `AI_MODELS[key].sizeBytes` is unchanged.

- [ ] **Step 1: Write the failing static check**

Run:
```bash
node -e "const s=require('fs').readFileSync('lib/aiTools.ts','utf8'); const urls=['Eren.onnx','Visage.onnx','Mjolnir.onnx','face_detection.onnx']; const ok=urls.every(f=>s.includes('https://huggingface.co/Joker5800/pixelify/resolve/main/'+f)) && !s.includes('NEXT_PUBLIC_AI_MODEL') && !s.includes('/models/'); process.exit(ok?0:1)"
```
Expected: exit 1 (the registry still uses env/local paths).

- [ ] **Step 2: Replace the URL resolution in `lib/aiTools.ts`**

Replace lines 3-25 (the comment block, `RAW_MODEL_BASE_URL`, `MODEL_BASE_URL`, and `resolveModelUrl`) with a fixed base:

```ts
/**
 * Hugging Face ONNX model registry.
 *
 * All four weights are fetched from the same public repository and streamed
 * into the browser's `onnx-models` Cache API by `workers/aiTool.worker.ts`.
 */
const MODEL_BASE_URL =
  'https://huggingface.co/Joker5800/pixelify/resolve/main/';
```

In the `model()` factory, set `url: `${MODEL_BASE_URL}${file}`` and delete the `resolveModelUrl` call. Keep every other field in `AI_MODELS` and `AI_TOOLS` unchanged.

- [ ] **Step 3: Delete the local ONNX files and their index entries**

Run:
```bash
git rm public/models/Eren.onnx public/models/Visage.onnx public/models/Mjolnir.onnx public/models/face_detection.onnx
```
Expected: four deletions staged. `public/models/studioludens/chopper/` remains.

- [ ] **Step 4: Run the static check and type check**

Run:
```bash
node -e "const s=require('fs').readFileSync('lib/aiTools.ts','utf8'); const urls=['Eren.onnx','Visage.onnx','Mjolnir.onnx','face_detection.onnx']; const ok=urls.every(f=>s.includes('https://huggingface.co/Joker5800/pixelify/resolve/main/'+f)) && !s.includes('NEXT_PUBLIC_AI_MODEL') && !s.includes('/models/'); process.exit(ok?0:1)"
npx tsc --noEmit
```
Expected: both exit 0.

---

### Task 2: Effective cache clearing

**Files:**
- Modify: `public/sw.js:1-51`
- Modify: `utils/modelCache.ts:1-38`

**Interfaces:**
- Consumes: cache names used by `utils/modelCache.ts` and `workers/aiTool.worker.ts` (`onnx-models`, `litert-upscaler-models-v2`, `litert-upscaler-models`, `transformers-cache`, `ort-runtime-v1`, `ort-runtime`).
- Produces: `clearDownloadedModelCaches()` still returns `Promise<void>` and still broadcasts `{ type: 'cleared' }`.

- [ ] **Step 1: Write the failing static check**

Run:
```bash
node -e "const s=require('fs').readFileSync('public/sw.js','utf8'); const ok=s.includes('isModelRequest') && s.includes('MODEL_CACHE') && s.includes('huggingface'); process.exit(ok?0:1)"
```
Expected: exit 1 (the service worker has no model bypass or preservation logic).

- [ ] **Step 2: Update `public/sw.js`**

Add near `CACHE_NAME`:

```js
const MODEL_CACHE_PATTERN = /model|onnx|litert|transformer|runtime/i;
const MODEL_URL_PATTERN = /\.(onnx|tflite)(?:$|\?)/i;

function isModelRequest(url) {
  return (
    MODEL_URL_PATTERN.test(url.pathname) ||
    url.hostname === 'huggingface.co' ||
    url.hostname.endsWith('.huggingface.co') ||
    url.hostname === 'hf.co' ||
    url.hostname.endsWith('.hf.co')
  );
}
```

In the `activate` handler, skip deletion when `key === CACHE_NAME` **or** `MODEL_CACHE_PATTERN.test(key)`. In the `fetch` handler, immediately after `const url = new URL(request.url);` and the HTTP GET guard, add:

```js
  // Model weights are cached by the workers in their own Cache API stores.
  if (isModelRequest(url)) return;
```

- [ ] **Step 3: Update `utils/modelCache.ts`**

Add a helper above `clearDownloadedModelCaches`:

```ts
const APP_CACHE_NAME = 'pixelify-cache-v2';
const MODEL_REQUEST_PATTERN = /\.(onnx|tflite)(?:$|\?)/i;

function isModelRequestUrl(url: URL): boolean {
  return (
    MODEL_REQUEST_PATTERN.test(url.pathname) ||
    url.hostname === 'huggingface.co' ||
    url.hostname.endsWith('.huggingface.co') ||
    url.hostname === 'hf.co' ||
    url.hostname.endsWith('.hf.co')
  );
}
```

Inside `clearDownloadedModelCaches`, after deleting the model cache names and before the broadcast, purge legacy model responses from the app shell cache:

```ts
  const appCache = await caches.open(APP_CACHE_NAME).catch(() => null);
  if (appCache) {
    const requests = await appCache.keys();
    await Promise.all(
      requests
        .filter((request) => isModelRequestUrl(new URL(request.url)))
        .map((request) => appCache.delete(request).catch(() => false))
    );
  }
```

Do not delete the whole app cache and do not delete non-model `/models/` assets (Chopper configs).

- [ ] **Step 4: Run the static check and type check**

Run:
```bash
node -e "const s=require('fs').readFileSync('public/sw.js','utf8'); const ok=s.includes('isModelRequest') && s.includes('MODEL_CACHE') && s.includes('huggingface'); process.exit(ok?0:1)"
node -e "const s=require('fs').readFileSync('utils/modelCache.ts','utf8'); const ok=s.includes('APP_CACHE_NAME') && s.includes('isModelRequestUrl') && s.includes('huggingface'); process.exit(ok?0:1)"
npx tsc --noEmit
```
Expected: all exit 0.

---

### Task 3: Reward taxonomy and SQL migration

**Files:**
- Modify: `lib/visitor.ts:6-57`
- Modify: `app/api/rewards/route.ts:7`
- Modify: `app/api/activity/route.ts:11`
- Create: `supabase/migrations/202612020000_ai_studio_rewards.sql`

**Interfaces:**
- Consumes: `awardPoint(action, operationId)` from `lib/visitor.ts`.
- Produces: `RewardAction` accepts `object_removal`, `face_enhancement`, `photo_colorization`; the rewards and activity APIs accept the same three values; the database accepts them and filters activity by direct action match.

- [ ] **Step 1: Write the failing static check**

Run:
```bash
node -e "const files=['lib/visitor.ts','app/api/rewards/route.ts','app/api/activity/route.ts']; const actions=['object_removal','face_enhancement','photo_colorization']; const ok=files.every(f=>{const s=require('fs').readFileSync(f,'utf8'); return actions.every(a=>s.includes(a));}); process.exit(ok?0:1)"
```
Expected: exit 1.

- [ ] **Step 2: Extend `lib/visitor.ts`**

Change the action union to:

```ts
type RewardAction =
  | 'background_removal'
  | 'upscale'
  | 'object_removal'
  | 'face_enhancement'
  | 'photo_colorization';
```

Replace the two-string check in `readPendingRewards` with a set lookup so an invalid stored action is dropped:

```ts
const REWARD_ACTIONS = new Set<RewardAction>([
  'background_removal',
  'upscale',
  'object_removal',
  'face_enhancement',
  'photo_colorization',
]);
```

and use `REWARD_ACTIONS.has(item.action as RewardAction)`.

- [ ] **Step 3: Extend both API allowlists**

In `app/api/rewards/route.ts`:

```ts
const ACTIONS = new Set([
  'background_removal',
  'upscale',
  'object_removal',
  'face_enhancement',
  'photo_colorization',
]);
```

In `app/api/activity/route.ts`, add the three values to the existing `['all', ...]` array. Leave the summary type unchanged.

- [ ] **Step 4: Create `supabase/migrations/202612020000_ai_studio_rewards.sql`**

The migration must:

1. Drop the existing action check constraint by discovering any check constraint on `public.score_transactions` whose definition mentions `action`, then add the replacement:

```sql
do $$
declare constraint_name text;
begin
  select conname into constraint_name
  from pg_constraint
  where conrelid = 'public.score_transactions'::regclass
    and contype = 'c'
    and pg_get_constraintdef(oid) ilike '%action%';

  if constraint_name is not null then
    execute format(
      'alter table public.score_transactions drop constraint %I',
      constraint_name
    );
  end if;
end $$;

alter table public.score_transactions
  add constraint score_transactions_action_check
  check (action in (
    'background_removal',
    'upscale',
    'object_removal',
    'face_enhancement',
    'photo_colorization'
  ));
```

2. `create or replace function public.award_operation_point(...)` with the same body as `202611100000_leaderboard_init.sql`, but validate against all five actions.

3. `create or replace function public.get_activity_data(...)` with the same body, replacing the two-action filter with:

```sql
and (p_type = 'all' or a.action = p_type)
```

Keep the existing `summary` fields (`points`, `total`, `backgrounds`, `upscales`) unchanged. Keep the existing revoke/grant statements out of this migration; `create or replace` preserves the baseline grants.

- [ ] **Step 5: Run the static check and type check**

Run:
```bash
node -e "const files=['lib/visitor.ts','app/api/rewards/route.ts','app/api/activity/route.ts','supabase/migrations/202612020000_ai_studio_rewards.sql']; const actions=['object_removal','face_enhancement','photo_colorization']; const ok=files.every(f=>{const s=require('fs').readFileSync(f,'utf8'); return actions.every(a=>s.includes(a));}); process.exit(ok?0:1)"
npx tsc --noEmit
```
Expected: both exit 0.

- [ ] **Step 6: Record the operational step**

Do not run the migration against production from this session. Note in the final report that `npm run migrations` (or the Supabase SQL editor) must apply the new file before the new actions can score.

---

### Task 4: Object Remover parity

**Files:**
- Modify: `components/ai/ObjectRemoverWorkspace.tsx:20-45`, `:182-189`, `:618-633`, `:737-742`, `:807-816`

**Interfaces:**
- Consumes: `useAiTool(meta.model)` exposing `state`, `prewarm`, `run`; `awardPoint` from `lib/visitor`.
- Produces: mount-time prewarm; overlay title/percent driven by `state` while the model loads; one `object_removal` point per successful run.

- [ ] **Step 1: Write the failing static check**

Run:
```bash
node -e "const s=require('fs').readFileSync('components/ai/ObjectRemoverWorkspace.tsx','utf8'); const ok=s.includes('useEffect(() => { prewarm();') && s.includes('state.progress') && s.includes(\"awardPoint('object_removal'\") && s.includes('crypto.randomUUID()'); process.exit(ok?0:1)"
```
Expected: exit 1.

- [ ] **Step 2: Prewarm on mount**

Replace the `hasJobs` effect with:

```ts
  useEffect(() => {
    prewarm();
  }, [prewarm]);
```

Delete the now-unused `hasJobs` variable if it has no other use.

- [ ] **Step 3: Drive the overlay from real model state**

Replace the `modelDownloading`/`overlayProgress`/`overlayTitle` block with logic equivalent to:

```ts
  const modelPhase = state.phase;
  const modelLoading =
    processing &&
    (modelPhase === 'downloading' ||
      modelPhase === 'preparing' ||
      modelPhase === 'detecting');
  const modelDownloading = processing && modelPhase === 'downloading';
  const overlayProgress = modelLoading ? state.progress : activeJob.progress;
  const overlayTitle = modelDownloading
    ? 'Downloading Eren Model'
    : modelPhase === 'preparing' && processing
      ? 'Preparing Eren Model'
      : activeJob.progressText || 'Removing object';
```

Keep `active={processing}` on `AiGenerationOverlay`.

- [ ] **Step 4: Award the point**

Add `import { awardPoint } from '@/lib/visitor';`. In the success branch, immediately after the completed `updateJob(...)` call, add:

```ts
        void awardPoint('object_removal', window.crypto.randomUUID());
```

- [ ] **Step 5: Run the static check and type check**

Run:
```bash
node -e "const s=require('fs').readFileSync('components/ai/ObjectRemoverWorkspace.tsx','utf8'); const ok=s.includes('useEffect(() => { prewarm();') && s.includes('state.progress') && s.includes(\"awardPoint('object_removal'\") && s.includes('crypto.randomUUID()'); process.exit(ok?0:1)"
npx tsc --noEmit
```
Expected: both exit 0.

---

### Task 5: Face Enhancer parity

**Files:**
- Modify: `components/ai/FaceEnhancerWorkspace.tsx:22-46`, `:123-142`, `:476-525`, `:635-644`, `:737-746`

**Interfaces:**
- Consumes: two `useAiTool` instances (`faceEnhancer`, `detector`), each with `state`/`prewarm`; `awardPoint`.
- Produces: both models prewarm on mount; the overlay shows whichever model is downloading/preparing with real progress; one `face_enhancement` point per successful run.

- [ ] **Step 1: Write the failing static check**

Run:
```bash
node -e "const s=require('fs').readFileSync('components/ai/FaceEnhancerWorkspace.tsx','utf8'); const ok=s.includes('faceEnhancer.prewarm();') && s.includes('detector.prewarm();') && s.includes('faceEnhancer.state.progress') && s.includes(\"awardPoint('face_enhancement'\") && s.includes('crypto.randomUUID()'); process.exit(ok?0:1)"
```
Expected: exit 1.

- [ ] **Step 2: Prewarm both models on mount**

Replace the detector-only effect and the `hasJobs` effect with one mount effect:

```ts
  useEffect(() => {
    detector.prewarm();
    faceEnhancer.prewarm();
  }, [detector.prewarm, faceEnhancer.prewarm]);
```

Delete the `hasJobs` variable if unused.

- [ ] **Step 3: Drive the overlay from the active model**

Replace the `overlayDownload`/`overlayProgress`/`overlayTitle` block with logic equivalent to:

```ts
  const downloadingModel =
    faceEnhancer.state.phase === 'downloading'
      ? { label: 'Visage Model', progress: faceEnhancer.state.progress }
      : detector.state.phase === 'downloading'
        ? { label: 'Face detection', progress: detector.state.progress }
        : null;
  const preparingModel =
    faceEnhancer.state.phase === 'preparing'
      ? { label: 'Visage Model', progress: faceEnhancer.state.progress }
      : detector.state.phase === 'preparing'
        ? { label: 'Face detection', progress: detector.state.progress }
        : null;
  const modelLoading = processing && Boolean(downloadingModel || preparingModel);
  const overlayProgress = modelLoading
    ? (downloadingModel ?? preparingModel)!.progress
    : activeJob.progress;
  const overlayTitle = downloadingModel
    ? `Downloading ${downloadingModel.label}`
    : preparingModel
      ? `Preparing ${preparingModel.label}`
      : activeJob.progressText || 'Restoring faces';
```

Keep `active={processing}` on `AiGenerationOverlay`. Prefer Visage over the detector when both are busy because it is the long download.

- [ ] **Step 4: Award the point**

Add `import { awardPoint } from '@/lib/visitor';`. In the success branch, immediately after the completed `updateJob(...)` call, add:

```ts
        void awardPoint('face_enhancement', window.crypto.randomUUID());
```

- [ ] **Step 5: Run the static check and type check**

Run:
```bash
node -e "const s=require('fs').readFileSync('components/ai/FaceEnhancerWorkspace.tsx','utf8'); const ok=s.includes('faceEnhancer.prewarm();') && s.includes('detector.prewarm();') && s.includes('faceEnhancer.state.progress') && s.includes(\"awardPoint('face_enhancement'\") && s.includes('crypto.randomUUID()'); process.exit(ok?0:1)"
npx tsc --noEmit
```
Expected: both exit 0.

---

### Task 6: Photo Colorizer parity

**Files:**
- Modify: `components/ai/PhotoColorizerWorkspace.tsx:6-12`, `:115-120`, `:303-319`, `:446-450`, `:485-494`

**Interfaces:**
- Consumes: `useAiTool(meta.model)` with `state`/`prewarm`; `awardPoint`.
- Produces: mount-time prewarm; overlay driven by real download progress; one `photo_colorization` point per successful model run (adjustment-only updates do not award).

- [ ] **Step 1: Write the failing static check**

Run:
```bash
node -e "const s=require('fs').readFileSync('components/ai/PhotoColorizerWorkspace.tsx','utf8'); const ok=s.includes('useEffect(() => { prewarm();') && s.includes('state.progress') && s.includes(\"awardPoint('photo_colorization'\") && s.includes('crypto.randomUUID()'); process.exit(ok?0:1)"
```
Expected: exit 1.

- [ ] **Step 2: Prewarm on mount**

Replace the `hasJobs` effect with:

```ts
  useEffect(() => {
    prewarm();
  }, [prewarm]);
```

Delete the unused `hasJobs` variable.

- [ ] **Step 3: Drive the overlay from real model state**

Replace the `modelDownloading`/`overlayProgress`/`overlayTitle` block with logic equivalent to Task 4, using:

```ts
  const modelLoading =
    processing &&
    (state.phase === 'downloading' ||
      state.phase === 'preparing' ||
      state.phase === 'detecting');
  const overlayProgress = modelLoading ? state.progress : activeJob.progress;
  const overlayTitle =
    state.phase === 'downloading' && processing
      ? 'Downloading Mjolnir Model'
      : state.phase === 'preparing' && processing
        ? 'Preparing Mjolnir Model'
        : activeJob.progressText || 'Colorizing photo';
```

Keep `active={processing}` on `AiGenerationOverlay`.

- [ ] **Step 4: Award the point**

Add `import { awardPoint } from '@/lib/visitor';`. In the success branch, immediately after the completed `updateJob(...)` call, add:

```ts
        void awardPoint('photo_colorization', window.crypto.randomUUID());
```

The adjustment debounce path (`applyAdjustmentsToJob`) and `handleReset` must not call `awardPoint`.

- [ ] **Step 5: Run the static check and type check**

Run:
```bash
node -e "const s=require('fs').readFileSync('components/ai/PhotoColorizerWorkspace.tsx','utf8'); const ok=s.includes('useEffect(() => { prewarm();') && s.includes('state.progress') && s.includes(\"awardPoint('photo_colorization'\") && s.includes('crypto.randomUUID()'); process.exit(ok?0:1)"
npx tsc --noEmit
```
Expected: both exit 0.

---

### Task 7: Activity history UI and locales

**Files:**
- Modify: `app/leaderboard/activity/page.tsx:7-15`, `:43-47`, `:128-131`
- Modify: `locales/en.json:1232-1254`
- Modify: `locales/hi.json:1232-1254`
- Modify: `locales/fr.json:1232-1254`
- Modify: `locales/zh.json:1232-1254`
- Modify: `locales/ru.json:1232-1254`
- Modify: `locales/es.json:1232-1254`
- Modify: `locales/pt.json:1232-1254`
- Modify: `locales/ja.json:1232-1254`
- Modify: `locales/ko.json:1232-1254`

**Interfaces:**
- Consumes: the API now returns `action` values `object_removal`, `face_enhancement`, `photo_colorization`.
- Produces: filter options, icons, titles, and descriptions for all five actions in every locale.

- [ ] **Step 1: Write the failing static check**

Run:
```bash
node -e "const fs=require('fs'); const files=['en','hi','fr','zh','ru','es','pt','ja','ko'].map(l=>'locales/'+l+'.json'); const keys=['objectRemoval','faceEnhancement','photoColorization','itemObjectTitle','itemObjectText','itemFaceTitle','itemFaceText','itemColorTitle','itemColorText']; const ok=files.every(f=>{const j=JSON.parse(fs.readFileSync(f,'utf8')); const a=j.leaderboardActivity; return keys.every(k=>a.types?.[k]!==undefined||a[k]!==undefined);}); process.exit(ok?0:1)"
```
Expected: exit 1.

- [ ] **Step 2: Extend the activity page type and labels**

Add the three actions to `ActivityType`. Add to `typeLabels`:

```ts
    object_removal: act?.types?.objectRemoval || 'Object removal',
    face_enhancement: act?.types?.faceEnhancement || 'Face enhancement',
    photo_colorization: act?.types?.photoColorization || 'Photo colorization',
```

- [ ] **Step 3: Replace the binary item rendering with an action map**

Import `Eraser`, `ScanFace`, and `Palette` from `lucide-react`. Replace `const isBg = ...` and the single item expression with a local map keyed by action:

| Action | Icon | Tone | Title key | Text key |
| --- | --- | --- | --- | --- |
| `background_removal` | `ImageMinus` | `bg` | `itemBgTitle` | `itemBgText` |
| `upscale` | `ArrowUpRight` | `up` | `itemUpTitle` | `itemUpText` |
| `object_removal` | `Eraser` | `bg` | `itemObjectTitle` | `itemObjectText` |
| `face_enhancement` | `ScanFace` | `up` | `itemFaceTitle` | `itemFaceText` |
| `photo_colorization` | `Palette` | `bg` | `itemColorTitle` | `itemColorText` |

Keep the existing markup, `motion.article`, status, and `+{item.points} PT` intact.

- [ ] **Step 4: Add locale keys**

In every locale file, add to `leaderboardActivity.types`:

```json
"objectRemoval": "...",
"faceEnhancement": "...",
"photoColorization": "..."
```

and after `itemUpText`:

```json
"itemObjectTitle": "...",
"itemObjectText": "...",
"itemFaceTitle": "...",
"itemFaceText": "...",
"itemColorTitle": "...",
"itemColorText": "..."
```

Use the English source strings from the spec for `en.json`:

- `Object removal`, `Face enhancement`, `Photo colorization`
- `Object removed`, `Successfully removed an object from the image.`
- `Face enhanced`, `Successfully restored detail and clarity to faces.`
- `Photo colorized`, `Successfully added natural color to the photo.`

Translate the same nine values for the other eight locales; keep the existing JSON structure and comma placement.

- [ ] **Step 5: Run the static check and type check**

Run:
```bash
node -e "const fs=require('fs'); const files=['en','hi','fr','zh','ru','es','pt','ja','ko'].map(l=>'locales/'+l+'.json'); const keys=['objectRemoval','faceEnhancement','photoColorization','itemObjectTitle','itemObjectText','itemFaceTitle','itemFaceText','itemColorTitle','itemColorText']; const ok=files.every(f=>{const j=JSON.parse(fs.readFileSync(f,'utf8')); const a=j.leaderboardActivity; return keys.every(k=>a.types?.[k]!==undefined||a[k]!==undefined);}); process.exit(ok?0:1)"
npx tsc --noEmit
```
Expected: both exit 0.

---

### Task 8: Documentation

**Files:**
- Modify: `README.md:39-57`, `:82-100`
- Rewrite: `public/models/README.md`
- Modify: `design.md` (model hosting and AI Studio sections)

**Interfaces:**
- Consumes: the final URLs and behavior from Tasks 1-7.
- Produces: docs with no local AI-model claims and no stale env vars.

- [ ] **Step 1: Write the failing documentation check**

Run:
```bash
node -e "const fs=require('fs'); const files=['README.md','public/models/README.md','design.md']; const bad=['NEXT_PUBLIC_AI_MODEL_BASE_URL','NEXT_PUBLIC_AI_MODEL_URLS']; const ok=files.every(f=>!bad.some(x=>fs.readFileSync(f,'utf8').includes(x))); process.exit(ok?0:1)"
```
Expected: exit 1 while `public/models/README.md` still documents the env vars.

- [ ] **Step 2: Update `README.md`**

- Change the `public/models/` tree comment to say it contains BG Remover assets only.
- Replace the Models table section with the AI Studio HF model table (tool, file, size, engine) plus the existing upscaler/BG rows.
- Replace the `/models/*` immutable claim with the HF hosting/caching explanation and the `onnx-models` cache name.
- Add the three reward actions to the relevant feature/points description if one exists.

- [ ] **Step 3: Rewrite `public/models/README.md`**

Keep the model input/output table and engine notes. Remove all local deployment paths, Git LFS, and release instructions. State that the four ONNX weights are fetched from `https://huggingface.co/Joker5800/pixelify/resolve/main/`, stored in `onnx-models`, and reused until the user clears downloaded models. State that the folder itself only holds `studioludens/chopper/` for BG Remover.

- [ ] **Step 4: Refresh the stale `design.md` sections**

Do not rewrite the whole historical document. Add or replace the model-hosting and AI Studio sections so they describe:
- the four HF `resolve/main` URLs;
- the `onnx-models` Cache API and real download progress;
- the three reward actions and the `score_transactions` action check;
- the service-worker rule that model requests bypass `pixelify-cache-v2`.

- [ ] **Step 5: Run the documentation check**

Run:
```bash
node -e "const fs=require('fs'); const files=['README.md','public/models/README.md','design.md']; const bad=['NEXT_PUBLIC_AI_MODEL_BASE_URL','NEXT_PUBLIC_AI_MODEL_URLS']; const ok=files.every(f=>!bad.some(x=>fs.readFileSync(f,'utf8').includes(x))); process.exit(ok?0:1)"
```
Expected: exit 0.

---

### Task 9: Final verification

**Files:**
- No source changes expected.

**Interfaces:**
- Consumes: all previous tasks.
- Produces: a verified build and a manual runtime checklist result.

- [ ] **Step 1: Run the full static gate**

Run:
```bash
npx tsc --noEmit
npm run build
git diff --check
```
Expected: all exit 0. Report any pre-existing warnings separately from new failures. Do not run `npm run lint`; it is unconfigured in this repo.

- [ ] **Step 2: Confirm the model registry and files**

Run:
```bash
node -e "const s=require('fs').readFileSync('lib/aiTools.ts','utf8'); const urls=['Eren.onnx','Visage.onnx','Mjolnir.onnx','face_detection.onnx']; if(!urls.every(f=>s.includes('https://huggingface.co/Joker5800/pixelify/resolve/main/'+f))) process.exit(1)"
test ! -e public/models/Eren.onnx && test ! -e public/models/Visage.onnx && test ! -e public/models/Mjolnir.onnx && test ! -e public/models/face_detection.onnx
test -d public/models/studioludens/chopper
```
Expected: exit 0.

- [ ] **Step 3: Confirm the locale structure**

Run:
```bash
node -e "const fs=require('fs'); const files=['en','hi','fr','zh','ru','es','pt','ja','ko'].map(l=>'locales/'+l+'.json'); const keys=['objectRemoval','faceEnhancement','photoColorization','itemObjectTitle','itemObjectText','itemFaceTitle','itemFaceText','itemColorTitle','itemColorText']; const ok=files.every(f=>{const j=JSON.parse(fs.readFileSync(f,'utf8')); const a=j.leaderboardActivity; return keys.every(k=>a.types?.[k]!==undefined||a[k]!==undefined);}); process.exit(ok?0:1)"
```
Expected: exit 0.

- [ ] **Step 4: Manual runtime checklist (browser + Supabase)**

1. Apply `supabase/migrations/202612020000_ai_studio_rewards.sql`.
2. Clear downloaded models from the app.
3. Open `/object-remover/`, `/face-enhancer/`, `/photo-colorizer/` with DevTools → Application → Cache Storage.
4. Confirm each page starts downloading on mount and the overlay shows real percentages once a run starts; confirm the model lands in `onnx-models`.
5. Upload/run each tool; confirm the result renders and exactly one point is awarded.
6. Open `/leaderboard/activity/`; confirm the new action appears with the right icon/copy and the filter works.
7. Reload and confirm the cached model is reused without a network download.
8. Clear models again; confirm `onnx-models` is gone, legacy HF entries are gone from `pixelify-cache-v2`, and the app shell still loads offline.
9. Confirm Object Remover mask painting remains usable during the background download.

- [ ] **Step 5: Report**

Report:
- files changed;
- the four model URLs;
- the three reward actions and the required migration;
- build/lint results;
- any runtime checklist items that could not be performed locally.
