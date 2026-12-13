import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STUDIO_TEMPLATES } from '../Real_Assests/templates/studioTemplates.ts';
import { STUDIO_FORMAT_PRESETS } from '../lib/studioFormats.ts';

// StudioLayer is a TypeScript interface (no runtime export), so its field
// list is extracted from source. This pins the capability inventory in
// docs/audits/canvix-doory-port-wave0.md against lib/studioTypes.ts.
const studioTypesSource = readFileSync(
  resolve(dirname(fileURLToPath(import.meta.url)), '../lib/studioTypes.ts'),
  'utf8'
);
const layerMatch = studioTypesSource.match(/export interface StudioLayer \{([\s\S]*?)\n\}/);
assert.ok(layerMatch, 'StudioLayer interface not found in lib/studioTypes.ts');
const LAYER_FIELDS = [...layerMatch[1].matchAll(/^\s+(\w+)\??:/gm)].map((m) => m[1]);

test('current library counts are pinned', () => {
  assert.equal(STUDIO_TEMPLATES.length, 185);
  assert.equal(new Set(STUDIO_TEMPLATES.map((t) => t.id)).size, 185);
  assert.equal(STUDIO_FORMAT_PRESETS.length, 43);
});

test('layer capabilities present today are recorded', () => {
  // fields verified during spec: textCurve, gradientFill, imageMask, filters, chart, audio, groupId
  for (const f of ['textCurve', 'gradientFill', 'imageMask', 'filters', 'chart', 'audio', 'groupId'])
    assert.ok(LAYER_FIELDS.includes(f), f);
});
