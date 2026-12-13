// Task 16 (Wave 4): IndexedDB v3 — pure migration / prune / org-filter
// logic extracted from lib/localProjects. Review Focus #1: a v2 record
// migrates to v3 with organisation defaults while its state (layers)
// stays byte-identical, so existing projects open/render unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  migrateProjectRecord,
  pruneVersions,
  unfileProjectsFromFolder,
  matchesProjectOrgFilter,
  isTrashExpired,
  TRASH_RETENTION_MS,
  estimateVersionBytes,
  versionByteSize,
  selectAutoVersionsToPruneForBytes,
  resolveVersionState,
  VERSION_BYTE_CAP,
} from '../lib/localProjects.ts';

const v2Record = (extra = {}) => ({
  id: 'p1',
  name: 'Launch poster',
  sourceName: 'launch.png',
  updatedAt: 1700000000000,
  hasResult: true,
  signature: 'sig-1',
  width: 1080,
  height: 1080,
  pageCount: 2,
  layerCount: 3,
  state: {
    editorType: 'studio',
    pages: [
      {
        id: 'page-1',
        title: 'Cover',
        background: '#ffffff',
        layers: [
          { id: 'l1', kind: 'text', name: 'Headline', x: 0.1, y: 0.2, w: 0.8, h: 0.1, color: '#111111', text: 'SALE', fontSize: 64 },
          { id: 'l2', kind: 'rect', name: 'Panel', x: 0, y: 0.5, w: 1, h: 0.5, color: '#0099ff' },
        ],
      },
      {
        id: 'page-2',
        title: 'Back',
        background: '#000000',
        layers: [{ id: 'l3', kind: 'image', name: 'Photo', x: 0.25, y: 0.25, w: 0.5, h: 0.5, color: '#ffffff', src: 'data:image/png;base64,AAAA' }],
      },
    ],
    pageIndex: 1,
    width: 1080,
    height: 1080,
    comments: [{ id: 'c1', text: 'fix kerning', resolved: false }],
  },
  ...extra,
});

test('v2 record gains v3 defaults, layers byte-identical, input unmutated', () => {
  const rec = v2Record();
  const stateJsonBefore = JSON.stringify(rec.state);
  const migrated = migrateProjectRecord(rec);
  assert.equal(migrated.folderId, null);
  assert.equal(migrated.starred, false);
  assert.equal(migrated.trashedAt, null);
  // Review Focus #1: payload state is untouched, byte for byte.
  assert.equal(JSON.stringify(migrated.state), stateJsonBefore);
  assert.deepEqual(migrated.state, rec.state);
  assert.equal(migrated.id, 'p1');
  assert.equal(migrated.name, 'Launch poster');
  assert.equal(rec.folderId, undefined);
  assert.equal(rec.starred, undefined);
  assert.equal(rec.trashedAt, undefined);
});

test('migrateProjectRecord preserves existing org fields and is idempotent', () => {
  const rec = v2Record({ folderId: 'folder-a', starred: true, trashedAt: 1700000001000 });
  const migrated = migrateProjectRecord(rec);
  assert.equal(migrated.folderId, 'folder-a');
  assert.equal(migrated.starred, true);
  assert.equal(migrated.trashedAt, 1700000001000);
  assert.deepEqual(migrateProjectRecord(migrated), migrated);
  // Explicit nulls stay nulls (already-migrated records round-trip).
  const nulled = migrateProjectRecord(v2Record({ folderId: null, starred: false, trashedAt: null }));
  assert.equal(nulled.folderId, null);
  assert.equal(nulled.starred, false);
  assert.equal(nulled.trashedAt, null);
});

const version = (n, extra = {}) => ({
  id: `v${n}`,
  projectId: 'p1',
  label: `snapshot ${n}`,
  stateJson: '{}',
  createdAt: n * 1000,
  manual: false,
  ...extra,
});

