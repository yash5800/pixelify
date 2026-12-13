// Task 13 (Canvix+Doory port, Wave 3): export filenames + multi-page ZIP.
// simpleExportStem is Windows-safe (reserved device names, illegal chars,
// control chars, trailing dots/spaces) and capped; structuredExportName is
// `<title>_<platform>_<preset>_<W>x<H>[_pNN][_<unix>].ext` with `_pNN` only
// for multi-page batches (pageIndex is 0-based, rendered 1-based) and no
// timestamp unless one is passed; uniqueExportNames dedupes case-insensitively
// with ` (2)` suffixes; zipExportFiles (fflate) guarantees unique entry names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { strFromU8, unzipSync } from 'fflate';
import {
  simpleExportStem,
  structuredExportName,
  uniqueExportNames,
  zipExportFiles,
} from '../lib/exportFilenames.ts';
import { resolvePageSize } from '../lib/studioPageSize.ts';

const isReservedBase = (name) =>
  /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(name.split('.')[0]);

test('simpleExportStem: Windows reserved device names are neutralized at the base', () => {
  assert.equal(simpleExportStem('CON'), 'CON_');
  assert.equal(simpleExportStem('aux.txt'), 'aux_.txt', 'suffix goes before the first dot, not at the end');
  assert.equal(simpleExportStem('com1'), 'com1_');
  assert.equal(simpleExportStem('LPT9.png'), 'LPT9_.png');
  assert.ok(!isReservedBase(simpleExportStem('CON')));
  assert.ok(!isReservedBase(simpleExportStem('aux.txt')));
  // Whitespace before the dot must not bypass the reserved-name check
  // (Task 13 review Important 1): the suffix lands after the trimmed base,
  // before the dot — `con_.txt`, never `con .txt` or `con._txt`.
  assert.equal(simpleExportStem('con .txt'), 'con_.txt');
  assert.equal(simpleExportStem('con\t.txt'), 'con_.txt');
  assert.equal(simpleExportStem('aux .png'), 'aux_.png');
  assert.equal(simpleExportStem('CON .png'), 'CON_.png');
  assert.ok(!isReservedBase(simpleExportStem('con .txt').split('.')[0].trimEnd()));
  // Lookalikes that are NOT reserved stay untouched.
  assert.equal(simpleExportStem('console'), 'console');
  assert.equal(simpleExportStem('con artist'), 'con artist');
});

test('simpleExportStem: illegal chars, separators and control chars cannot escape', () => {
  assert.equal(simpleExportStem('a/b\\c:d*e?f"g<h>i|j'), 'a_b_c_d_e_f_g_h_i_j');
  assert.equal(simpleExportStem('a\u0001b\u007fc'), 'a b c', 'control chars collapse to a space');
  assert.equal(simpleExportStem('  My   Design  '), 'My Design');
});

test('simpleExportStem: trailing dots/spaces stripped, empty falls back, length capped', () => {
  assert.equal(simpleExportStem('Design...  '), 'Design');
  assert.equal(simpleExportStem('...'), 'untitled');
  assert.equal(simpleExportStem(''), 'untitled');
  assert.equal(simpleExportStem('   '), 'untitled');
  const long = simpleExportStem('x'.repeat(150));
  assert.equal(long.length, 100);
  const reservedLong = simpleExportStem(`con.${'x'.repeat(150)}`);
  assert.ok(reservedLong.length <= 100, `capped after reserved fix: ${reservedLong.length}`);
  assert.ok(reservedLong.startsWith('con_.'), reservedLong);
});

test('structuredExportName: exact string for a fixed multi-page input', () => {
  assert.equal(
    structuredExportName({
      title: 'Launch Day',
      platform: 'instagram',
      preset: 'instagram-post',
      width: 1080,
      height: 1080,
      pageIndex: 1,
      totalPages: 3,
      ext: 'png',
    }),
    'Launch_Day_instagram_instagram-post_1080x1080_p02.png'
  );
});

