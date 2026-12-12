import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_USER_KIT,
  getKitDisplayName,
  hasAnyKitChoice,
  normalizeUserKit,
  propagateKitBackgroundToPages,
  propagateKitFontToPages,
  propagateKitPrimaryColorToPages,
} from '../lib/yourKit.ts';

function makeTestPages() {
  return [
    {
      id: 'page-1',
      title: 'Page 1',
      background: '#ffffff',
      layers: [
        {
          id: 't-head',
          kind: 'text',
          name: 'Heading',
          x: 0.1,
          y: 0.1,
          w: 0.5,
          h: 0.1,
          color: '#111111',
          fontSize: 48,
          fontFamily: 'Inter',
          bold: true,
        },
        {
          id: 't-body',
          kind: 'text',
          name: 'Body',
          x: 0.1,
          y: 0.25,
          w: 0.5,
          h: 0.1,
          color: '#333333',
          fontSize: 18,
          fontFamily: 'Inter',
          bold: false,
        },
        {
          id: 's-rect',
          kind: 'rect',
          name: 'Box',
          x: 0.1,
          y: 0.4,
          w: 0.2,
          h: 0.2,
          color: '#0099ff',
        },
        {
          id: 'e-icon',
          kind: 'element',
          name: 'Icon',
          elementType: 'sticker',
          elementKind: 'studio-icon',
          x: 0.4,
          y: 0.4,
          w: 0.1,
          h: 0.1,
          color: '#0099ff',
        },
        {
          id: 'img-1',
          kind: 'image',
          name: 'Photo',
          x: 0.6,
          y: 0.4,
          w: 0.2,
          h: 0.2,
          color: '#ffffff',
          src: 'data:image/png;base64,AAA',
        },
      ],
    },
  ];
}

test('UserKit defaults and normalization represent empty vs customized states cleanly', () => {
  assert.equal(hasAnyKitChoice(DEFAULT_USER_KIT), false);
  assert.equal(getKitDisplayName(DEFAULT_USER_KIT), 'Your Kit');

  const renamed = normalizeUserKit({ name: '  Acme Rebrand 2026  ', primaryColor: '#0099ff', colors: ['#0099ff', 'bad', '#ff5577'] });
  assert.equal(getKitDisplayName(renamed), 'Acme Rebrand 2026');
  assert.equal(hasAnyKitChoice(renamed), true);
  assert.deepEqual(renamed.colors, ['#0099ff', '#ff5577']);
});

test('propagateKitBackgroundToPages changes only page background without modifying layers', () => {
  const pages = makeTestPages();
  const next = propagateKitBackgroundToPages(pages, 0, '#090909');
  assert.equal(next[0].background, '#090909');
  assert.deepEqual(next[0].layers, pages[0].layers);
});

test('propagateKitFontToPages shifts all text when bodyFont is unset, then splits heading vs body', () => {
  const pages = makeTestPages();
  const allShifted = propagateKitFontToPages(pages, 'heading', 'Syne', false);
  assert.equal(allShifted[0].layers[0].fontFamily, 'Syne');
  assert.equal(allShifted[0].layers[1].fontFamily, 'Syne');

  const headingOnly = propagateKitFontToPages(allShifted, 'heading', 'Playfair Display', true);
  assert.equal(headingOnly[0].layers[0].fontFamily, 'Playfair Display');
  assert.equal(headingOnly[0].layers[1].fontFamily, 'Syne');

  const bodyOnly = propagateKitFontToPages(headingOnly, 'body', 'DM Sans', true);
  assert.equal(bodyOnly[0].layers[0].fontFamily, 'Playfair Display');
  assert.equal(bodyOnly[0].layers[1].fontFamily, 'DM Sans');
});

test('propagateKitPrimaryColorToPages updates solid primitives while preserving icons, images, and text', () => {
  const pages = makeTestPages();
  const next = propagateKitPrimaryColorToPages(pages, '#22c55e', '#0099ff');
  assert.equal(next[0].layers[2].color, '#22c55e'); // rect updated
  assert.equal(next[0].layers[0].color, '#111111'); // text preserved
  assert.equal(next[0].layers[3].color, '#0099ff'); // icon preserved
  assert.equal(next[0].layers[4].color, '#ffffff'); // image preserved
});
