import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CHART_TYPE_CATALOG,
  aggregateChartData,
  exportChartCsv,
  normalizeChartSpec,
  parseChartCsv,
  renderChartToSvgString,
  syncLegacyChartFields,
  transposeChartSpec,
} from '../lib/studioCharts.ts';
import {
  exportSheetCsv,
  parseSheetCsv,
  renderSheetToSvgString,
  sheetSpecToUniverWorkbook,
  studioTableToSheetSpec,
  toUniverFontList,
  univerWorkbookToSheetSpec,
} from '../lib/studioSheets.ts';
import { evaluateSheetCellDisplay } from '../lib/studioSheetEval.ts';
import { FORM_FIELD_TYPES, renderFormToSvg } from '../lib/studioFormRenderer.ts';
import {
  buildUniversalFormJson,
  EPHEMERAL_FORM_GUIDELINES,
  FORMS_GUIDE_PATH,
  submissionsToCsv,
} from '../lib/studioFormAdapters.ts';
import { getImageMaskCssClipPath, getImageMaskPolygonPoints } from '../lib/studioMasks.ts';
import { filterLocalRealAssets } from '../lib/studioRealAssets.ts';
import {
  COLLAGE_LAYOUT_PRESETS,
  changeCollageLayout,
  computeCollageCellPxRects,
  createCollageSpec,
  swapCollageCells,
} from '../lib/studioCollageGrids.ts';
import {
  MOCKUP_DEVICE_CATALOG,
  getMockupLayout,
  renderMockupToSvg,
} from '../lib/studioMockups.ts';
import {
  alignLayersToSelection,
  distributeLayers,
} from '../lib/studioTypes.ts';

test('charts: normalizes legacy single-series and renders all 16 ECharts types', () => {
  const legacy = {
    kind: 'column',
    values: [12, 24, 36],
    labels: ['Jan', 'Feb', 'Mar'],
    palette: ['#0099ff', '#22c55e', '#ff5577'],
    title: 'Growth',
  };
  const norm = normalizeChartSpec(legacy);
  assert.deepEqual(norm.categories, ['Jan', 'Feb', 'Mar']);
  assert.equal(norm.series.length, 1);
  assert.deepEqual(norm.series[0].data, [12, 24, 36]);

  const synced = syncLegacyChartFields({
    ...legacy,
    categories: ['Q1', 'Q2'],
    series: [
      { id: 'a', name: 'Rev', data: [100, 140] },
      { id: 'b', name: 'Cost', data: [40, 55] },
    ],
  });
  assert.deepEqual(synced.labels, ['Q1', 'Q2']);
  assert.deepEqual(synced.values, [100, 140]);

  for (const item of CHART_TYPE_CATALOG) {
    const svg = renderChartToSvgString({ ...synced, kind: item.kind }, 360, 240);
    assert.ok(svg.includes('<svg'), `Expected <svg> for ${item.kind}`);
  }
});

test('charts: CSV import and export round-trip multi-series data', () => {
  const csv = 'Month,Revenue,Expenses\nJan,120,80\nFeb,150,95';
  const parsed = parseChartCsv(csv);
  assert.ok(parsed);
  assert.deepEqual(parsed.categories, ['Jan', 'Feb']);
  assert.equal(parsed.series.length, 2);
  assert.deepEqual(parsed.series[1].data, [80, 95]);

  const roundTrip = exportChartCsv({
    kind: 'line',
    values: [],
    labels: [],
    palette: ['#0099ff'],
    categories: parsed.categories,
    series: parsed.series,
  });
  assert.ok(roundTrip.includes('Category,Revenue,Expenses'));
  assert.ok(roundTrip.includes('Feb,150,95'));
});

