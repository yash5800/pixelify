# Pixelify Real Assets

An original, locally generated starter library for Pixelify. The directory
name preserves the requested spelling, `Real_Assests`.

## Library

| Folder | Contents | Count |
|---|---|---:|
| `Audio/Sound_Effects` | UI clicks, pops, chimes, whooshes, risers, impacts, sparkles, and drumrolls | 64 WAV files |
| `Audio/Music_Loops` | Bright, calm, playful, and focus beds | 32 WAV files |
| `Animations` | Ambient, celebration, loading, and emphasis motion graphics | 96 animated SVG files |
| `Graphic_Characters` | People, animals, fantasy characters, and robots | 96 SVG files |
| `Stickers` | Reactions, food and drink, nature, social, travel and camping, celebrations, learning, and labels | 192 SVG files |
| `Illustrations/Editorial_Scenes` | Distinct workplace, creator, study, sport, cooking, and outdoor scenes | 13 SVG files |
| `Graphics/Product_Cutouts` | Individually drawn product and device illustrations | 7 SVG files |
| `Graphics/Artistic_Marks` | Handprint, paint, watercolor, botanical, and gradient graphics | 8 SVG files |
| **Total** | | **508 assets** |

`asset-manifest.json` contains every asset's domain, category, file path, and
format. SVG assets are self-contained and scale cleanly. Audio files are
mono 22.05 kHz PCM WAV; music loops include BPM metadata in the manifest.

The `Illustrations` and `Graphics` additions are individually art-directed
compositions. They are intentionally separated from the original generated
starter pack; no earlier files were removed or replaced.
Open `Previews/curated-additions.jpg` to scan those additions as a contact
sheet before browsing the individual SVG files.

## Use

- Preview SVGs directly in a browser or import them into a vector-capable
  design tool.
- Use animated SVGs in browser surfaces that support SVG CSS animation.
  Reduced-motion preferences pause the motion.
- Use WAV files in a timeline, video editor, or browser audio preview.
- Use the files as local Pixelify source assets. The library does not fetch
  remote assets or include third-party media.

The art and audio were synthesized for this library from original vector
geometry and signal recipes. They are intentionally provided as source assets
so the team can recolor, resize, remix, and extend them. These are starter
assets, not a claim that Pixelify already has import, timeline, or audio-mixing
features for every format.

## Regenerate

From the repository root:

```bash
python3 scripts/generate_real_assets.py
```

Existing files are preserved by default. Pass `--force` only when you want to
replace them with the generated versions. The generator lives at
`scripts/generate_real_assets.py`.

The curated set has its own non-destructive writer at
`scripts/create_curated_assets.py`.
