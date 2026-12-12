import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adaptColorForBackground,
  addTableCol,
  addTableRow,
  alignLayerToPage,
  cellKey,
  computeStudioSignature,
  createDefaultTable,
  deleteTableCol,
  deleteTableRow,
  equalizeTableSizes,
  getContrastInk,
  getGroupBounds,
  isLightBackground,
  mergeTableCells,
  moveTableCol,
  moveTableRow,
  reorderLayer,
  resizeLayerDimensions,
  resolveDynamicText,
  scaleTableLayerGeometry,
  unmergeTableCells,
} from '../lib/studioTypes.ts';

test('reorderLayer moves layers forward, backward, to front, and to back', () => {
  const layers = [
    { id: 'a', kind: 'rect', name: 'A', x: 0, y: 0, w: 0.2, h: 0.2, color: '#fff' },
    { id: 'b', kind: 'rect', name: 'B', x: 0, y: 0, w: 0.2, h: 0.2, color: '#fff' },
    { id: 'c', kind: 'rect', name: 'C', x: 0, y: 0, w: 0.2, h: 0.2, color: '#fff' },
  ];

  assert.deepEqual(reorderLayer(layers, 'a', 'forward').map((l) => l.id), ['b', 'a', 'c']);
  assert.deepEqual(reorderLayer(layers, 'c', 'backward').map((l) => l.id), ['a', 'c', 'b']);
  assert.deepEqual(reorderLayer(layers, 'a', 'front').map((l) => l.id), ['b', 'c', 'a']);
  assert.deepEqual(reorderLayer(layers, 'c', 'back').map((l) => l.id), ['c', 'a', 'b']);
});

test('alignLayerToPage snaps edges and centers accurately', () => {
  const layer = { x: 0.1, y: 0.2, w: 0.4, h: 0.2 };
  assert.deepEqual(alignLayerToPage(layer, 'top'), { x: 0.1, y: 0 });
  assert.deepEqual(alignLayerToPage(layer, 'left'), { x: 0, y: 0.2 });
  assert.deepEqual(alignLayerToPage(layer, 'bottom'), { x: 0.1, y: 0.8 });
  assert.deepEqual(alignLayerToPage(layer, 'right'), { x: 0.6, y: 0.2 });
  assert.deepEqual(alignLayerToPage(layer, 'center'), { x: 0.3, y: 0.2 });
  assert.deepEqual(alignLayerToPage(layer, 'middle'), { x: 0.1, y: 0.4 });
});

test('resizeLayerDimensions maintains aspect ratio when locked', () => {
  const layer = { w: 0.5, h: 0.25 };
  const locked = resizeLayerDimensions(layer, 250, null, 1000, 1000, true);
  assert.equal(locked.w, 0.25);
  assert.equal(locked.h, 0.125);

  const unlocked = resizeLayerDimensions(layer, 250, null, 1000, 1000, false);
  assert.equal(unlocked.w, 0.25);
  assert.equal(unlocked.h, 0.25);
});

test('resolveDynamicText resolves page numbers and uppercase', () => {
  assert.equal(resolveDynamicText({ text: '', dynamicToken: 'page-number' }, 1, 4), '2');
  assert.equal(resolveDynamicText({ text: '', dynamicToken: 'page-of-total', uppercase: true }, 1, 4), 'PAGE 2 OF 4');
  assert.equal(resolveDynamicText({ text: 'Slide {{page}}/{{total_pages}}' }, 2, 5), 'Slide 3/5');
});

test('computeStudioSignature ignores ephemeral blob URLs and detects content changes', () => {
  const baseState = {
    editorType: 'studio',
    width: 1080,
    height: 1080,
    pageIndex: 0,
    pages: [
      {
        id: 'p1',
        background: '#090909',
        layers: [
          {
            id: 'img1',
            kind: 'image',
            name: 'photo.png',
            x: 0.1,
            y: 0.1,
            w: 0.5,
            h: 0.5,
            color: '#ffffff',
            src: 'blob:http://localhost/1111',
          },
        ],
      },
    ],
    comments: [],
  };

  const sameContentNewBlobUrl = {
    ...baseState,
    pages: [
      {
        ...baseState.pages[0],
        layers: [{ ...baseState.pages[0].layers[0], src: 'blob:http://localhost/2222' }],
      },
    ],
  };

  assert.equal(
    computeStudioSignature('My Design', baseState),
    computeStudioSignature('My Design', sameContentNewBlobUrl)
  );
  assert.notEqual(
    computeStudioSignature('My Design', baseState),
    computeStudioSignature('Renamed Design', baseState)
  );
});