test('sheets: Univer workbook round-trip, CSV, and SVG preview rendering', () => {
  const spec = {
    title: 'Q3 Budget',
    showGridLetters: true,
    columns: ['Item', 'Planned', 'Actual'],
    rows: [
      ['Studio', '1200', '1180'],
      ['Total', '1200', '1180'],
    ],
    formulas: { '2:1': '=SUM(B2:B2)' },
  };
  const wb = sheetSpecToUniverWorkbook(spec);
  assert.equal(wb.sheets['sheet-1'].cellData[0][0].v, 'Item');
  assert.equal(wb.sheets['sheet-1'].cellData[2][1].f, '=SUM(B2:B2)');

  const back = univerWorkbookToSheetSpec(wb, spec);
  assert.deepEqual(back.columns, ['Item', 'Planned', 'Actual']);
  assert.equal(back.rows[0][0], 'Studio');
  assert.equal(back.formulas?.['2:1'], '=SUM(B2:B2)');

  const csvOut = exportSheetCsv(spec);
  const parsed = parseSheetCsv(csvOut);
  assert.ok(parsed);
  assert.deepEqual(parsed.columns, ['Item', 'Planned', 'Actual']);
  assert.equal(parsed.rows.length, 2);

  const svg = renderSheetToSvgString(spec, 480, 300);
  assert.ok(svg.includes('<svg') && svg.includes('Q3 Budget') && svg.includes('Studio'));
});

test('forms: renders 2-column light/dark forms across all field kinds', () => {
  const spec = {
    title: 'Register',
    description: 'Create your account',
    variant: 'split',
    tone: 'light',
    columns: 2,
    accentColor: '#6366f1',
    showValidationPreview: true,
    fields: FORM_FIELD_TYPES.map((ft, idx) => ({
      id: `f-${idx}`,
      kind: ft.kind,
      label: ft.label,
      required: idx === 0,
      options: ['One', 'Two'],
    })),
  };
  const res = renderFormToSvg(spec, 440);
  assert.ok(res.height > 200);
  assert.ok(res.svg.includes('<svg') && res.svg.includes('Register') && res.svg.includes('is required'));
});

test('collage grids: layout switching preserves cell images and swap exchanges cells', () => {
  assert.ok(COLLAGE_LAYOUT_PRESETS.length >= 12);
  const collage = createCollageSpec('2x2');
  assert.equal(collage.cells.length, 4);
  collage.cells[0].src = 'data:image/png;base64,AAA';
  collage.cells[1].src = 'data:image/png;base64,BBB';

  const swapped = swapCollageCells(collage, collage.cells[0].id, collage.cells[1].id);
  assert.equal(swapped.cells[0].src, 'data:image/png;base64,BBB');
  assert.equal(swapped.cells[1].src, 'data:image/png;base64,AAA');

  const switched = changeCollageLayout(swapped, 'bento-3');
  assert.equal(switched.layoutId, 'bento-3');
  assert.equal(switched.cells.length, 3);
  assert.equal(switched.cells[0].src, 'data:image/png;base64,BBB');

  const rects = computeCollageCellPxRects(switched, 400, 400, 1);
  assert.equal(rects.length, 3);
  assert.ok(rects.every((r) => r.w > 0 && r.h > 0));
});

test('mockups: renders all 17 device mockups with nested clipped screen image', () => {
  assert.equal(MOCKUP_DEVICE_CATALOG.length, 17);
  for (const item of MOCKUP_DEVICE_CATALOG) {
    const layout = getMockupLayout(item.device);
    assert.ok(layout.screen.w > 0 && layout.screen.h > 0);
    const out = renderMockupToSvg(
      {
        device: item.device,
        tone: 'dark',
        screenSrc: 'data:image/png;base64,AAA',
        reflection: true,
        dropShadow: true,
      },
      { idSuffix: item.device }
    );
    assert.ok(out.svg.includes('<image') && out.svg.includes('clip-path="url(#mockup-clip-'), `Mockup ${item.device} failed`);
  }
});

