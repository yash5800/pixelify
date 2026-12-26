#!/usr/bin/env node
/**
 * Generate compact, lazy-loadable JSON manifests in public/hf-assets/ from the
 * staged CC0 / MIT collections in Real_Assests/.
 *
 * All heavy media files live on Hugging Face Datasets:
 *   https://huggingface.co/datasets/Pixelify/assets/resolve/main/
 *
 * Existing HF folders (do NOT overwrite):
 *   - illustrations/
 *   - pixabots-pack/
 *
 * New HF folders to upload from Real_Assests/:
 *   - Real_Assests/3dicons.co/         -> 3dicons/
 *   - Real_Assests/kitbitz.art/        -> kitbitz/
 *   - Real_Assests/fluentui-emoji/     -> fluentui-emoji/
 *   - Real_Assests/free-gophers-pack/  -> free-gophers-pack/
 *   - Real_Assests/open-doodles/       -> open-doodles/
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const REAL_ASSETS = path.join(ROOT, 'Real_Assests');
const OUT_DIR = path.join(ROOT, 'public', 'hf-assets');

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function writeJson(name, data) {
  const outPath = path.join(OUT_DIR, name);
  fs.writeFileSync(outPath, JSON.stringify(data));
  const bytes = fs.statSync(outPath).size;
  console.log(`  wrote public/hf-assets/${name} (${(bytes / 1024).toFixed(1)} KB)`);
  return bytes;
}

function humanizeSlug(raw) {
  return String(raw || '')
    .replace(/\.[^.]+$/, '')
    .replace(/^[0-9a-f]{6}-/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\w/, (c) => c.toUpperCase());
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const summary = {
    version: 1,
    generatedAt: new Date().toISOString(),
    hfDataset: 'Pixelify/assets',
    cdnBase: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main',
    packs: {},
  };

  // 1. 3dicons (2,040 master 2400x2400 PNGs)
  const threeD = readJson(path.join(REAL_ASSETS, '3dicons.co', 'manifest.json'));
  const threeDItems = threeD.files.map((f) => [
    f.slug,              // 0: slug
    f.name,              // 1: label
    f.style,             // 2: color | clay | gradient | premium
    f.angle,             // 3: front | iso | dynamic
    `3dicons.co/${f.path}`, // 4: HF relative path
  ]);
  const threeDStyles = [...new Set(threeD.files.map((f) => f.style))].sort();
  const threeDAngles = [...new Set(threeD.files.map((f) => f.angle))].sort();
  writeJson('3dicons.json', {
    version: 1,
    pack: '3dicons',
    license: 'CC0-1.0',
    total: threeDItems.length,
    styles: threeDStyles,
    angles: threeDAngles,
    items: threeDItems,
  });
  summary.packs['3dicons'] = {
    hfFolder: '3dicons.co',
    localDir: 'Assets_uploaded/3dicons.co',
    license: 'CC0-1.0',
    count: threeDItems.length,
  };

  // 1b. 3dicons rotatable CC0 FBX models (one model per icon!)
  const modelsManifestPath = path.join(REAL_ASSETS, '3dicons.co', 'models-manifest.json');
  if (fs.existsSync(modelsManifestPath)) {
    const modelsJson = readJson(modelsManifestPath);
    const frontPreviewSet = new Set(
      threeD.files.filter((f) => f.style === 'color' && f.angle === 'front').map((f) => f.slug)
    );
    const variantsBySlug = new Map();
    for (const f of threeD.files) {
      let map = variantsBySlug.get(f.slug);
      if (!map) {
        map = {};
        variantsBySlug.set(f.slug, map);
      }
      map[`${f.style}:${f.angle}`] = `3dicons.co/${f.path}`;
    }
    const modelItems = modelsJson.files.map((f) => {
      const variants = variantsBySlug.get(f.slug) || {};
      const frontRel = `color/front/${f.slug}.png`;
      if (!variants['color:front'] && fs.existsSync(path.join(REAL_ASSETS, '3dicons.co', frontRel))) {
        variants['color:front'] = `3dicons.co/${frontRel}`;
      }
      const previewPath = variants['color:front'] || variants['color:dynamic'] || Object.values(variants)[0] || `3dicons.co/${frontRel}`;
      return [
        f.iconId,
        f.slug,
        f.name,
        `3dicons.co/${f.path}`,
        previewPath,
        (f.tags || []).slice(0, 8).join(' '),
        variants,
      ];
    });
    writeJson('3dicons-models.json', {
      version: 1,
      pack: '3dicons-models',
      license: 'CC0-1.0',
      total: modelItems.length,
      items: modelItems,
    });
    summary.packs['3dicons-models'] = {
      hfFolder: '3dicons.co/models',
      localDir: 'Assets_uploaded/3dicons.co/models',
      license: 'CC0-1.0',
      count: modelItems.length,
    };
  }

  // 2. Kitbitz SVG & PNG (preferring @2x when both 1x and 2x exist? Keep both so manifest lists every PNG)
  const kitbitz = readJson(path.join(REAL_ASSETS, 'kitbitz.art', 'manifest.json'));
  const kitSvgItems = [];
  const kitPngItems = [];
  const kitNames = new Set();
  for (const f of kitbitz.files) {
    kitNames.add(f.kit);
    const label = f.format === 'png2x' ? `${humanizeSlug(f.name)} (2×)` : humanizeSlug(f.name);
    const hfPath = `kitbitz.art/${f.path}`;
    if (f.format === 'svg') {
      kitSvgItems.push([f.assetId, label, f.kit, f.category || '', hfPath]);
    } else {
      kitPngItems.push([f.assetId, label, f.kit, f.format, hfPath]);
    }
  }
  const kits = [...kitNames].sort();
  writeJson('kitbitz-svg.json', {
    version: 1,
    pack: 'kitbitz-svg',
    license: 'CC0-1.0',
    total: kitSvgItems.length,
    kits,
    items: kitSvgItems,
  });
  writeJson('kitbitz-png.json', {
    version: 1,
    pack: 'kitbitz-png',
    license: 'CC0-1.0',
    total: kitPngItems.length,
    kits,
    items: kitPngItems,
  });
  summary.packs.kitbitz = {
    hfFolder: 'kitbitz.art',
    localDir: 'Assets_uploaded/kitbitz.art',
    license: 'CC0-1.0',
    svgCount: kitSvgItems.length,
    pngCount: kitPngItems.length,
  };

  // 3. Microsoft Fluent UI Emoji (11,030 files: 3d PNG + color/flat/high-contrast SVG)
  const fluent = readJson(path.join(REAL_ASSETS, 'fluentui-emoji', 'manifest.json'));
  const fluentStyles = [...new Set(fluent.files.map((f) => f.style))].sort();
  const fluentGroups = [...new Set(fluent.files.map((f) => f.group).filter(Boolean))].sort();
  const fluentItems = fluent.files.map((f) => [
    f.slug,                        // 0: slug
    f.name,                        // 1: label
    f.style,                       // 2: 3d | color | flat | high-contrast
    f.skinTone || 'default',       // 3: skinTone
    f.group || '',                 // 4: group
    f.format,                      // 5: png | svg
    `fluentui-emoji/${f.path}`,    // 6: HF relative path
  ]);
  writeJson('fluent-emoji.json', {
    version: 1,
    pack: 'fluentui-emoji',
    license: 'MIT',
    total: fluentItems.length,
    styles: fluentStyles,
    groups: fluentGroups,
    items: fluentItems,
  });
  summary.packs['fluentui-emoji'] = {
    hfFolder: 'fluentui-emoji',
    localDir: 'Real_Assests/fluentui-emoji',
    license: 'MIT',
    count: fluentItems.length,
    byStyle: fluent.byStyle,
  };

  // 4. Free Gophers Pack (153 SVG + 153 PNG)
  const gophers = readJson(path.join(REAL_ASSETS, 'free-gophers-pack', 'manifest.json'));
  const gopherSvg = [];
  const gopherPng = [];
  const gopherSections = [...new Set(gophers.files.map((f) => f.section))].sort();
  for (const f of gophers.files) {
    const label = humanizeSlug(f.name);
    const hfPath = `free-gophers-pack/${f.path}`;
    if (f.format === 'svg') {
      gopherSvg.push([label, f.section, hfPath]);
    } else if (f.format === 'png') {
      gopherPng.push([label, f.section, hfPath]);
    }
  }
  writeJson('free-gophers.json', {
    version: 1,
    pack: 'free-gophers-pack',
    license: 'CC0-1.0',
    sections: gopherSections,
    svgCount: gopherSvg.length,
    pngCount: gopherPng.length,
    svg: gopherSvg,
    png: gopherPng,
  });
  summary.packs['free-gophers-pack'] = {
    hfFolder: 'free-gophers-pack',
    localDir: 'Real_Assests/free-gophers-pack',
    license: 'CC0-1.0',
    svgCount: gopherSvg.length,
    pngCount: gopherPng.length,
  };

  // 5. Open Doodles (33 standalone SVGs)
  const doodles = readJson(path.join(REAL_ASSETS, 'open-doodles', 'manifest.json'));
  const doodleItems = doodles.files.map((f) => [
    humanizeSlug(f.name),
    `open-doodles/${f.path}`,
  ]);
  writeJson('open-doodles.json', {
    version: 1,
    pack: 'open-doodles',
    license: 'CC0-1.0',
    total: doodleItems.length,
    items: doodleItems,
  });
  summary.packs['open-doodles'] = {
    hfFolder: 'open-doodles',
    localDir: 'Real_Assests/open-doodles',
    license: 'CC0-1.0',
    count: doodleItems.length,
  };

  writeJson('index.json', summary);

  const guide = `# Hugging Face Upload Structure — \`Pixelify/assets\`

Keep your existing folders untouched:
- \`illustrations/\` *(already uploaded)*
- \`pixabots-pack/\` *(already uploaded)*

Upload these **5 new folders** directly into the root of [huggingface.co/datasets/Pixelify/assets](https://huggingface.co/datasets/Pixelify/assets):

| Local Staging Folder | Upload As (HF Dataset Path) | License | Files | Size | Where It Appears in Pixelify |
|---|---|---|---:|---:|---|
| \`Real_Assests/3dicons.co/models/\` | \`3dicons/models/\` | CC0-1.0 | 211 FBX | 497.5 MB | **Graphics → 3D Icons** *(real-time 360° interactive 3D rotation!)* |
| \`Real_Assests/3dicons.co/\` | \`3dicons/\` | CC0-1.0 | ${threeDItems.length.toLocaleString()} PNG | 5.2 GB | **Photos → 3D Renders** & fast gallery thumbnails (\`color/front/\` & \`color/dynamic/\` required for previews) |
| \`Real_Assests/kitbitz.art/\` | \`kitbitz/\` | CC0-1.0 | ${(kitSvgItems.length + kitPngItems.length).toLocaleString()} (${kitSvgItems.length.toLocaleString()} SVG + ${kitPngItems.length.toLocaleString()} PNG) | 407 MB | **Graphics → Kitbitz**, **Photos → Kitbitz PNGs**, **Stickers → Kitbitz** |
| \`Real_Assests/fluentui-emoji/\` | \`fluentui-emoji/\` | MIT *(keep \`LICENSE\`!)* | ${fluentItems.length.toLocaleString()} (${fluent.byStyle['3d'].toLocaleString()} 3D PNG + ${(fluentItems.length - fluent.byStyle['3d']).toLocaleString()} SVG) | 279 MB | **Stickers → Fluent Emojis** |
| \`Real_Assests/free-gophers-pack/\` | \`free-gophers-pack/\` | CC0-1.0 | ${(gopherSvg.length + gopherPng.length).toLocaleString()} (${gopherSvg.length} SVG + ${gopherPng.length} PNG) | 131 MB | **Graphics → Illustrations → Gophers**, **Photos → Gophers PNGs**, **Stickers → Gophers** |
| \`Real_Assests/open-doodles/\` | \`open-doodles/\` | CC0-1.0 / MIT | ${doodleItems.length} SVG | 1.2 MB | **Graphics → Illustrations → Open Doodles** |

## Upload Commands (\`huggingface_hub\` CLI)

\`\`\`bash
# Install once if needed
pip install -U "huggingface_hub[cli]"
hf auth login

# Upload each folder to its exact path in Pixelify/assets (does NOT touch illustrations/ or pixabots-pack/)
hf upload Pixelify/assets Real_Assests/3dicons.co 3dicons --repo-type dataset
hf upload Pixelify/assets Real_Assests/kitbitz.art kitbitz --repo-type dataset
hf upload Pixelify/assets Real_Assests/fluentui-emoji fluentui-emoji --repo-type dataset
hf upload Pixelify/assets Real_Assests/free-gophers-pack free-gophers-pack --repo-type dataset
hf upload Pixelify/assets Real_Assests/open-doodles open-doodles --repo-type dataset
\`\`\`

Once uploaded, you can safely delete the 5 temporary folders inside \`Real_Assests/\`.
`;
  fs.writeFileSync(path.join(OUT_DIR, 'HF_UPLOAD_GUIDE.md'), guide);
  console.log('  wrote public/hf-assets/HF_UPLOAD_GUIDE.md');
}

main();