test('structuredExportName: optional segments omitted, timestamp only when passed', () => {
  assert.equal(
    structuredExportName({ title: 'Solo', width: 800, height: 600, ext: 'jpg' }),
    'Solo_800x600.jpg'
  );
  assert.equal(
    structuredExportName({ title: 'Solo', width: 800, height: 600, pageIndex: 0, totalPages: 1, ext: 'png' }),
    'Solo_800x600.png',
    'single-page batches get no _pNN'
  );
  assert.equal(
    structuredExportName({ title: 'Solo', width: 800, height: 600, ext: 'png', timestamp: 1735689600 }),
    'Solo_800x600_1735689600.png'
  );
  assert.equal(
    structuredExportName({ title: 'a/b: c', width: 64, height: 64, ext: '.PNG' }),
    'a_b_c_64x64.png',
    'title sanitized, extension normalized'
  );
  assert.equal(
    structuredExportName({ title: 'Solo', width: 800, height: 600, ext: 'png', timestamp: Number.NaN }),
    'Solo_800x600.png',
    'non-finite timestamp omitted'
  );
});

test('uniqueExportNames: case-insensitive dedupe with ` (2)` before the extension', () => {
  assert.deepEqual(
    uniqueExportNames(['Cover.png', 'Cover.png', 'cover.PNG']),
    ['Cover.png', 'Cover (2).png', 'cover (3).PNG']
  );
  assert.deepEqual(uniqueExportNames(['README', 'README']), ['README', 'README (2)']);
  assert.deepEqual(
    uniqueExportNames(['a.png', 'a (2).png', 'a.png']),
    ['a.png', 'a (2).png', 'a (3).png'],
    'a pre-existing ` (2)` name is not handed out twice'
  );
  assert.deepEqual(uniqueExportNames(['one.png', 'two.svg']), ['one.png', 'two.svg']);
});

test('zipExportFiles: ZIP contains exactly the given entries (fflate unzip)', async () => {
  const zip = await zipExportFiles([
    { name: 'One.png', blob: new Blob(['one'], { type: 'image/png' }) },
    { name: 'Two.svg', blob: new Blob(['<svg/>'], { type: 'image/svg+xml' }) },
    { name: 'Three.pdf', blob: new Blob(['%PDF-'], { type: 'application/pdf' }) },
  ]);
  assert.equal(zip.type, 'application/zip');
  const entries = unzipSync(new Uint8Array(await zip.arrayBuffer()));
  assert.deepEqual(Object.keys(entries).sort(), ['One.png', 'Three.pdf', 'Two.svg']);
  assert.equal(strFromU8(entries['One.png']), 'one');
  assert.equal(strFromU8(entries['Two.svg']), '<svg/>');
});

test('zipExportFiles: duplicate and path-like entry names are made unique and flat', async () => {
  const zip = await zipExportFiles([
    { name: 'a.png', blob: new Blob(['1']) },
    { name: 'A.PNG', blob: new Blob(['2']) },
    { name: 'nested\\evil.png', blob: new Blob(['3']) },
  ]);
  const entries = unzipSync(new Uint8Array(await zip.arrayBuffer()));
  assert.deepEqual(Object.keys(entries).sort(), ['A (2).PNG', 'a.png', 'evil.png']);
});

test('zipExportFiles: empty input rejects instead of producing an empty archive', async () => {
  await assert.rejects(() => zipExportFiles([]), /No files/);
});

test('manual check (Step 4): 3-page mixed-size ZIP entries are unique with per-page dims', async () => {
  // Same helper chain StudioEditor's ZIP handler uses: resolvePageSize per
  // page (Task 10), structuredExportName with the RESOLVED size, then
  // uniqueExportNames + zipExportFiles. Page titles collide on purpose.
  const project = { width: 1200, height: 900 };
  const pages = [
    { id: 'a', title: 'Cover', background: '#ffffff', layers: [] },
    { id: 'b', title: 'Cover', background: '#ffffff', layers: [], width: 1080, height: 1920 },
    { id: 'c', title: 'Cover', background: '#ffffff', layers: [], width: 1920, height: 1080 },
  ];
  const names = pages.map((page, i) => {
    const size = resolvePageSize(page, project);
    return structuredExportName({
      title: page.title,
      width: size.width,
      height: size.height,
      pageIndex: i,
      totalPages: pages.length,
      ext: 'png',
    });
  });
  const unique = uniqueExportNames(names);
  assert.deepEqual(unique, [
    'Cover_1200x900_p01.png',
    'Cover_1080x1920_p02.png',
    'Cover_1920x1080_p03.png',
  ]);
  const zip = await zipExportFiles(
    unique.map((name) => ({ name, blob: new Blob([name]) }))
  );
  const entries = unzipSync(new Uint8Array(await zip.arrayBuffer()));
  assert.deepEqual(Object.keys(entries).sort(), [...unique].sort());
});
