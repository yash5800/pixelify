import assert from 'node:assert/strict';
import test from 'node:test';
import { COUNTRY_COORDINATES } from '../lib/country-coordinates.ts';
import { flagEmoji, projectCountryPin } from '../lib/globe-projection.ts';

test('flagEmoji converts valid ISO-2 codes and rejects invalid ones', () => {
  assert.equal(flagEmoji('US'), '🇺🇸');
  assert.equal(flagEmoji('IN'), '🇮🇳');
  assert.equal(flagEmoji(null), '');
  assert.equal(flagEmoji('XX'), '');
  assert.equal(flagEmoji('usa'), '');
  assert.equal(flagEmoji('123'), '');
});

test('projectCountryPin places front-facing coordinates on the globe and hides the antipode', () => {
  const front = projectCountryPin(40.7128, -74.006, 0, 0.3);
  assert.equal(front.visible, true);
  assert.ok(Number.isFinite(front.x) && front.x >= 0 && front.x <= 1);
  assert.ok(Number.isFinite(front.y) && front.y >= 0 && front.y <= 1);

  const back = projectCountryPin(-40.7128, 105.994, 0, 0.3);
  assert.equal(back.visible, false);
});

test('COUNTRY_COORDINATES entries have valid ISO-2 keys and finite coordinates', () => {
  const entries = Object.entries(COUNTRY_COORDINATES);
  assert.ok(entries.length > 200);
  for (const [code, entry] of entries) {
    assert.match(code, /^[A-Z]{2}$/);
    assert.ok(Number.isFinite(entry.lat) && entry.lat >= -90 && entry.lat <= 90, `${code} lat`);
    assert.ok(Number.isFinite(entry.lng) && entry.lng >= -180 && entry.lng <= 180, `${code} lng`);
    assert.equal(typeof entry.name, 'string');
    assert.ok(entry.name.length > 0);
  }
});
