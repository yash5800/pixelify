import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ANIMATED_ICON_TUPLES } from '../lib/animatedIconsCatalog.ts';

const srcRoot = resolve(process.cwd(), 'node_modules/@meteocons/svg');
const destRoot = resolve(process.cwd(), 'public/meteocons');
const shardsRoot = resolve(destRoot, 'shards');
const shardIndexPath = resolve(shardsRoot, 'index.json');
const SHARD_SIZE = 100;

if (!existsSync(srcRoot)) {
  console.warn('[sync-meteocons] @meteocons/svg not installed, skipping copy.');
  process.exit(0);
}

const styles = ['fill', 'flat', 'line', 'monochrome'];
const shardStyles = ['fill', 'flat', 'monochrome'];
const slugs = ANIMATED_ICON_TUPLES.filter((t) => t[1] === 'm').map((t) => t[2]);

let copied = 0;
for (const style of styles) {
  const outDir = resolve(destRoot, style);
  mkdirSync(outDir, { recursive: true });
  for (const slug of slugs) {
    const srcFile = resolve(srcRoot, style, `${slug}.svg`);
    const destFile = resolve(outDir, `${slug}.svg`);
    if (existsSync(srcFile) && !existsSync(destFile)) {
      copyFileSync(srcFile, destFile);
      copied += 1;
    }
  }
}

const shardCount = Math.ceil(slugs.length / SHARD_SIZE);
let shardsReady = existsSync(shardIndexPath);
if (shardsReady) {
  try {
    const idx = JSON.parse(readFileSync(shardIndexPath, 'utf8'));
    if (
      !idx ||
      Object.keys(idx).length !== slugs.length ||
      !existsSync(resolve(shardsRoot, `fill-${String(shardCount - 1).padStart(2, '0')}.json`))
    ) {
      shardsReady = false;
    }
  } catch {
    shardsReady = false;
  }
}

let shardsWritten = 0;
if (!shardsReady) {
  mkdirSync(shardsRoot, { recursive: true });
  const indexMap = {};
  for (let s = 0; s < shardCount; s += 1) {
    const slice = slugs.slice(s * SHARD_SIZE, (s + 1) * SHARD_SIZE);
    const chunkIdx = String(s).padStart(2, '0');
    for (const slug of slice) indexMap[slug] = chunkIdx;
    for (const style of shardStyles) {
      const payload = {};
      for (const slug of slice) {
        const f = resolve(destRoot, style, `${slug}.svg`);
        if (existsSync(f)) payload[slug] = readFileSync(f, 'utf8');
      }
      writeFileSync(resolve(shardsRoot, `${style}-${chunkIdx}.json`), JSON.stringify(payload));
      shardsWritten += 1;
    }
  }
  writeFileSync(shardIndexPath, JSON.stringify(indexMap));
}

console.log(
  `[sync-meteocons] Verified ${slugs.length} unique Meteocons icons across ${styles.length} styles (${copied} newly copied, ${shardsWritten} shards written).`
);