test('multi-select: alignLayersToSelection and distributeLayers compute exact bounds', () => {
  const layers = [
    { id: 'a', x: 0.1, y: 0.1, w: 0.1, h: 0.1 },
    { id: 'b', x: 0.3, y: 0.25, w: 0.2, h: 0.1 },
    { id: 'c', x: 0.7, y: 0.4, w: 0.1, h: 0.2 },
  ];
  const alignedLeft = alignLayersToSelection(layers, 'left');
  assert.ok(alignedLeft.every((u) => Math.abs(u.changes.x - 0.1) < 1e-6));

  const distributedH = distributeLayers(layers, 'horizontal');
  assert.equal(distributedH.length, 3);
  assert.ok(Math.abs(distributedH[0].changes.x - 0.1) < 1e-6);
  assert.ok(Math.abs(distributedH[1].changes.x - 0.35) < 1e-6);
  assert.ok(Math.abs(distributedH[2].changes.x - 0.7) < 1e-6);
});


test('charts phase2: aggregateChartData (sum/avg/count/min/max) & transposeChartSpec', () => {
  const cats = ['Sales', 'Marketing', 'Sales', 'Marketing'];
  const series = [{ id: 's1', name: 'Deals', data: [10, 20, 30, 40] }];

  const summed = aggregateChartData(cats, series, 'sum');
  assert.deepEqual(summed.categories, ['Sales', 'Marketing']);
  assert.deepEqual(summed.series[0].data, [40, 60]);

  const avg = aggregateChartData(cats, series, 'avg');
  assert.deepEqual(avg.series[0].data, [20, 30]);

  const cnt = aggregateChartData(cats, series, 'count');
  assert.deepEqual(cnt.series[0].data, [2, 2]);

  const min = aggregateChartData(cats, series, 'min');
  assert.deepEqual(min.series[0].data, [10, 20]);

  const max = aggregateChartData(cats, series, 'max');
  assert.deepEqual(max.series[0].data, [30, 40]);

  const transposed = transposeChartSpec({
    kind: 'bar',
    values: [10, 20],
    labels: ['A', 'B'],
    palette: ['#0099ff', '#22c55e'],
    categories: ['A', 'B'],
    series: [
      { id: 's1', name: 'Q1', data: [10, 20] },
      { id: 's2', name: 'Q2', data: [30, 40] },
    ],
  });
  assert.deepEqual(transposed.categories, ['Q1', 'Q2']);
  assert.deepEqual(transposed.series?.map((s) => s.name), ['A', 'B']);
});

test('sheets phase2: formula evaluator computes SUM/AVERAGE/MIN/MAX/IF and guards cycles', () => {
  const sheet = {
    title: 'Budget',
    columns: ['Item', 'Q1', 'Q2', 'Total'],
    rows: [
      ['Rent', '100', '200', '=B2+C2'],
      ['Ads', '50', '150', '=B3+C3'],
      ['Summary', '=SUM(B2:B3)', '=AVERAGE(C2:C3)', '=IF(D2>250, MAX(D2:D3), MIN(D2:D3))'],
      ['CycleA', '=B5', '', ''],
    ],
    formulas: {
      '1:3': '=B2+C2',
      '2:3': '=B3+C3',
      '3:1': '=SUM(B2:B3)',
      '3:2': '=AVERAGE(C2:C3)',
      '3:3': '=IF(D2>250, MAX(D2:D3), MIN(D2:D3))',
      '4:1': '=B5',
    },
    cellFormats: {
      '1:3': { type: 'currency', decimals: 0 },
    },
  };
  assert.equal(evaluateSheetCellDisplay(sheet, 1, 3), '$300');
  assert.equal(evaluateSheetCellDisplay(sheet, 2, 3), '200');
  assert.equal(evaluateSheetCellDisplay(sheet, 3, 1), '150');
  assert.equal(evaluateSheetCellDisplay(sheet, 3, 2), '175');
  assert.equal(evaluateSheetCellDisplay(sheet, 3, 3), '300');
  assert.equal(evaluateSheetCellDisplay(sheet, 4, 1), '#CIRC!');
});

