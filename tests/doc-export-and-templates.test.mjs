import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  countDocWordsAndChars,
  exportDocToDocx,
  exportDocToHtml,
  exportDocToMarkdown,
  exportDocToPdf,
  extractDocBlocks,
  extractDocOutline,
} from '../lib/docExporter.ts';
import { DEFAULT_STUDIO_DOC_CONTENT } from '../lib/studioTypes.ts';
import { DOC_TEMPLATES } from '../Real_Assests/templates/docTemplates.ts';
import { MOTION_TEMPLATES } from '../Real_Assests/templates/motionTemplates.ts';
import { PLATFORM_TEMPLATES } from '../Real_Assests/templates/platformTemplates.ts';
import {
  getTemplateAspectRatio,
  matchesTemplateSearchTag,
  STUDIO_TEMPLATES,
  TEMPLATE_SEARCH_FILTER_OPTIONS,
} from '../Real_Assests/templates/studioTemplates.ts';
import { loadAnimatedIconCatalog } from '../lib/animatedIcons.ts';

const SAMPLE_DOC = {
  ...DEFAULT_STUDIO_DOC_CONTENT,
  headerText: 'Acme Quarterly Report',
  footerText: 'Confidential — Page {{page}} of {{total_pages}}',
  showHeader: true,
  showFooter: true,
  bodyHtml: [
    '<h1>Executive Summary</h1>',
    '<p>Revenue grew <strong>28%</strong> year over year across <em>all</em> core regions.</p>',
    '<h2>Key Highlights</h2>',
    '<ul><li>Launched self-serve workspace</li><li>Reduced export latency</li></ul>',
    '<ul data-type="taskList"><li data-checked="true">Ship Tiptap Doc Engine</li><li data-checked="false">Publish Q4 roadmap</li></ul>',
    '<table><tr><th>Metric</th><th>Value</th></tr><tr><td>ARR</td><td>\$4.2M</td></tr></table>',
    '<h3>Closing Notes</h3>',
    '<p>All teams remain aligned on Q4 milestones.</p>',
  ].join(''),
};

test('extractDocBlocks, extractDocOutline, and countDocWordsAndChars parse rich doc content', () => {
  const blocks = extractDocBlocks(SAMPLE_DOC);
  assert.ok(blocks.some((b) => b.kind === 'heading' && b.level === 1));
  assert.ok(blocks.some((b) => b.kind === 'bulletList'));
  assert.ok(blocks.some((b) => b.kind === 'taskList'));
  assert.ok(blocks.some((b) => b.kind === 'table'));

  const outline = extractDocOutline(SAMPLE_DOC);
  assert.equal(outline.length, 3);
  assert.deepEqual(
    outline.map((o) => ({ level: o.level, text: o.text })),
    [
      { level: 1, text: 'Executive Summary' },
      { level: 2, text: 'Key Highlights' },
      { level: 3, text: 'Closing Notes' },
    ]
  );

  const counts = countDocWordsAndChars(SAMPLE_DOC);
  assert.ok(counts.words >= 25, `Expected >= 25 words, got ${counts.words}`);
  assert.ok(counts.chars >= 150, `Expected >= 150 chars, got ${counts.chars}`);
});

test('exportDocToDocx produces a valid OOXML .docx archive with PK zip signature', async () => {
  const blob = await exportDocToDocx(SAMPLE_DOC, 'Quarterly Report');
  assert.equal(
    blob.type,
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  );
  const bytes = new Uint8Array(await blob.arrayBuffer());
  assert.ok(bytes.length > 1500, `Unexpectedly small DOCX blob: ${bytes.length} bytes`);
  assert.equal(bytes[0], 0x50, 'DOCX must start with P');
  assert.equal(bytes[1], 0x4b, 'DOCX must start with PK zip header');
});

test('exportDocToPdf produces a valid %PDF- document', async () => {
  const blob = await exportDocToPdf(SAMPLE_DOC, 'Quarterly Report');
  assert.equal(blob.type, 'application/pdf');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  assert.ok(bytes.length > 500, `Unexpectedly small PDF blob: ${bytes.length} bytes`);
  const header = new TextDecoder().decode(bytes.slice(0, 5));
  assert.equal(header, '%PDF-');
});