test('pruneVersions caps at 30 total, newest autos kept, manuals always preserved', () => {
  const autos = Array.from({ length: 35 }, (_, i) => version(i + 1));
  const manuals = [version(101, { manual: true }), version(102, { manual: true }), version(103, { manual: true })];
  // Manuals are the oldest entries — they must survive over newer autos.
  const all = [
    version(0, { manual: true, createdAt: 1 }),
    ...autos,
    version(201, { manual: true }), version(202, { manual: true }),
  ];
  const kept = pruneVersions(all);
  assert.equal(kept.length, 30);
  for (const m of all.filter((v) => v.manual)) {
    assert.ok(kept.some((k) => k.id === m.id), `manual ${m.id} preserved`);
  }
  // Autos kept are the newest ones (createdAt descending order).
  const keptAutos = kept.filter((v) => !v.manual);
  assert.equal(keptAutos.length, 27);
  assert.equal(Math.max(...keptAutos.map((v) => v.createdAt)), 35000);
  assert.ok(!kept.some((k) => k.createdAt <= 8000 && !k.manual), 'oldest autos pruned');
  // Input untouched.
  assert.equal(all.length, 38);
});

test('pruneVersions under cap returns everything; custom cap honoured', () => {
  const few = [version(1), version(2, { manual: true }), version(3)];
  assert.equal(pruneVersions(few).length, 3);
  assert.equal(pruneVersions(few, 2).length, 2);
  assert.ok(pruneVersions(few, 2).some((v) => v.manual));
  // Manuals alone over cap: all manuals kept (manual preservation is absolute).
  const manyManuals = Array.from({ length: 5 }, (_, i) => version(i + 1, { manual: true }));
  assert.equal(pruneVersions(manyManuals, 3).length, 5);
});

// --- Final-fix Item 4: object snapshots, byte estimate + byte-cap prune ---
const sizedVersion = (n, bytes, extra = {}) => ({
  id: `sv${n}`,
  projectId: 'p1',
  label: `sized ${n}`,
  createdAt: n * 1000,
  manual: false,
  bytes,
  ...extra,
});

test('estimateVersionBytes counts strings, nested data URLs and Blob sizes', () => {
  assert.equal(estimateVersionBytes('abc'), 3);
  assert.equal(estimateVersionBytes(42), 2);
  assert.equal(estimateVersionBytes(null), 4);
  assert.equal(estimateVersionBytes(undefined), 0);
  const dataUrl = `data:image/png;base64,${'A'.repeat(100)}`;
  const state = { pages: [{ layers: [{ src: dataUrl, blob: new Blob(['12345']) }] }] };
  const est = estimateVersionBytes(state);
  assert.ok(est >= dataUrl.length + 5, `data URL + blob counted (got ${est})`);
  assert.ok(est < dataUrl.length + 500, `estimate stays tight (got ${est})`);
  // Stored byte size wins when present; legacy strings fall back to estimate.
  assert.equal(versionByteSize(sizedVersion(1, 777)), 777);
  assert.equal(versionByteSize({ ...sizedVersion(2, 0), bytes: undefined, stateJson: 'abcd' }), 4);
  assert.ok(VERSION_BYTE_CAP > 0, 'byte cap documented positive');
});

test('byte-cap prune drops oldest autos only, never manuals, until under cap', () => {
  const versions = [
    sizedVersion(1, 100), // oldest auto
    sizedVersion(2, 100),
    sizedVersion(3, 100),
    sizedVersion(4, 100, { manual: true, createdAt: 500 }),
  ];
  // Total 400; incoming 100, cap 300 -> prune 2 oldest autos (100,200) only.
  const prune = selectAutoVersionsToPruneForBytes(versions, 100, 300);
  assert.deepEqual(prune.map((v) => v.id), ['sv1', 'sv2']);
  // Under cap: nothing pruned.
  assert.deepEqual(selectAutoVersionsToPruneForBytes(versions, 0, 1000), []);
  // Manuals alone over cap: autos pruned, manual kept, selection stops there.
  const prune2 = selectAutoVersionsToPruneForBytes(versions, 500, 300);
  assert.deepEqual(prune2.map((v) => v.id), ['sv1', 'sv2', 'sv3']);
  assert.ok(!prune2.some((v) => v.manual));
  // Input untouched.
  assert.equal(versions.length, 4);
});

