// Task 7 (Canvix+Doory port, Wave 1): CSV bulk fill (≤100) + save-as-template.
// Pure lib/csvBulkFill: parse/cap/validate + sequential bulkFillProjects with
// progress + cancel (already-created projects remain on cancel, source
// template never mutated — Review Focus #3). Plus the user-template snapshot
// builder in lib/localProjects (pages only, assets by upload-id reference).
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBulkCsv, bulkFillProjects, BULK_CSV_ROW_CAP } from '../lib/csvBulkFill.ts';
import { extractTemplateFields, fillTemplateFields } from '../lib/templateFields.ts';
import { CONVERTED_CANVIX_TEMPLATES } from '../Real_Assests/templates/convertedCanvixTemplates.ts';
import {
  buildUserTemplateSnapshot,
  buildUserTemplateWorkingPages,
  matchesLocalProjectKind,
} from '../lib/localProjects.ts';

const FIELDS = [
  { key: 'recipient_name', label: 'Recipient name' },
  { key: 'course_name', label: 'Course / achievement' },
  { key: 'date', label: 'Date' },
  { key: 'presenter_name', label: 'Presenter / signatory' },
];
const HEADER = FIELDS.map((f) => f.key).join(',');

const csvRow = (n) => `Person ${n},Course ${n},1 March 2026,Presenter ${n}`;

const layer = (extra = {}) => ({
  kind: 'text', name: 'Layer', x: 0, y: 0, w: 0.5, h: 0.2,
  color: '#111111', text: '', ...extra,
});

// Minimal two-page smart template in StudioTemplateDefinition shape.
const makeTemplate = () => ({
  id: 'test-cert',
  title: 'Test Certificate',
  bg: '#ffffff',
  fields: FIELDS,
  layers: [
    layer({ name: 'To', text: 'Presented to {{recipient_name}}' }),
    layer({ name: 'Course', text: '{{course_name}} on {{date}} by {{presenter_name}}' }),
  ],
  additionalPages: [
    {
      background: '#fafafa',
      layers: [layer({ name: 'Back', text: 'Signed by {{presenter_name}}' })],
    },
  ],
});

// ── parseBulkCsv: cap ─────────────────────────────────────────

test('parse: 150-row CSV caps at 100 rows and flags truncated', () => {
  assert.equal(BULK_CSV_ROW_CAP, 100);
  const text = [HEADER, ...Array.from({ length: 150 }, (_, i) => csvRow(i + 1))].join('\n');
  const { rows, errors, truncated } = parseBulkCsv(text, FIELDS);
  assert.equal(rows.length, 100);
  assert.equal(truncated, true);
  assert.deepEqual(errors, []);
  assert.equal(rows[0].recipient_name, 'Person 1');
  assert.equal(rows[99].recipient_name, 'Person 100');
});

test('parse: exactly 100 valid rows is not truncated', () => {
  const text = [HEADER, ...Array.from({ length: 100 }, (_, i) => csvRow(i + 1))].join('\n');
  const { rows, truncated } = parseBulkCsv(text, FIELDS);
  assert.equal(rows.length, 100);
  assert.equal(truncated, false);
});

test('parse: custom cap is honoured', () => {
  const text = [HEADER, csvRow(1), csvRow(2), csvRow(3)].join('\n');
  const { rows, truncated } = parseBulkCsv(text, FIELDS, 2);
  assert.equal(rows.length, 2);
  assert.equal(truncated, true);
});

// ── parseBulkCsv: quoted fields / CRLF / BOM ──────────────────

test('parse: quoted fields with commas, escaped quotes, embedded newline; CRLF + BOM', () => {
  const text =
    '\uFEFF' + HEADER + '\r\n' +
    '"Ada, Lovelace","Course ""Advanced""\r\nData Structures",14 March 2026,"Dr. Grace Hopper"\r\n' +
    'Alan Turing,Cryptography,23 June 2026,Dr. Alan Kay\r\n';
  const { rows, errors, truncated } = parseBulkCsv(text, FIELDS);
  assert.deepEqual(errors, []);
  assert.equal(truncated, false);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].recipient_name, 'Ada, Lovelace');
  assert.equal(rows[0].course_name, 'Course "Advanced"\r\nData Structures');
  assert.equal(rows[0].presenter_name, 'Dr. Grace Hopper');
  assert.equal(rows[1].recipient_name, 'Alan Turing');
});

