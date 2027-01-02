# Model Assets

## Local fallback assets

- `Vitality.tflite` is the same-origin LiteRT upscaler fallback.
- `studioludens/chopper/config.json`
- `studioludens/chopper/preprocessor_config.json`

The ONNX upscaler weights (Chameleon, Chameleon Ultra, Samo Neo, Alpha-Emina,
Sylvie Modern) are not stored in this folder. They are fetched from
`https://huggingface.co/Joker5800/pixelify/resolve/main/`, cached in the
`litert-upscaler-models-v2` Cache API bucket, and can be overridden per model
via env URLs in `lib/constants.ts`.

---

# AI Studio ONNX Tools

Object Remover, Face Enhancer and Photo Colorizer load four ONNX models through
`workers/aiTool.worker.ts`. Every weight is fetched from the public Hugging Face
repository:

`https://huggingface.co/Joker5800/pixelify/resolve/main/`

The worker streams each file into the Cache API store `onnx-models` and reports
real download progress to the processing canvas. Later visits reuse the cached
weights until the user clears downloaded models from the app. No image or tensor
ever leaves the browser.

## Model files

| File | Tool | Size | Input | Output | Engine |
| --- | --- | ---: | --- | --- | --- |
| `Eren.onnx` | Object Remover | 106,291,403 B (101 MB) | `image` RGB `[1,3,512,512]` 0–1, `mask` `[1,1,512,512]` 0/1 | `output` RGB `[1,3,512,512]` 0–255 | WebGPU → WASM |
| `Visage.onnx` | Face Enhancer | 170,305,678 B (162 MB) | `input` RGB `[1,3,512,512]` −1–1 | `output` RGB `[1,3,512,512]` −1–1 | WebGPU → WASM |
| `Mjolnir.onnx` | Photo Colorizer | 115,401,645 B (110 MB) | `image` RGB `[1,3,256,256]` 0–1 | `output` raw ab `[1,2,256,256]` | WebGPU → WASM |
| `face_detection.onnx` | Face Enhancer | 232,589 B (228 KB) | `input` BGR `[1,3,640,640]` 0–255 | 12 cls/obj/bbox/kps tensors | WASM |

All three image tools are WebGPU-first. The worker probes `navigator.gpu`,
creates the session on WebGPU, and transparently rebuilds it on CPU (WASM) if
adapter detection, session initialization, or the first inference fails. The
active engine is reported to the UI, so a fallback is visible rather than
silent. Eren can still end up on WASM in practice: its FFC graph contains
hundreds of `Einsum`/`Cos`/`Sin`/`Range` nodes that WebGPU cannot place, which
fails session creation and triggers the normal CPU fallback. The face detector
stays on WASM because it is tiny and runs once per Face Enhancer run.

The models are fp16-weight exports (`w16` / `fp16w`). Inputs and outputs remain
float32; ONNX Runtime handles the weight casting. They are deliberately not
quantized yet — validate quality on real images before replacing them.

Upstream projects to check for current weights and licence terms:

- Eren (LaMa) — `advimman/lama` (Apache-2.0)
- Visage (GFPGAN) — `TencentARC/GFPGAN` (Apache-2.0)
- Mjolnir (DDColor) — `piddnad/DDColor` (Apache-2.0)
- Face detection (YuNet) — `opencv/opencv_zoo` face detection (MIT)

## Caching and cache clearing

- Weights are stored in the `onnx-models` Cache API store after the first
  successful download.
- The service worker lets model requests reach the network directly instead of
  caching them in `pixelify-cache-v2`.
- Clearing downloaded models deletes `onnx-models` (plus the other model
  caches), purges legacy Hugging Face/ONNX entries from `pixelify-cache-v2`,
  and leaves unrelated app-shell entries intact. The next run downloads the
  weights again and shows real progress.

## Cross-origin isolation

`vercel.json` sends COOP `same-origin` and COEP `credentialless` for
`/object-remover`, `/face-enhancer`, `/photo-colorizer` (and the existing `/upscaler` and
`/bg_remove` routes). Each tool tries WebGPU first whether or not the page is
cross-origin isolated. When the page is cross-origin isolated, the CPU fallback
enables up to four WASM threads; otherwise it uses `numThreads = 1`. WebGPU
does not require isolation. If you serve the tools from another host, replicate
those headers there or CPU inference will stay single-threaded.

## Runtime limits

- Source images are downscaled to 3072 px (Object Remover, Face Enhancer) or 2560 px
  (Photo Colorizer) on the long edge before inference.
- Eren runs one adaptive 512×512 crop around the painted mask, with context
  padding, then composites only the feathered mask region.
- Visage full-image mode caps the working long edge at 1536 px and restores at
  most 3×3 tiles.
- The face detector runs at a fixed 640×640 letterbox and is used only for
  auto-aligned face restoration in Face Enhancer.