test('sheets phase2: extended formulas support criteria, logic, text, math and wildcards', () => {
  const cases = [
    ['=COUNTIF(A2:A5,"Done")', '2'],
    ['=SUMIF(A2:A5,"Done",B2:B5)', '40'],
    ['=AVERAGEIF(A2:A5,"Done",B2:B5)', '20'],
    ['=SUMIF(B2:B5,">15")', '90'],
    ['=COUNTIF(A2:A5,"D*")', '2'],
    ['=COUNTIF(A2:A5,"<>Done")', '2'],
    ['=IFERROR(1/0,"fallback")', 'fallback'],
    ['=IF(AND(B2>5,B3>5),"yes","no")', 'yes'],
    ['=IF(OR(B2>50,B3>5),"yes","no")', 'yes'],
    ['=IF(NOT(B2>50),"ok","bad")', 'ok'],
    ['=IF(AND(B2>5,OR(A2="Open",A2="Done")), IF(B3>10,"nested-ok","bad"), "bad2")', 'nested-ok'],
    ['=CONCAT(UPPER(A2)," & ",TRIM(" hi "))', 'DONE & hi'],
    ['=LEFT("abcdef",3)&RIGHT("abcdef",2)&MID("abcdef",2,3)', 'abcefbcd'],
    ['=ROUNDUP(1.21,1)+ROUNDDOWN(1.29,1)+ABS(-2)+SQRT(9)', '7.5'],
    ['=POWER(2,3)+MOD(10,3)', '9'],
    ['=TEXTJOIN(", ",TRUE,A2:A5)', 'Done, Open, Done, Blocked'],
    ['=$B$2+1', '11'],
    ['=ROUND(-2.345,2)', '-2.35'],
    ['=UPPER("hi") & "-" & LOWER("THERE")', 'HI-there'],
  ];
  const rows = [
    ['Done', '10', 'x', ''],
    ['Open', '20', 'y', ''],
    ['Done', '30', 'z', ''],
    ['Blocked', '40', 'w', ''],
    ['', '', '', ''],
  ];
  const formulas = {};
  cases.forEach(([formula], i) => {
    const r = 5 + Math.floor(i / 4);
    const c = i % 4;
    if (!rows[r - 1]) rows[r - 1] = ['', '', '', ''];
    formulas[`${r}:${c}`] = formula;
  });
  const sheet = { title: 'Formulas', columns: ['A', 'B', 'C', 'D'], rows, formulas };
  cases.forEach(([formula, expected], i) => {
    const r = 5 + Math.floor(i / 4);
    const c = i % 4;
    assert.equal(
      evaluateSheetCellDisplay(sheet, r, c),
      expected,
      `${formula} should evaluate to ${expected}`
    );
  });
});

test('forms CSV export includes uploaded file links and keeps layout-safe field keys', () => {
  const spec = {
    title: 'Upload Form',
    description: '',
    variant: 'card',
    tone: 'dark',
    fields: [
      { id: '', kind: 'heading', label: 'Section' },
      { id: '', kind: 'text', label: 'Name', required: true },
      { id: '', kind: 'file', label: 'Attachment' },
      { id: '', kind: 'multiselect', label: 'Topics', options: ['Design', 'Code'] },
    ],
  };
  const csv = submissionsToCsv(spec, [
    {
      submittedAt: '2026-12-25T10:00:00.000Z',
      answers: {
        field_2: 'Sam',
        field_3: { name: 'brief.pdf', type: 'application/pdf', size: 1024, url: 'https://cdn.example/brief.pdf' },
        field_4: ['Design', 'Code'],
      },
    },
  ]);
  assert.ok(csv.startsWith('\uFEFF'), 'CSV should include a UTF-8 BOM');
  assert.ok(csv.includes('Submitted At,Name,Attachment,Topics'));
  assert.ok(csv.includes('Sam'));
  assert.ok(csv.includes('brief.pdf — https://cdn.example/brief.pdf'));
  assert.ok(csv.includes('Design; Code'));
  assert.ok(!csv.includes('undefined'));
});