// ── parseBulkCsv: per-row errors, valid rows kept ─────────────

test('parse: blank, duplicate-header, duplicate, missing-value and short rows are per-row errors; valid rows kept', () => {
  const lines = [
    HEADER,
    'Ada Lovelace,Course A,1 March 2026,Dr. Hopper', // data row 1: valid
    '', // data row 2: blank
    HEADER, // data row 3: repeated header
    'Ada Lovelace,Course A,1 March 2026,Dr. Hopper', // data row 4: duplicate of row 1
    'Grace Hopper,Course B,2 March 2026,Dr. Lovelace', // data row 5: valid
    ',Course C,3 March 2026,Dr. X', // data row 6: missing recipient_name
    'Only,Three,Fields', // data row 7: wrong field count
    'Alan Kay,Course D,4 March 2026,Dr. Y', // data row 8: valid
  ];
  const { rows, errors, truncated } = parseBulkCsv(lines.join('\n'), FIELDS);
  assert.equal(truncated, false);
  assert.deepEqual(rows.map((r) => r.recipient_name), ['Ada Lovelace', 'Grace Hopper', 'Alan Kay']);
  assert.deepEqual(errors.map((e) => e.row), [2, 3, 4, 6, 7]);
  assert.match(errors[0].message, /blank/i);
  assert.match(errors[1].message, /header/i);
  assert.match(errors[2].message, /duplicat/i);
  assert.match(errors[2].message, /\b1\b/, 'duplicate error names the first row number');
  assert.match(errors[3].message, /recipient_name/);
  assert.match(errors[4].message, /expected 4/);
});

test('parse: trailing newline does not produce a phantom blank row', () => {
  const text = `${HEADER}\n${csvRow(1)}\n${csvRow(2)}\n`;
  const { rows, errors } = parseBulkCsv(text, FIELDS);
  assert.equal(rows.length, 2);
  assert.deepEqual(errors, []);
});

test('parse: header cells are trimmed (and matched case-insensitively to field keys)', () => {
  const text =
    ' Recipient_Name , COURSE_NAME , date , presenter_name \n' +
    'Ada Lovelace,Course A,1 March 2026,Dr. Hopper';
  const { rows, errors } = parseBulkCsv(text, FIELDS);
  assert.deepEqual(errors, []);
  assert.equal(rows[0].recipient_name, 'Ada Lovelace');
  assert.equal(rows[0].course_name, 'Course A');
});

// ── parseBulkCsv: hard errors ─────────────────────────────────

test('parse: headers missing required field keys is a hard error listing the missing keys', () => {
  const text = 'recipient_name,course_name\nAda,Course A';
  assert.throws(
    () => parseBulkCsv(text, FIELDS),
    (err) => {
      assert.match(err.message, /missing/i);
      assert.match(err.message, /date/);
      assert.match(err.message, /presenter_name/);
      return true;
    }
  );
});

test('parse: duplicate header names are a hard error', () => {
  const text = `${HEADER},recipient_name\nAda,Course A,1 March 2026,Dr. Hopper,extra`;
  assert.throws(() => parseBulkCsv(text, FIELDS), /duplicate/i);
});

test('parse: empty CSV / no fields are hard errors', () => {
  assert.throws(() => parseBulkCsv('', FIELDS), /missing|empty/i);
  assert.throws(() => parseBulkCsv(HEADER, []), /no.*field/i);
});

// ── bulkFillProjects ──────────────────────────────────────────

