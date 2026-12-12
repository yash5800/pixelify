import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ANIMATED_ICON_TUPLES } from '../lib/animatedIconsCatalog.ts';

const destRoot = resolve(process.cwd(), 'public/useanimations');
const outFile = resolve(destRoot, 'icons.json');

const keys = [];
const seen = new Set();
for (const [, code, packageKey] of ANIMATED_ICON_TUPLES) {
  if (code !== 'u' || seen.has(packageKey)) continue;
  seen.add(packageKey);
  keys.push(packageKey);
}

if (existsSync(outFile)) {
  try {
    const existing = JSON.parse(readFileSync(outFile, 'utf8'));
    if (existing && Object.keys(existing).length >= keys.length) {
      console.log(`[sync-useanimations] Verified ${Object.keys(existing).length} UseAnimations icons (0 newly written).`);
      process.exit(0);
    }
  } catch {
    // Regenerate
  }
}

const iconsMod = await import('react-useanimations/icons');
const payload = {};
for (const key of keys) {
  const anim = iconsMod[key];
  if (anim && anim.animationData) {
    payload[key] = anim;
  }
}

mkdirSync(destRoot, { recursive: true });
writeFileSync(outFile, JSON.stringify(payload));
console.log(`[sync-useanimations] Generated ${Object.keys(payload).length} UseAnimations JSON definitions.`);
