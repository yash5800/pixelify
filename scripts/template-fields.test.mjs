// Task 6 (Canvix+Doory port, Wave 1): smart template fields.
// Pure extraction/fill over StudioLayer-shaped drafts:
//   extractTemplateFields — ordered, deduped {{key}} scan (text + table cells)
//   fillTemplateFields    — deep-cloned copy with markers substituted; the
//                           template definition is never mutated (purity).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractTemplateFields,
  fillTemplateFields,
  shouldDeferDeepLinkStarterPages,
} from '../lib/templateFields.ts';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONVERTED_CANVIX_TEMPLATES } from '../Real_Assests/templates/convertedCanvixTemplates.ts';
import { convertCanvixTemplate } from './convert-canvix-templates.mjs';

const layer = (extra = {}) => ({
  kind: 'text', name: 'Layer', x: 0, y: 0, w: 0.5, h: 0.2,
  color: '#111111', text: '', ...extra,
});

const tableLayer = (cells) => layer({
  kind: 'table',
  text: undefined,
  table: {
    rows: 1, cols: Object.keys(cells).length, colWidths: [1], rowHeights: [1],
    borderColor: '#111111', borderWidth: 1, borderPreset: 'all',
    tableSpacing: 0, cellSpacing: 4, defaultBgColor: 'transparent',
    cells,
  },
});

const deepFreeze = (value) => {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
};

test('extract: repeated {{name}} across layers dedupes, order-stable by first sighting', () => {
  const layers = [
    layer({ name: 'A', text: 'Hello {{name}}, welcome' }),
    layer({ name: 'B', text: '{{date}} · thanks {{name}} again' }),
  ];
  assert.deepEqual(extractTemplateFields(layers), [
    { key: 'name', label: 'Name' },
    { key: 'date', label: 'Date' },
  ]);
});

test('extract: key-derived labels when no declared fields (Recipient name etc.)', () => {
  const layers = [layer({ text: '{{recipient_name}} {{full_name}} {{invoice_no}} {{due_date}}' })];
  assert.deepEqual(
    extractTemplateFields(layers).map((f) => f.label),
    ['Recipient name', 'Full name', 'Invoice no', 'Due date'],
  );
});

test('extract: declared fields supply label/example and author order; absent declared keys excluded', () => {
  const layers = [layer({ text: '{{date}} for {{recipient_name}}' })];
  const declared = [
    { key: 'recipient_name', label: 'Recipient name', example: 'Ada Lovelace' },
    { key: 'date', label: 'Ceremony date', example: '14 March 2026' },
    { key: 'not_in_layers', label: 'Ghost', example: 'boo' },
  ];
  assert.deepEqual(extractTemplateFields(layers, declared), [
    { key: 'recipient_name', label: 'Recipient name', example: 'Ada Lovelace' },
    { key: 'date', label: 'Ceremony date', example: '14 March 2026' },
  ]);
});

test('extract: undeclared scanned keys append after declared-present keys in scan order', () => {
  const layers = [layer({ text: '{{extra_key}} {{date}}' })];
  const declared = [{ key: 'date', label: 'Date' }];
  assert.deepEqual(extractTemplateFields(layers, declared), [
    { key: 'date', label: 'Date' },
    { key: 'extra_key', label: 'Extra key' },
  ]);
});

test('extract: scans table cell strings as well as text', () => {
  const layers = [tableLayer({
    '0:0': { text: 'Due {{due_date}}' },
    '0:1': { text: '{{amount}} owed by {{client_name}}' },
  })];
  assert.deepEqual(
    extractTemplateFields(layers).map((f) => f.key),
    ['due_date', 'amount', 'client_name'],
  );
});

test('extract: dynamic page tokens are not smart fields', () => {
  const layers = [layer({ text: 'Page {{page}} of {{total_pages}} ({{page_of_total}}) for {{name}}' })];
  assert.deepEqual(extractTemplateFields(layers).map((f) => f.key), ['name']);
});