test('bulkFill: fills every page, saves sequentially with progress, never mutates the source template', async () => {
  const template = makeTemplate();
  const snapshot = JSON.stringify(template);
  const rows = [
    { recipient_name: 'Ada Lovelace', course_name: 'Course A', date: '1 March 2026', presenter_name: 'Dr. Hopper' },
    { recipient_name: 'Grace Hopper', course_name: 'Course B', date: '2 March 2026', presenter_name: 'Dr. Lovelace' },
    { recipient_name: 'Alan Kay', course_name: 'Course C', date: '3 March 2026', presenter_name: 'Dr. Y' },
  ];
  const saved = [];
  const progress = [];
  let active = 0;
  let maxActive = 0;
  const result = await bulkFillProjects(
    template,
    rows,
    async (project) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setTimeout(resolve, 1));
      active -= 1;
      saved.push(project);
    },
    (p) => progress.push(p)
  );
  assert.equal(result.created, 3);
  assert.deepEqual(result.failed, []);
  assert.equal(result.cancelled, false);
  assert.equal(maxActive, 1, 'saves are sequential, never parallel-batched');
  assert.deepEqual(progress.map((p) => p.done), [1, 2, 3]);
  assert.deepEqual(progress.map((p) => p.total), [3, 3, 3]);

  assert.equal(saved.length, 3);
  assert.match(saved[0].name, /Ada Lovelace/);
  assert.equal(saved[0].row, 1);
  assert.equal(saved[0].pages.length, 2, 'additionalPages become filled pages');
  assert.equal(saved[0].pages[0].background, '#ffffff');
  assert.equal(saved[0].pages[1].background, '#fafafa');
  assert.equal(saved[0].pages[0].layers[0].text, 'Presented to Ada Lovelace');
  assert.equal(saved[0].pages[0].layers[1].text, 'Course A on 1 March 2026 by Dr. Hopper');
  assert.equal(saved[0].pages[1].layers[0].text, 'Signed by Dr. Hopper');
  for (const page of saved[0].pages) {
    for (const l of page.layers) assert.ok(!String(l.text || '').includes('{{'), `marker left: ${l.text}`);
  }
  // Deep-copy isolation: mutating a filled project must not leak into the template.
  saved[0].pages[0].layers[0].text = 'MUTATED';
  assert.equal(JSON.stringify(template), snapshot, 'source template never mutated');
});

test('bulkFill: cancel after 3 created — 3 projects exist, result reports cancelled, later rows not attempted', async () => {
  const template = makeTemplate();
  const rows = Array.from({ length: 5 }, (_, i) => ({
    recipient_name: `Person ${i + 1}`, course_name: `C${i + 1}`, date: '1 March 2026', presenter_name: 'P',
  }));
  const saved = [];
  let cancelRequested = false;
  const result = await bulkFillProjects(
    template,
    rows,
    async (project) => {
      saved.push(project);
      if (saved.length === 3) cancelRequested = true; // user pressed Cancel during the run
    },
    undefined,
    () => cancelRequested
  );
  assert.equal(saved.length, 3, 'already-created projects remain (not rolled back)');
  assert.equal(result.created, 3);
  assert.equal(result.cancelled, true);
  assert.deepEqual(result.failed, []);
});

test('bulkFill: cancel before the first row creates nothing', async () => {
  const template = makeTemplate();
  let calls = 0;
  const result = await bulkFillProjects(
    template,
    [{ recipient_name: 'Ada', course_name: 'C', date: 'd', presenter_name: 'P' }],
    async () => { calls += 1; },
    undefined,
    () => true
  );
  assert.equal(calls, 0);
  assert.equal(result.created, 0);
  assert.equal(result.cancelled, true);
});

