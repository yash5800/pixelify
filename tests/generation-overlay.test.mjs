import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('generation status card has no live blinking pill', () => {
  const overlay = read('components/GenerationOverlay.tsx');
  // No pulsing/pinging live dot next to the label.
  assert.doesNotMatch(overlay, /animate-ping/);
  // Percent sits with the label (tabular mono), track spans full width.
  assert.match(overlay, /generation-status absolute/);
  assert.match(overlay, /tabular-nums/);
  assert.match(overlay, /role="progressbar"/);

  const css = read('styles/generation-overlay.css');
  // No shimmer sweep on the fill either — static progress only.
  assert.doesNotMatch(css, /generation-status-shimmer/);
  assert.doesNotMatch(css, /\.generation-status-fill::after/);
});