test('forms export: universal JSON schema, 24h guidelines and CSV stay in sync', () => {
  const form = {
    title: 'Event RSVP',
    description: 'Join us Friday',
    variant: 'card',
    tone: 'dark',
    columns: 2,
    fields: [
      { id: 'name', kind: 'text', label: 'Full Name', required: true },
      { id: 'email', kind: 'email', label: 'Work Email', required: true, validation: 'email' },
      { id: '', kind: 'select', label: 'Ticket Tier', options: ['General', 'VIP'], required: true },
      { id: 'sign', kind: 'signature', label: 'Digital Signature' },
    ],
  };

  const schema = JSON.parse(buildUniversalFormJson(form));
  assert.equal(schema.schemaVersion, '1.0');
  assert.equal(schema.title, 'Event RSVP');
  assert.equal(schema.fields.length, 4);
  assert.equal(schema.fields[2].id, 'field_3');
  assert.deepEqual(schema.fields[2].options, ['General', 'VIP']);

  assert.equal(FORMS_GUIDE_PATH, '/forms/guide/');
  assert.ok(EPHEMERAL_FORM_GUIDELINES.some((line) => line.includes('24 hours')));
  assert.ok(EPHEMERAL_FORM_GUIDELINES.some((line) => line.includes('passwords')));

  const csv = submissionsToCsv(form, [
    { submittedAt: '2026-12-16T10:00:00Z', answers: { name: 'Ada', email: 'ada@test.dev', field_3: 'VIP', sign: 'Ada Lovelace' } },
  ]);
  assert.ok(csv.includes('Submitted At,Full Name,Work Email,Ticket Tier,Digital Signature'));
  assert.ok(csv.includes('Ada,ada@test.dev,VIP,Ada Lovelace'));
});

test('frames & assets phase2: extended masks produce closed polygons and real assets filter cleanly', () => {
  for (const mask of ['squircle', 'oval', 'ticket', 'stamp', 'seal']) {
    const pts = getImageMaskPolygonPoints(mask);
    assert.ok(pts && pts.length >= 16, `Expected vertices for ${mask}`);
    const css = getImageMaskCssClipPath(mask);
    assert.ok(css && css.startsWith('polygon('), `Expected clip-path for ${mask}`);
  }
  const uiAssets = filterLocalRealAssets('', 'ui-screen');
  assert.ok(uiAssets.length >= 4 && uiAssets.every((a) => a.src.startsWith('data:image/svg+xml')));
  const pexelsMatches = filterLocalRealAssets('coffee', 'all');
  assert.ok(pexelsMatches.length >= 2);
});

test('auto-contrast: charts, forms, and sheets adapt cleanly to light vs dark canvas backgrounds', () => {
  const transparentChart = {
    kind: 'column',
    values: [10, 20, 30],
    labels: ['A', 'B', 'C'],
    palette: ['#0099ff', '#22c55e', '#ff5577'],
    title: 'Revenue',
    background: 'transparent',
  };
  const onLight = renderChartToSvgString(transparentChart, 360, 240, '#ffffff');
  const onDark = renderChartToSvgString(transparentChart, 360, 240, '#090909');
  assert.ok(onLight.includes('#0f172a'), 'Expected dark text on white canvas');
  assert.ok(onDark.includes('#f4f4f5'), 'Expected light text on dark canvas');

  const kpiTransparent = renderChartToSvgString(
    {
      kind: 'kpi',
      values: [4200],
      labels: ['MRR'],
      palette: ['#0099ff'],
      background: 'transparent',
    },
    320,
    180,
    '#ffffff'
  );
  assert.ok(!kpiTransparent.includes('<rect x="1" y="1"'), 'Transparent KPI should not draw outer box border');
  assert.ok(kpiTransparent.includes('#0f172a'), 'KPI on light bg should use dark text');

  const minimalForm = {
    title: 'Contact',
    variant: 'minimal',
    tone: 'auto',
    fields: [{ id: 'email', kind: 'email', label: 'Email', placeholder: 'you@example.com' }],
  };
  const formLight = renderFormToSvg(minimalForm, 380, '#ffffff').svg;
  const formDark = renderFormToSvg(minimalForm, 380, '#090909').svg;
  assert.ok(formLight.includes('#0f172a'), 'Minimal auto form on light bg should use dark text');
  assert.ok(formDark.includes('#f8fafc'), 'Minimal auto form on dark bg should use light text');
  assert.ok(!formLight.includes('<rect x="0.5" y="0.5"'), 'Minimal form should not draw outer card border');

  const autoSheet = {
    title: 'Auto Budget',
    theme: 'auto',
    columns: ['Item', 'Cost'],
    rows: [['Host', '50']],
  };
  const sheetLight = renderSheetToSvgString(autoSheet, 400, 220, '#ffffff');
  const sheetDark = renderSheetToSvgString(autoSheet, 400, 220, '#090909');
  assert.ok(sheetLight.includes('fill="#ffffff"'), 'Auto sheet on light bg should render light surface');
  assert.ok(sheetDark.includes('fill="#121318"'), 'Auto sheet on dark bg should render dark surface');
});

