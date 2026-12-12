import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ICONS } from '@kineticons/core/icons';
import { ANIMATED_ICON_TUPLES } from '../lib/animatedIconsCatalog.ts';

const destRoot = resolve(process.cwd(), 'public/kineticons');
const indexPath = resolve(destRoot, 'index.json');
const SHARD_SIZE = 100;

if (!Array.isArray(ICONS) || ICONS.length === 0) {
  console.warn('[sync-kineticons] @kineticons/core/icons not available, skipping sync.');
  process.exit(0);
}

const byName = new Map();
for (const def of ICONS) {
  if (def && typeof def.name === 'string' && !byName.has(def.name)) {
    byName.set(def.name, def);
  }
}

// Order by catalog display order so page 1 loads in a single ~110 KB shard.
const orderedDefs = [];
const seen = new Set();
for (const [, code, packageKey] of ANIMATED_ICON_TUPLES) {
  if (code !== 'k' || seen.has(packageKey)) continue;
  const def = byName.get(packageKey);
  if (def) {
    orderedDefs.push(def);
    seen.add(packageKey);
  }
}
for (const def of ICONS) {
  if (!seen.has(def.name)) {
    orderedDefs.push(def);
    seen.add(def.name);
  }
}

const shardCount = Math.ceil(orderedDefs.length / SHARD_SIZE);
if (existsSync(indexPath)) {
  try {
    const existingIndex = JSON.parse(readFileSync(indexPath, 'utf8'));
    if (
      existingIndex &&
      Object.keys(existingIndex).length === orderedDefs.length &&
      existsSync(resolve(destRoot, `shard-${String(shardCount - 1).padStart(2, '0')}.json`))
    ) {
      console.log(`[sync-kineticons] Verified ${orderedDefs.length} Kineticons definitions across ${shardCount} shards (0 newly written).`);
      process.exit(0);
    }
  } catch {
    // Regenerate corrupt/incomplete index
  }
}

mkdirSync(destRoot, { recursive: true });
const indexMap = {};
for (let s = 0; s < shardCount; s += 1) {
  const slice = orderedDefs.slice(s * SHARD_SIZE, (s + 1) * SHARD_SIZE);
  const shardName = `shard-${String(s).padStart(2, '0')}.json`;
  const shardPayload = {};
  for (const def of slice) {
    indexMap[def.name] = shardName;
    shardPayload[def.name] = def;
  }
  writeFileSync(resolve(destRoot, shardName), JSON.stringify(shardPayload));
}
writeFileSync(indexPath, JSON.stringify(indexMap));

console.log(`[sync-kineticons] Generated ${orderedDefs.length} Kineticons definitions across ${shardCount} shards.`);