test('fill: repeated keys replaced everywhere — two layers, grouped layer, table cell', () => {
  const layers = [
    layer({ name: 'A', text: 'Hello {{name}}' }),
    layer({ name: 'B', text: '{{name}} and {{name}} again' }),
    layer({ name: 'C', groupId: 'grp-1', text: 'Grouped {{name}}' }),
    tableLayer({ '0:0': { text: 'Signed: {{name}}' } }),
  ];
  const out = fillTemplateFields(layers, { name: 'Ada Lovelace' });
  assert.equal(out[0].text, 'Hello Ada Lovelace');
  assert.equal(out[1].text, 'Ada Lovelace and Ada Lovelace again');
  assert.equal(out[2].text, 'Grouped Ada Lovelace');
  assert.equal(out[2].groupId, 'grp-1');
  assert.equal(out[3].table.cells['0:0'].text, 'Signed: Ada Lovelace');
});

test('fill: unknown key left visible; missing/undefined value leaves marker', () => {
  const layers = [layer({ text: '{{name}} on {{date}} with {{mystery_key}}' })];
  const out = fillTemplateFields(layers, { name: 'Ada', date: undefined });
  assert.equal(out[0].text, 'Ada on {{date}} with {{mystery_key}}');
  const untouched = fillTemplateFields(layers, {});
  assert.equal(untouched[0].text, '{{name}} on {{date}} with {{mystery_key}}');
});

test('fill: empty-string value replaces; reserved dynamic tokens never substituted', () => {
  const layers = [layer({ text: 'Hi{{name}} — page {{page}}' })];
  const out = fillTemplateFields(layers, { name: '', page: '3' });
  assert.equal(out[0].text, 'Hi — page {{page}}');
});

test('fill: whitespace-padded markers are recognised and replaced whole', () => {
  const layers = [layer({ text: 'Hello {{ recipient_name }}!' })];
  assert.deepEqual(extractTemplateFields(layers).map((f) => f.key), ['recipient_name']);
  assert.equal(fillTemplateFields(layers, { recipient_name: 'Ada' })[0].text, 'Hello Ada!');
});

test('pure: deep-frozen input unmutated; outputs independent deep copies', () => {
  const layers = [
    layer({
      name: 'A', text: 'Hello {{name}}',
      table: {
        rows: 1, cols: 1, colWidths: [1], rowHeights: [1],
        borderColor: '#111111', borderWidth: 1, borderPreset: 'all',
        tableSpacing: 0, cellSpacing: 4, defaultBgColor: 'transparent',
        cells: { '0:0': { text: 'By {{name}}', fontFamily: 'Inter' } },
      },
    }),
    layer({ name: 'R', kind: 'rect', text: undefined, color: '#FF0000' }),
  ];
  const snapshot = JSON.stringify(layers);
  const frozen = deepFreeze(structuredClone(layers));
  const out = fillTemplateFields(frozen, { name: 'Ada' });
  assert.equal(JSON.stringify(frozen), snapshot, 'frozen input contents unchanged');
  assert.notEqual(out, frozen);
  out.forEach((l, i) => assert.notEqual(l, frozen[i], `layer ${i} is a copy`));
  assert.notEqual(out[0].table, frozen[0].table);
  assert.notEqual(out[0].table.cells['0:0'], frozen[0].table.cells['0:0']);
  // Mutating the filled copy must not leak back into the template layers.
  out[0].table.cells['0:0'].text = 'MUT';
  out[0].table.colWidths[0] = 9;
  assert.equal(JSON.stringify(frozen), snapshot, 'input unchanged after output mutation');
  assert.equal(out[1].color, '#FF0000', 'non-text layers pass through (cloned)');
});

test('extract is read-only on frozen input and tolerates empty layer lists', () => {
  assert.deepEqual(extractTemplateFields([]), []);
  assert.deepEqual(fillTemplateFields([], { name: 'Ada' }), []);
  const frozen = deepFreeze([layer({ text: '{{name}}' })]);
  assert.deepEqual(extractTemplateFields(frozen).map((f) => f.key), ['name']);
});