test('bulkFill: a failing save is reported per-row and later rows still run', async () => {
  const template = makeTemplate();
  const rows = [
    { recipient_name: 'Ada Lovelace', course_name: 'A', date: '1', presenter_name: 'P' },
    { recipient_name: 'Bad Row', course_name: 'B', date: '2', presenter_name: 'P' },
    { recipient_name: 'Grace Hopper', course_name: 'C', date: '3', presenter_name: 'P' },
  ];
  const saved = [];
  const result = await bulkFillProjects(template, rows, async (project) => {
    if (project.row === 2) throw new Error('disk full');
    saved.push(project);
  });
  assert.equal(result.created, 2);
  assert.equal(result.cancelled, false);
  assert.deepEqual(result.failed, [{ row: 2, message: 'disk full' }]);
  assert.deepEqual(saved.map((p) => p.row), [1, 3]);
});

test('bulkFill: onProgress may request cancel by returning false (documented control-callback form)', async () => {
  const template = makeTemplate();
  const rows = Array.from({ length: 4 }, (_, i) => ({
    recipient_name: `Person ${i + 1}`, course_name: 'C', date: 'd', presenter_name: 'P',
  }));
  const saved = [];
  const result = await bulkFillProjects(
    template,
    rows,
    async (project) => { saved.push(project); },
    (p) => (p.done >= 2 ? false : undefined)
  );
  assert.equal(result.created, 2);
  assert.equal(result.cancelled, true);
});

test('parse: rowNumbers carry original CSV data-row numbers for kept rows', () => {
  const lines = [
    HEADER,
    'Ada Lovelace,Course A,1 March 2026,Dr. Hopper', // data row 1: valid
    '', // data row 2: blank (skipped)
    'Grace Hopper,Course B,2 March 2026,Dr. Lovelace', // data row 3: valid
    ',Course C,3 March 2026,Dr. X', // data row 4: missing value (skipped)
    'Alan Kay,Course D,4 March 2026,Dr. Y', // data row 5: valid
  ];
  const { rows, errors, rowNumbers } = parseBulkCsv(lines.join('\n'), FIELDS);
  assert.deepEqual(rows.map((r) => r.recipient_name), ['Ada Lovelace', 'Grace Hopper', 'Alan Kay']);
  assert.deepEqual(rowNumbers, [1, 3, 5]);
  assert.deepEqual(errors.map((e) => e.row), [2, 4]);
});

test('bulkFill: a row whose fill throws is isolated — other rows succeed, run continues', async () => {
  const template = makeTemplate();
  const malformed = {};
  Object.defineProperty(malformed, 'recipient_name', {
    enumerable: true,
    get() { throw new Error('malformed row value'); },
  });
  Object.assign(malformed, { course_name: 'B', date: '2', presenter_name: 'P' });
  const rows = [
    { recipient_name: 'Ada Lovelace', course_name: 'A', date: '1', presenter_name: 'P' },
    malformed,
    { recipient_name: 'Grace Hopper', course_name: 'C', date: '3', presenter_name: 'P' },
  ];
  const saved = [];
  const result = await bulkFillProjects(template, rows, async (project) => { saved.push(project); });
  assert.equal(result.created, 2, 'rows around the malformed row still create projects');
  assert.deepEqual(result.failed, [{ row: 2, message: 'malformed row value' }]);
  assert.deepEqual(saved.map((p) => p.row), [1, 3]);
});

test('bulkFill: after a skipped parse row, failures report the original CSV row number', async () => {
  const template = makeTemplate();
  const text = [
    HEADER,
    'Ada Lovelace,Course A,1 March 2026,Dr. Hopper', // CSV data row 1
    '', // CSV data row 2: blank, skipped at parse
    'Bad Row,Course B,2 March 2026,P', // CSV data row 3: save fails
    'Grace Hopper,Course C,3 March 2026,P', // CSV data row 4
  ].join('\n');
  const { rows, rowNumbers } = parseBulkCsv(text, FIELDS);
  assert.deepEqual(rowNumbers, [1, 3, 4]);
  const saved = [];
  const result = await bulkFillProjects(
    template,
    rows,
    async (project) => {
      if (project.values.recipient_name === 'Bad Row') throw new Error('disk full');
      saved.push(project);
    },
    undefined,
    undefined,
    rowNumbers
  );
  assert.equal(result.created, 2);
  assert.deepEqual(result.failed, [{ row: 3, message: 'disk full' }], 'failure names CSV row 3, not compacted index 2');
  assert.deepEqual(saved.map((p) => p.row), [1, 4], 'saved projects carry their original CSV row numbers');
});

