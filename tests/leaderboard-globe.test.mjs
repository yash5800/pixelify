import assert from 'node:assert/strict';
import test from 'node:test';
import { COUNTRY_COORDINATES } from '../lib/country-coordinates.ts';
import { flagEmoji, markerSizeForCount, projectCountryPin } from '../lib/globe-projection.ts';
import { normalizeCountryCounts } from '../lib/country-stats.ts';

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

test('normalizeCountryCounts keeps valid rows sorted by count desc then code asc', () => {
  const rows = [
    { country_code: 'IN', count: '5' },
    { country_code: 'US', count: 12 },
    { country_code: 'DE', count: 5 },
    { country_code: 'BR', count: 2 },
  ];
  assert.deepEqual(normalizeCountryCounts(rows), [
    { countryCode: 'US', count: 12 },
    { countryCode: 'DE', count: 5 },
    { countryCode: 'IN', count: 5 },
    { countryCode: 'BR', count: 2 },
  ]);
});

test('normalizeCountryCounts drops invalid codes, counts, and rows', () => {
  const rows = [
    { country_code: 'XX', count: 3 },
    { country_code: 'us', count: 3 },
    { country_code: 'USA', count: 3 },
    { country_code: null, count: 3 },
    { country_code: 'FR', count: 0 },
    { country_code: 'FR', count: -1 },
    { country_code: 'FR', count: 'many' },
    { country_code: 'FR', count: 1.5 },
    null,
    'FR',
    { country_code: 'JP', count: 4 },
  ];
  assert.deepEqual(normalizeCountryCounts(rows), [{ countryCode: 'JP', count: 4 }]);
});

test('normalizeCountryCounts returns an empty list for null or non-array input', () => {
  assert.deepEqual(normalizeCountryCounts(null), []);
  assert.deepEqual(normalizeCountryCounts({ countries: [] }), []);
  assert.deepEqual(normalizeCountryCounts(undefined), []);
});

test('markerSizeForCount scales linearly and handles zero or empty data', () => {
  assert.equal(markerSizeForCount(0, 10), 0.03);
  assert.equal(markerSizeForCount(5, 0), 0.03);
  assert.equal(markerSizeForCount(10, 10), 0.1);
  assert.ok(Math.abs(markerSizeForCount(5, 10) - 0.065) < 1e-9);
  assert.ok(Number.isFinite(markerSizeForCount(NaN, 10)));
});