test('corpus: converted certificate carries declared fields and fills cleanly', () => {
  const tpl = CONVERTED_CANVIX_TEMPLATES.find((t) => t.id === 'canvix-certificate-excellence');
  assert.ok(tpl, 'certificate template present in converted corpus');
  const fields = extractTemplateFields(tpl.layers, tpl.fields);
  assert.deepEqual(fields.map((f) => f.key), [
    'recipient_name', 'course_name', 'date', 'presenter_name',
  ]);
  assert.equal(fields[0].label, 'Recipient name');
  assert.equal(fields[0].example, 'Ada Lovelace');

  const values = {
    recipient_name: 'Ada Lovelace',
    course_name: 'Advanced Data Structures',
    date: '14 March 2026',
    presenter_name: 'Dr. Grace Hopper',
  };
  const layersSnap = JSON.stringify(tpl.layers);
  const filled = fillTemplateFields(tpl.layers, values);
  for (const l of filled) {
    if (l.text) assert.ok(!l.text.includes('{{'), `marker left in: ${l.text}`);
  }
  assert.equal(JSON.stringify(tpl.layers), layersSnap, 'stored template never written back');
});

test('corpus: all 12 smart source templates (and only they, modulo variants) carry fields metadata', () => {
  const withFields = CONVERTED_CANVIX_TEMPLATES.filter((t) => t.fields?.length);
  assert.equal(withFields.length, 12);
  for (const t of withFields) {
    const keys = extractTemplateFields(t.layers, t.fields).map((f) => f.key);
    assert.deepEqual(keys, t.fields.map((f) => f.key), `${t.id}: declared keys match layer markers`);
  }
});

// ── Item 6: deep-link starter-page deferral ───────────────────
// A ?template=<smart> deep link must not build starter pages carrying
// raw {{markers}} before the fill dialog opens: cancelling would leave
// markers in a savable/exportable design. The editor defers starter
// construction (blank page) until fill values are confirmed.
test('deep-link deferral: smart templates defer, plain/doc/null templates do not', () => {
  const smart = { layers: [layer({ text: 'Hi {{name}}' })] };
  const smartAdditional = {
    layers: [layer({ text: 'plain' })],
    additionalPages: [{ layers: [layer({ text: 'Dear {{name}}' })] }],
  };
  const plain = { layers: [layer({ text: 'Hello there' })] };
  const docSmart = { docContent: { bodyHtml: '<p>x</p>' }, layers: [layer({ text: 'Hi {{name}}' })] };
  const reservedOnly = { layers: [layer({ text: 'Page {{page}} of {{total_pages}}' })] };
  assert.equal(shouldDeferDeepLinkStarterPages(smart), true);
  assert.equal(shouldDeferDeepLinkStarterPages(smartAdditional), true, 'markers on later pages also defer');
  assert.equal(shouldDeferDeepLinkStarterPages(plain), false);
  assert.equal(shouldDeferDeepLinkStarterPages(docSmart), false, 'doc templates apply via docContent, not markers');
  assert.equal(shouldDeferDeepLinkStarterPages(reservedOnly), false, 'reserved dynamic tokens are not fill fields');
  assert.equal(shouldDeferDeepLinkStarterPages(null), false);
  assert.equal(shouldDeferDeepLinkStarterPages(undefined), false);
});

test('deep-link deferral wiring is pinned in StudioEditor (initial pages + cancel discards)', () => {
  const editor = readFileSync(
    resolve(dirname(fileURLToPath(import.meta.url)), '../components/StudioEditor.tsx'),
    'utf8'
  );
  assert.match(editor, /shouldDeferDeepLinkStarterPages\(/, 'initial pages consult the deferral helper');
  assert.match(editor, /fromDeepLink/, 'deep-link fill pendings are flagged');
  assert.match(editor, /pending\.fromDeepLink[\s\S]{0,400}buildStarterPage\(null/, 'cancel on a deep-link fill discards starter pages to blank');
});

test('converter pass-through: declared fields survive conversion; absent stays absent', () => {
  const base = {
    slug: 'demo-cert', name: 'Demo Cert', width: 100, height: 100,
    pages: [{ background: { type: 'solid', color: '#FFFFFF' }, elements: [] }],
  };
  const withFields = convertCanvixTemplate({
    ...base,
    fields: [
      { key: 'recipient_name', label: 'Recipient name', example: 'Ada' },
      { key: 'date', label: 'Date' },
      { label: 'keyless entries are dropped' },
      { key: 42, label: 'non-string keys are dropped' },
    ],
  });
  assert.deepEqual(withFields.fields, [
    { key: 'recipient_name', label: 'Recipient name', example: 'Ada' },
    { key: 'date', label: 'Date' },
  ]);
  assert.equal(convertCanvixTemplate(base).fields, undefined);
});