test('resolveVersionState round-trips object snapshots and legacy strings defensively', () => {
  const objectState = {
    editorType: 'studio',
    pages: [{ id: 'pg', title: 'Cover', background: '#fff', layers: [{ id: 'l', kind: 'image', name: 'Photo', x: 0, y: 0, w: 1, h: 1, color: '#fff', src: 'data:image/png;base64,AAAA' }] }],
    pageIndex: 0,
    width: 1080,
    height: 1080,
    comments: [],
  };
  const fromObject = resolveVersionState({ id: 'v', projectId: 'p1', label: 'x', createdAt: 1, manual: true, state: objectState });
  assert.deepEqual(fromObject, objectState);
  assert.notEqual(fromObject, objectState, 'clone, not alias');
  const legacyPortable = JSON.stringify({ schema: 'pixelify.studio.project.v1', name: 'Old', state: objectState });
  assert.deepEqual(resolveVersionState({ id: 'v', projectId: 'p1', label: 'x', createdAt: 1, manual: false, stateJson: legacyPortable }), objectState);
  assert.deepEqual(resolveVersionState({ id: 'v', projectId: 'p1', label: 'x', createdAt: 1, manual: false, stateJson: JSON.stringify(objectState) }), objectState);
  assert.equal(resolveVersionState({ id: 'v', projectId: 'p1', label: 'x', createdAt: 1, manual: false, stateJson: 'not json' }), null);
  assert.equal(resolveVersionState({ id: 'v', projectId: 'p1', label: 'x', createdAt: 1, manual: false }), null);
});

test('deleteFolder pure semantics: projects unfiled to null, never deleted', () => {
  const records = [
    v2Record({ id: 'a', folderId: 'folder-1' }),
    v2Record({ id: 'b', folderId: 'folder-1', starred: true }),
    v2Record({ id: 'c', folderId: 'folder-2' }),
    v2Record({ id: 'd' }),
  ];
  const after = unfileProjectsFromFolder(records, 'folder-1');
  assert.equal(after.length, 4, 'no project removed');
  assert.equal(after.find((r) => r.id === 'a').folderId, null);
  assert.equal(after.find((r) => r.id === 'b').folderId, null);
  assert.equal(after.find((r) => r.id === 'b').starred, true, 'other fields preserved');
  assert.equal(after.find((r) => r.id === 'c').folderId, 'folder-2');
  assert.equal(after.find((r) => r.id === 'd').folderId, null);
  // Inputs not mutated.
  assert.equal(records[0].folderId, 'folder-1');
  // Layers still byte-identical after unfiling.
  assert.equal(JSON.stringify(after[0].state), JSON.stringify(records[0].state));
});

test('org filter: default excludes trash, starredOnly and folder filters apply', () => {
  const live = migrateProjectRecord(v2Record({ id: 'live', starred: true, folderId: 'f1' }));
  const unfiled = migrateProjectRecord(v2Record({ id: 'unfiled' }));
  const trashed = migrateProjectRecord(v2Record({ id: 'gone', trashedAt: 1700000002000, starred: true }));
  assert.equal(matchesProjectOrgFilter(live, undefined), true);
  assert.equal(matchesProjectOrgFilter(trashed, undefined), false, 'trashed hidden by default');
  assert.equal(matchesProjectOrgFilter(trashed, { trashedOnly: true }), true);
  assert.equal(matchesProjectOrgFilter(live, { trashedOnly: true }), false);
  assert.equal(matchesProjectOrgFilter(trashed, { includeTrashed: true }), true);
  assert.equal(matchesProjectOrgFilter(live, { starredOnly: true }), true);
  assert.equal(matchesProjectOrgFilter(unfiled, { starredOnly: true }), false);
  assert.equal(matchesProjectOrgFilter(live, { folderId: 'f1' }), true);
  assert.equal(matchesProjectOrgFilter(live, { folderId: 'f2' }), false);
  assert.equal(matchesProjectOrgFilter(unfiled, { folderId: null }), true);
  assert.equal(matchesProjectOrgFilter(live, { folderId: null }), false);
  assert.equal(matchesProjectOrgFilter(trashed, { folderId: 'f1', trashedOnly: true }), false);
});

test('trash retention: expired at >= 30 days, null never expires', () => {
  const now = 1700000000000;
  assert.equal(TRASH_RETENTION_MS, 30 * 24 * 60 * 60 * 1000);
  assert.equal(isTrashExpired(null, now), false);
  assert.equal(isTrashExpired(undefined, now), false);
  assert.equal(isTrashExpired(now - TRASH_RETENTION_MS + 1000, now), false);
  assert.equal(isTrashExpired(now - TRASH_RETENTION_MS, now), true);
  assert.equal(isTrashExpired(now - TRASH_RETENTION_MS - 1, now), true);
});