// ── corpus integration: 3-row certificate CSV → 3 projects ────

test('corpus: 3-row certificate CSV bulk-fills the real converted certificate template into 3 projects', async () => {
  const tpl = CONVERTED_CANVIX_TEMPLATES.find((t) => t.id === 'canvix-certificate-excellence');
  assert.ok(tpl, 'certificate template present');
  const fields = extractTemplateFields(tpl.layers, tpl.fields);
  const text = [
    fields.map((f) => f.key).join(','),
    'Ada Lovelace,Advanced Data Structures,14 March 2026,Dr. Grace Hopper',
    'Alan Turing,Cryptography,23 June 2026,Dr. Alan Kay',
    'Grace Hopper,Compiler Design,1 July 2026,Dr. Margaret Hamilton',
  ].join('\n');
  const { rows, errors } = parseBulkCsv(text, fields);
  assert.deepEqual(errors, []);
  assert.equal(rows.length, 3);

  const snapshot = JSON.stringify(tpl);
  const saved = [];
  const result = await bulkFillProjects(tpl, rows, async (p) => { saved.push(p); });
  assert.equal(result.created, 3);
  assert.equal(saved.length, 3);
  for (const project of saved) {
    const joined = project.pages.flatMap((pg) => pg.layers).map((l) => l.text || '').join(' ');
    assert.ok(!joined.includes('{{'), 'no markers left in filled project');
    assert.ok(!joined.includes('{{recipient_name}}'));
  }
  assert.ok(saved[0].pages.flatMap((pg) => pg.layers).some((l) => String(l.text).includes('Ada Lovelace')));
  assert.equal(JSON.stringify(tpl), snapshot, 'stored template definition unchanged');
  // fillTemplateFields is the exact primitive bulk fill delegates to:
  const direct = fillTemplateFields(tpl.layers, rows[0]);
  assert.ok(direct.some((l) => String(l.text).includes('Ada Lovelace')));
  assert.deepEqual(
    saved[0].pages[0].layers.map((l) => l.text || ''),
    direct.map((l) => l.text || '')
  );
});

// ── user-template snapshot (lib/localProjects) ────────────────

test('user-template snapshot: pages only, blob dropped, uploadId kept, blob: src stripped, input unmutated', () => {
  const state = {
    editorType: 'studio',
    pageIndex: 0,
    width: 1200,
    height: 900,
    pages: [{
      id: 'page-1', title: 'P1', background: '#ffffff',
      layers: [
        { kind: 'image', name: 'photo.png', x: 0, y: 0, w: 0.5, h: 0.5, color: '#fff', src: 'blob:http://localhost/1234', blob: new Blob(['x']), uploadId: 'up-1' },
        { kind: 'image', name: 'asset.png', x: 0, y: 0, w: 0.4, h: 0.4, color: '#fff', src: '/assets/bundled.png', uploadId: 'up-2' },
        { kind: 'text', name: 'T', x: 0, y: 0, w: 0.5, h: 0.2, color: '#111', text: 'Hello {{name}}' },
      ],
    }],
  };
  const snapshot = buildUserTemplateSnapshot('My cert', state);
  assert.equal(snapshot.editorType, 'user-template');
  assert.equal(snapshot.name, 'My cert');
  assert.equal(snapshot.width, 1200);
  assert.equal(snapshot.pages.length, 1);
  const [img1, img2, txt] = snapshot.pages[0].layers;
  assert.equal(img1.blob, undefined, 'embedded blob bytes are not copied into the template snapshot');
  assert.equal(img1.uploadId, 'up-1', 'asset kept by upload-id reference');
  assert.equal(img1.src, undefined, 'dead blob: object URL is stripped');
  assert.equal(img2.src, '/assets/bundled.png', 'durable src kept');
  assert.equal(txt.text, 'Hello {{name}}');
  // Input untouched + snapshot independent of input.
  assert.ok(state.pages[0].layers[0].blob instanceof Blob);
  snapshot.pages[0].layers[2].text = 'MUTATED';
  assert.equal(state.pages[0].layers[2].text, 'Hello {{name}}');
});

