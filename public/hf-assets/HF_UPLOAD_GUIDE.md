# Hugging Face Upload Structure — `Pixelify/assets`

Keep your existing folders untouched:
- `illustrations/` *(already uploaded)*
- `pixabots-pack/` *(already uploaded)*

Upload these **5 new folders** directly into the root of [huggingface.co/datasets/Pixelify/assets](https://huggingface.co/datasets/Pixelify/assets):

| Local Staging Folder | Upload As (HF Dataset Path) | License | Files | Size | Where It Appears in Pixelify |
|---|---|---|---:|---:|---|
| `Real_Assests/3dicons.co/models/` | `3dicons/models/` | CC0-1.0 | 211 FBX | 497.5 MB | **Graphics → 3D Icons** *(real-time 360° interactive 3D rotation!)* |
| `Real_Assests/3dicons.co/` | `3dicons/` | CC0-1.0 | 2,040 PNG | 5.2 GB | **Photos → 3D Renders** & fast gallery thumbnails (`color/front/` & `color/dynamic/` required for previews) |
| `Real_Assests/kitbitz.art/` | `kitbitz/` | CC0-1.0 | 4,045 (2,002 SVG + 2,043 PNG) | 407 MB | **Graphics → Kitbitz**, **Photos → Kitbitz PNGs**, **Stickers → Kitbitz** |
| `Real_Assests/fluentui-emoji/` | `fluentui-emoji/` | MIT *(keep `LICENSE`!)* | 11,030 (3,145 3D PNG + 7,885 SVG) | 279 MB | **Stickers → Fluent Emojis** |
| `Real_Assests/free-gophers-pack/` | `free-gophers-pack/` | CC0-1.0 | 306 (153 SVG + 153 PNG) | 131 MB | **Graphics → Illustrations → Gophers**, **Photos → Gophers PNGs**, **Stickers → Gophers** |
| `Real_Assests/open-doodles/` | `open-doodles/` | CC0-1.0 / MIT | 33 SVG | 1.2 MB | **Graphics → Illustrations → Open Doodles** |

## Upload Commands (`huggingface_hub` CLI)

```bash
# Install once if needed
pip install -U "huggingface_hub[cli]"
hf auth login

# Upload each folder to its exact path in Pixelify/assets (does NOT touch illustrations/ or pixabots-pack/)
hf upload Pixelify/assets Real_Assests/3dicons.co 3dicons --repo-type dataset
hf upload Pixelify/assets Real_Assests/kitbitz.art kitbitz --repo-type dataset
hf upload Pixelify/assets Real_Assests/fluentui-emoji fluentui-emoji --repo-type dataset
hf upload Pixelify/assets Real_Assests/free-gophers-pack free-gophers-pack --repo-type dataset
hf upload Pixelify/assets Real_Assests/open-doodles open-doodles --repo-type dataset
```

Once uploaded, you can safely delete the 5 temporary folders inside `Real_Assests/`.