test('exportDocToMarkdown and exportDocToHtml preserve document headings and structure', async () => {
  const mdBlob = exportDocToMarkdown(SAMPLE_DOC, 'Quarterly Report');
  const mdText = await mdBlob.text();
  assert.ok(mdText.includes('# Executive Summary'));
  assert.ok(mdText.includes('## Key Highlights'));
  assert.ok(mdText.includes('**28%**'));

  const htmlBlob = exportDocToHtml(SAMPLE_DOC, 'Quarterly Report');
  const htmlText = await htmlBlob.text();
  assert.ok(htmlText.toLowerCase().includes('<!doctype html>'));
  assert.ok(htmlText.includes('Executive Summary'));
  assert.ok(htmlText.includes('Acme Quarterly Report'));
});

test('DOC_TEMPLATES, PLATFORM_TEMPLATES, and STUDIO_TEMPLATES cover every platform with valid local assets', () => {
  assert.ok(DOC_TEMPLATES.length >= 6, 'Expected at least 6 Doc templates');
  assert.ok(PLATFORM_TEMPLATES.length >= 12, 'Expected platform templates');

  const ids = new Set();
  for (const tpl of STUDIO_TEMPLATES) {
    assert.ok(!ids.has(tpl.id), `Duplicate template id: ${tpl.id}`);
    ids.add(tpl.id);

    for (const layer of tpl.layers) {
      const ref = layer.imageDataUrl || layer.src;
      if (ref && ref.startsWith('/template-assets/')) {
        const diskPath = resolve(process.cwd(), 'public', ref.slice(1));
        assert.ok(existsSync(diskPath), `Missing local template asset on disk: ${ref}`);
      }
    }
  }

  for (const docTpl of DOC_TEMPLATES) {
    assert.ok(docTpl.docContent, `Doc template ${docTpl.id} must define docContent`);
    assert.ok(docTpl.platforms?.includes('docs'), `Doc template ${docTpl.id} must target docs platform`);
  }

  const requiredPlatforms = [
    'instagram',
    'youtube',
    'facebook',
    'whatsapp',
    'x',
    'pinterest',
    'linkedin',
    'presentation',
    'resume',
    'docs',
  ];
  for (const platform of requiredPlatforms) {
    const matches = STUDIO_TEMPLATES.filter((t) => t.platforms?.includes(platform));
    assert.ok(matches.length >= 1, `Expected at least 1 template mapped to platform "${platform}"`);
  }
});

test('MOTION_TEMPLATES reference valid animated icons and export cleanly', async () => {
  assert.equal(MOTION_TEMPLATES.length, 12);
  const catalog = await loadAnimatedIconCatalog();
  const validIds = new Set(catalog.map((c) => c.id));
  for (const tpl of MOTION_TEMPLATES) {
    assert.equal(tpl.category, 'Motion & Video');
    for (const layer of tpl.layers) {
      if (layer.animatedIcon) {
        assert.ok(
          validIds.has(layer.animatedIcon.iconId),
          `Unknown animatedIcon ${layer.animatedIcon.iconId} in motion template ${tpl.id}`
        );
      }
    }
  }
});

test('getTemplateAspectRatio and matchesTemplateSearchTag handle every ratio and search tag option', () => {
  assert.deepEqual(getTemplateAspectRatio('16:9'), { w: 16, h: 9 });
  assert.deepEqual(getTemplateAspectRatio('9:16'), { w: 9, h: 16 });
  assert.deepEqual(getTemplateAspectRatio('851:315'), { w: 851, h: 315 });
  assert.deepEqual(getTemplateAspectRatio('A4'), { w: 2480, h: 3508 });
  assert.deepEqual(getTemplateAspectRatio('doc'), { w: 816, h: 1056 });

  for (const tpl of STUDIO_TEMPLATES) {
    const ar = getTemplateAspectRatio(tpl.ratio);
    assert.ok(ar.w > 0 && ar.h > 0, `Invalid parsed aspect ratio for ${tpl.id}`);
  }

  for (const tag of TEMPLATE_SEARCH_FILTER_OPTIONS) {
    const matched = STUDIO_TEMPLATES.filter((t) => matchesTemplateSearchTag(t, tag));
    assert.ok(matched.length >= 1, `Expected templates matching search filter "${tag}"`);
  }
});