test('user-template apply: working pages clone snapshot, rehydrate uploadId layers, blob-only stays blank', () => {
  const snapshot = buildUserTemplateSnapshot('My cert', {
    editorType: 'studio', pageIndex: 0, width: 1200, height: 900,
    pages: [{
      id: 'page-1', title: 'P1', background: '#ffffff',
      layers: [
        { kind: 'image', name: 'photo.png', x: 0, y: 0, w: 0.5, h: 0.5, color: '#fff', src: 'blob:http://localhost/1234', blob: new Blob(['x']), uploadId: 'up-1' },
        { kind: 'image', name: 'asset.png', x: 0, y: 0, w: 0.4, h: 0.4, color: '#fff', src: '/assets/bundled.png', uploadId: 'up-2' },
        { kind: 'image', name: 'memory.png', x: 0, y: 0, w: 0.3, h: 0.3, color: '#fff', blob: new Blob(['y']) },
        { kind: 'text', name: 'T', x: 0, y: 0, w: 0.5, h: 0.2, color: '#111', text: 'Hello' },
      ],
    }],
  });
  const uploadBlob = new Blob(['up']);
  const pages = buildUserTemplateWorkingPages(snapshot, [
    { id: 'up-1', url: 'blob:http://localhost/uploads/1', blob: uploadBlob },
  ]);
  assert.equal(pages.length, 1);
  const [withUpload, durable, blobOnly, txt] = pages[0].layers;
  assert.equal(withUpload.src, 'blob:http://localhost/uploads/1', 'uploadId rehydrated from uploads library');
  assert.equal(withUpload.blob, uploadBlob);
  assert.equal(durable.src, '/assets/bundled.png', 'durable src kept when upload missing');
  assert.equal(blobOnly.src, undefined, 'blob-only layer has no durable source in snapshot (disclosed limitation)');
  assert.equal(blobOnly.blob, undefined, 'embedded blob bytes never entered the snapshot');
  assert.equal(txt.text, 'Hello');
  // Input unmutated + output independent.
  assert.equal(snapshot.pages[0].layers[0].src, undefined);
  pages[0].layers[3].text = 'MUTATED';
  assert.equal(snapshot.pages[0].layers[3].text, 'Hello');
  assert.throws(() => buildUserTemplateWorkingPages({ ...snapshot, pages: [] }), /no pages/i);
});

test('local project kinds: user templates are their own kind, never listed as studio or cutout', () => {
  assert.equal(matchesLocalProjectKind({ editorType: 'user-template' }, 'user-template'), true);
  assert.equal(matchesLocalProjectKind({ editorType: 'user-template' }, 'studio'), false);
  assert.equal(matchesLocalProjectKind({ editorType: 'user-template' }, 'cutout'), false);
  assert.equal(matchesLocalProjectKind({ editorType: 'studio' }, 'studio'), true);
  assert.equal(matchesLocalProjectKind({ editorType: 'studio' }, 'cutout'), false);
  assert.equal(matchesLocalProjectKind({ editorType: 'bgremove' }, 'cutout'), true);
  assert.equal(matchesLocalProjectKind(null, 'cutout'), true, 'legacy records without editorType stay cutout (previous semantics)');
  // Studio guard (final-fix2 Item 5): ?project= opens only editorType 'studio'.
  assert.equal(matchesLocalProjectKind(null, 'studio'), false);
  assert.equal(matchesLocalProjectKind({}, 'studio'), false);
  assert.equal(matchesLocalProjectKind(undefined, 'studio'), false);
  assert.equal(matchesLocalProjectKind({ editorType: 'user-template' }, undefined), true);
});
