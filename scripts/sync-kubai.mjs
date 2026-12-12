import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ANIMATED_ICON_TUPLES } from '../lib/animatedIconsCatalog.ts';

const destRoot = resolve(process.cwd(), 'public/kubai-icons');
const indexPath = resolve(destRoot, 'index.json');
const SHARD_SIZE = 100;

const catalogKeys = [];
const seen = new Set();
for (const [, code, packageKey] of ANIMATED_ICON_TUPLES) {
  if (code !== 'b' || seen.has(packageKey)) continue;
  seen.add(packageKey);
  catalogKeys.push(packageKey);
}

const shardCount = Math.ceil(catalogKeys.length / SHARD_SIZE);
if (existsSync(indexPath)) {
  try {
    const existingIndex = JSON.parse(readFileSync(indexPath, 'utf8'));
    if (
      existingIndex &&
      Object.keys(existingIndex).length === catalogKeys.length &&
      existsSync(resolve(destRoot, `shard-${String(shardCount - 1).padStart(2, '0')}.json`))
    ) {
      console.log(`[sync-kubai] Verified ${catalogKeys.length} Kubai icons across ${shardCount} shards (0 newly written).`);
      process.exit(0);
    }
  } catch {
    // Regenerate incomplete index
  }
}

const kubaiAll = await import('kubai-icons');
const byName = new Map();
for (const val of Object.values(kubaiAll)) {
  if (val && typeof val === 'object' && 'name' in val && typeof val.name === 'string') {
    if (!byName.has(val.name)) {
      byName.set(val.name, {
        name: val.name,
        markup: val.markup || '',
        viewBox: val.viewBox || '0 -3 31 31',
        ...(val.tone ? { tone: val.tone } : {}),
      });
    }
  }
}

mkdirSync(destRoot, { recursive: true });
const indexMap = {};
let written = 0;

for (let s = 0; s < shardCount; s += 1) {
  const slice = catalogKeys.slice(s * SHARD_SIZE, (s + 1) * SHARD_SIZE);
  const shardName = `shard-${String(s).padStart(2, '0')}.json`;
  const shardPayload = {};
  for (const key of slice) {
    const entry = byName.get(key);
    if (entry) {
      indexMap[key] = shardName;
      shardPayload[key] = entry;
      written += 1;
    }
  }
  writeFileSync(resolve(destRoot, shardName), JSON.stringify(shardPayload));
}
writeFileSync(indexPath, JSON.stringify(indexMap));

console.log(`[sync-kubai] Generated ${written} Kubai icon payloads across ${shardCount} shards.`);