test('contrast helpers pick dark ink for white canvas and light ink for dark canvas', () => {
  assert.equal(isLightBackground('#ffffff'), true);
  assert.equal(isLightBackground('#090909'), false);
  assert.equal(getContrastInk('#ffffff'), '#090909');
  assert.equal(getContrastInk('#090909'), '#ffffff');
  assert.equal(adaptColorForBackground('#FFFFFF', '#ffffff'), '#090909');
  assert.equal(adaptColorForBackground('#000000', '#090909'), '#ffffff');
  assert.equal(adaptColorForBackground('#0099ff', '#ffffff'), '#0099ff');
});

test('getGroupBounds computes unified bounding box for grouped layers', () => {
  const bounds = getGroupBounds([
    { x: 0.1, y: 0.2, w: 0.4, h: 0.15 },
    { x: 0.25, y: 0.35, w: 0.5, h: 0.25 },
  ]);
  assert.ok(bounds);
  assert.equal(Math.round(bounds.x * 100), 10);
  assert.equal(Math.round(bounds.y * 100), 20);
  assert.equal(Math.round(bounds.w * 100), 65);
  assert.equal(Math.round(bounds.h * 100), 40);
});

test('table mutations add, delete, move, merge, unmerge, and equalize cells', () => {
  let table = createDefaultTable(3, 3, '#1f2937', '#090909');
  table.cells[cellKey(0, 0)] = { text: 'A' };
  table.cells[cellKey(0, 1)] = { text: 'B' };

  table = addTableRow(table, 2);
  assert.equal(table.rows, 4);
  table = deleteTableRow(table, 3);
  assert.equal(table.rows, 3);

  table = addTableCol(table, 2);
  assert.equal(table.cols, 4);
  table = deleteTableCol(table, 3);
  assert.equal(table.cols, 3);

  table = moveTableCol(table, 0, 1);
  assert.equal(table.cells[cellKey(0, 0)].text, 'B');
  assert.equal(table.cells[cellKey(0, 1)].text, 'A');

  table = moveTableRow(table, 0, 1);
  assert.equal(table.cells[cellKey(1, 0)].text, 'B');

  table = mergeTableCells(table, 1, 0, 1, 1);
  assert.equal(table.cells[cellKey(1, 0)].colSpan, 2);
  assert.equal(table.cells[cellKey(1, 0)].text, 'B A');
  assert.equal(table.cells[cellKey(1, 1)].mergedInto, '1:0');

  table = unmergeTableCells(table, 1, 0);
  assert.equal(table.cells[cellKey(1, 0)].colSpan, 1);
  assert.equal(table.cells[cellKey(1, 1)].mergedInto, undefined);

  table = equalizeTableSizes(table, 'both');
  assert.equal(table.colWidths.length, 3);
  assert.equal(table.rowHeights.length, 3);
});

test('scaleTableLayerGeometry grows and shrinks outward while preserving existing cell size', () => {
  // Uniform 5x4 table of size (0.4, 0.5) adding 1 row -> height grows by +20% (to 0.6), each row stays 0.1
  const grownRow = scaleTableLayerGeometry(0.4, 0.5, 5, 4, 6, 4);
  assert.equal(grownRow.w, 0.4);
  assert.equal(grownRow.h, 0.6);

  // Uniform 5x4 table adding 1 column -> width grows by +25% (to 0.5), each col stays 0.1
  const grownCol = scaleTableLayerGeometry(0.4, 0.5, 5, 4, 5, 5);
  assert.equal(grownCol.w, 0.5);
  assert.equal(grownCol.h, 0.5);

  // Deleting row from 6x4 back to 5x4 returns to original exact height
  const shrunkRow = scaleTableLayerGeometry(0.4, 0.6, 6, 4, 5, 4);
  assert.equal(shrunkRow.w, 0.4);
  assert.equal(shrunkRow.h, 0.5);

  // Non-uniform row heights preserve unchanged row pixel sizes when explicit rowScale is passed
  let custom = createDefaultTable(2, 2);
  custom = { ...custom, rowHeights: [0.6, 0.4] };
  const added = addTableRow(custom, 1);
  const exact = scaleTableLayerGeometry(0.4, 0.2, 2, 2, 3, 2, 1 + 0.4, undefined);
  assert.equal(exact.h, 0.28);
  assert.ok(Math.abs(exact.h * added.rowHeights[0] - 0.12) < 1e-6);
  assert.ok(Math.abs(exact.h * added.rowHeights[1] - 0.08) < 1e-6);
});