test('studioTableToSheetSpec converts visual table cells and formatting cleanly for Univer', () => {
  const table = {
    rows: 3,
    cols: 2,
    colWidths: [0.4, 0.6],
    rowHeights: [1 / 3, 1 / 3, 1 / 3],
    borderColor: '#1f2937',
    borderWidth: 1.5,
    borderPreset: 'all',
    tableSpacing: 0,
    cellSpacing: 4,
    defaultBgColor: 'transparent',
    cells: {
      '0:0': { text: 'Day', bold: true, align: 'left' },
      '0:1': { text: 'Focus', bold: true, align: 'left' },
      '1:0': { text: 'Mon', bgColor: '#e0f2fe', textColor: '#0f172a' },
      '1:1': { text: 'Batch shoot' },
      '2:0': { text: 'Fri' },
      '2:1': { text: 'Publish', italic: true },
    },
  };
  const sheet = studioTableToSheetSpec(table, 'Weekly Plan');
  assert.equal(sheet.title, 'Weekly Plan');
  assert.equal(sheet.theme, 'auto');
  assert.deepEqual(sheet.columns, ['Day', 'Focus']);
  assert.deepEqual(sheet.rows, [
    ['Mon', 'Batch shoot'],
    ['Fri', 'Publish'],
  ]);
  assert.equal(sheet.cellFormats?.['1:0']?.bgColor, '#e0f2fe');
  assert.equal(sheet.cellFormats?.['2:1']?.italic, true);
  assert.ok(sheet.colWidths && sheet.colWidths[1] > sheet.colWidths[0]);
});

test('toUniverFontList deduplicates and maps Pixelify font categories to Univer FontCategory', () => {
  const mapped = toUniverFontList([
    { id: 'Inter', label: 'Inter', category: 'sans', css: "'Inter', sans-serif" },
    { id: 'inter', label: 'Inter duplicate', category: 'sans', css: "'Inter', sans-serif" },
    { id: 'Playfair Display', label: 'Playfair Display', category: 'serif', css: "'Playfair Display', serif" },
    { id: 'JetBrains Mono', label: 'JetBrains Mono', category: 'mono', css: "'JetBrains Mono', monospace" },
    { id: 'Caveat', label: 'Caveat', category: 'script', css: "'Caveat', cursive" },
    { id: 'Bebas Neue', label: 'Bebas Neue', category: 'display', css: "'Bebas Neue', sans-serif" },
    { id: 'MyBrand', label: 'MyBrand', category: 'custom', css: "'MyBrand', sans-serif", isCustom: true },
  ]);
  assert.equal(mapped.length, 6);
  assert.deepEqual(
    mapped.map((f) => [f.value, f.category]),
    [
      ['Inter', 'sans-serif'],
      ['Playfair Display', 'serif'],
      ['JetBrains Mono', 'monospace'],
      ['Caveat', 'handwriting'],
      ['Bebas Neue', 'display'],
      ['MyBrand', 'sans-serif'],
    ]
  );
});
