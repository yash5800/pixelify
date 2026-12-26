import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import {
  buildCustGeomXml,
  buildPptxArchive,
  classifyPptxLayer,
  crc32,
  parseCssColor,
  parseLinearGradient,
  parseSvgPath,
} from '../lib/pptxExporter.ts';
import { CONVERTED_CANVIX_TEMPLATES } from '../Real_Assests/templates/convertedCanvixTemplates.ts';

// 1x1 PNG buffers (solid green & solid red) for offline image/collage tests.
const GREEN_1X1_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);
const RED_1X1_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);
const GREEN_DATA_URL = `data:image/png;base64,${GREEN_1X1_PNG.toString('base64')}`;
const RED_DATA_URL = `data:image/png;base64,${RED_1X1_PNG.toString('base64')}`;

const OUT_DIR = '/tmp/pixelify-pptx-test';

function inspectZipWithPython(pptxPath) {
  const script = `
import json, sys, zipfile, xml.etree.ElementTree as ET
path = sys.argv[1]
with zipfile.ZipFile(path, 'r') as z:
    bad = z.testzip()
    if bad is not None:
        raise SystemExit(f"Corrupt ZIP member: {bad}")
    names = z.namelist()
    xmls = {}
    for n in names:
        if n.endswith('.xml') or n.endswith('.rels'):
            raw = z.read(n).decode('utf-8')
            ET.fromstring(raw)
            xmls[n] = raw
    # Verify every Relationship target resolves to an actual part in the archive
    name_set = set(names)
    for n, raw in xmls.items():
        if not n.endswith('.rels'):
            continue
        root = ET.fromstring(raw)
        base_dir = ''
        if n == '_rels/.rels':
            base_dir = ''
        else:
            # e.g. ppt/slides/_rels/slide1.xml.rels -> ppt/slides
            base_dir = n.split('/_rels/')[0]
        for rel in root:
            tgt = rel.attrib.get('Target', '')
            if tgt.startswith('http://') or tgt.startswith('https://'):
                continue
            parts = (base_dir + '/' + tgt if base_dir else tgt).split('/')
            stack = []
            for p in parts:
                if not p or p == '.':
                    continue
                if p == '..':
                    stack.pop()
                else:
                    stack.append(p)
            resolved = '/'.join(stack)
            if resolved not in name_set:
                raise SystemExit(f"Broken rel in {n}: {tgt} -> {resolved}")
    print(json.dumps({"names": names, "xmls": xmls}))
`;
  const raw = execFileSync('python3', ['-c', script, pptxPath], {
    encoding: 'utf8',
    maxBuffer: 20 * 1024 * 1024,
  });
  return JSON.parse(raw);
}

test('parseCssColor handles hex3/4/6/8, rgb/rgba, named, and transparent', () => {
  assert.deepEqual(parseCssColor('#0f8'), { hex: '00FF88', alpha: 1 });
  assert.deepEqual(parseCssColor('#ff0088'), { hex: 'FF0088', alpha: 1 });
  const hex8 = parseCssColor('#00ff0080');
  assert.equal(hex8.hex, '00FF00');
  assert.ok(Math.abs(hex8.alpha - 128 / 255) < 0.01);
  assert.deepEqual(parseCssColor('rgba(255, 128, 0, 0.5)'), { hex: 'FF8000', alpha: 0.5 });
  assert.deepEqual(parseCssColor('rgb(10 20 30 / 25%)'), { hex: '0A141E', alpha: 0.25 });
  assert.deepEqual(parseCssColor('white'), { hex: 'FFFFFF', alpha: 1 });
  assert.deepEqual(parseCssColor('transparent'), { hex: null, alpha: 0 });
  assert.equal(parseCssColor(''), null);
});

test('parseLinearGradient handles angles, directional keywords, and alpha stops', () => {
  const g1 = parseLinearGradient('linear-gradient(225deg, #ff5c8a 0%, #ffb84c 100%)');
  assert.equal(g1.angleCssDeg, 225);
  assert.equal(g1.stops.length, 2);
  assert.equal(g1.stops[0].hex, 'FF5C8A');
  assert.equal(g1.stops[1].posPct, 100);

  const g2 = parseLinearGradient('linear-gradient(to right, rgba(255,0,0,0.5), #0000ff)');
  assert.equal(g2.angleCssDeg, 90);
  assert.equal(g2.stops[0].alpha, 0.5);
  assert.equal(g2.stops[1].posPct, 100);
});

test('parseSvgPath and buildCustGeomXml produce normalized DrawingML paths', () => {
  const segs = parseSvgPath('M 0 0 L 10 0 Q 15 5 10 10 Z');
  assert.equal(segs.length, 4);
  const geom = buildCustGeomXml('M 10 20 H 30 V 40 H 10 Z');
  assert.ok(geom.includes('<a:custGeom>'));
  assert.ok(geom.includes('<a:moveTo><a:pt x="0" y="0"/></a:moveTo>'));
  assert.ok(geom.includes('<a:lnTo><a:pt x="100000" y="0"/></a:lnTo>'));
  assert.ok(geom.includes('<a:close/>'));
});

test('classifyPptxLayer routes editable primitives natively and complex effects to raster', () => {
  assert.equal(classifyPptxLayer({ id: 't1', kind: 'text', x: 0, y: 0, w: 1, h: 0.1, color: '#000', text: 'Hi' }).status, 'native');
  assert.equal(classifyPptxLayer({ id: 't2', kind: 'text', x: 0, y: 0, w: 1, h: 0.1, color: '#000', text: 'Hi', bgPill: 'mint' }).status, 'native');
  assert.equal(classifyPptxLayer({ id: 't3', kind: 'text', x: 0, y: 0, w: 1, h: 0.1, color: '#000', text: 'Hi', textCurve: 40 }).status, 'raster');
  assert.equal(classifyPptxLayer({ id: 't4', kind: 'text', x: 0, y: 0, w: 1, h: 0.1, color: '#000', text: 'Hi', depth: 6 }).status, 'raster');
  assert.equal(classifyPptxLayer({ id: 'tbl', kind: 'table', x: 0, y: 0, w: 0.5, h: 0.5, color: '#000', table: { rows: 2, cols: 2, colWidths: [0.5, 0.5], rowHeights: [0.5, 0.5], cells: {}, borderColor: '#ccc', borderWidth: 1, borderPreset: 'all', tableSpacing: 0, cellSpacing: 4, defaultBgColor: '#fff' } }).status, 'native');
  assert.equal(classifyPptxLayer({ id: 'img', kind: 'image', x: 0, y: 0, w: 0.3, h: 0.3, color: '#000', src: 'https://example.com/a.png', objectFit: 'contain' }).status, 'native');
  assert.equal(classifyPptxLayer({ id: 'imgF', kind: 'image', x: 0, y: 0, w: 0.3, h: 0.3, color: '#000', src: GREEN_DATA_URL, filters: { brightness: 120, contrast: 100, saturate: 100, blur: 0 } }).status, 'raster');
  assert.equal(classifyPptxLayer({ id: 'ch', kind: 'element', elementKind: 'chart', x: 0, y: 0, w: 0.4, h: 0.3, color: '#000', chart: { type: 'bar', data: [] } }).status, 'raster');
  assert.equal(classifyPptxLayer({ id: 'hid', kind: 'rect', visible: false, x: 0, y: 0, w: 0.1, h: 0.1, color: '#000' }).status, 'hidden');
});

test('crc32 matches standard vector', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
});

test('buildPptxArchive emits valid editable OOXML with tables, masks, lines, gradients, collages, notes, and LibreOffice PDF proof', async () => {
  rmSync(OUT_DIR, { recursive: true, force: true });
  mkdirSync(OUT_DIR, { recursive: true });

  const pages = [
    {
      id: 'p1',
      background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
      notes: 'Speaker note line 1\nSpeaker note line 2',
      layers: [
        {
          id: 'bg-accent',
          kind: 'rect',
          name: 'Accent Card',
          x: 0.05,
          y: 0.08,
          w: 0.42,
          h: 0.25,
          borderRadius: 400, // deliberately huge to verify adj <= 50000 clamp
          gradientFill: 'linear-gradient(90deg, rgba(56,189,248,0.9) 0%, #818cf8 100%)',
          color: '#38bdf8',
          strokeColor: '#ffffff',
          strokeWidth: 3,
          opacity: 0.85,
          shadow: true,
        },
        {
          id: 'title',
          kind: 'text',
          name: 'Headline',
          x: 0.06,
          y: 0.1,
          w: 0.4,
          h: 0.12,
          text: 'Quarterly Review\nPage {{page}} of {{total_pages}}',
          color: '#ffffff',
          fontFamily: "'Inter', sans-serif",
          fontSize: 44,
          bold: true,
          align: 'left',
          letterSpacing: 1.5,
          lineHeight: 1.2,
          textShadow: '2 4 6 rgba(0,0,0,0.45)',
        },
        {
          id: 'pill',
          kind: 'text',
          name: 'Status Pill',
          x: 0.06,
          y: 0.24,
          w: 0.16,
          h: 0.06,
          text: 'LIVE',
          color: '#09090d',
          bgPill: 'mint',
          fontSize: 22,
          bold: true,
        },
        {
          id: 'line-straight',
          kind: 'line',
          name: 'Horizontal Connector',
          x: 0.05,
          y: 0.36,
          w: 0.42,
          h: 0.04,
          color: '#fbbf24',
          strokeWidth: 4,
          lineSpec: { variant: 'straight', dash: 'dashed', startCap: 'dot', endCap: 'arrow' },
        },
        {
          id: 'line-curved',
          kind: 'line',
          name: 'Curved Connector',
          x: 0.05,
          y: 0.42,
          w: 0.2,
          h: 0.12,
          color: '#38bdf8',
          strokeWidth: 3,
          lineSpec: { variant: 'curved', endCap: 'arrow' },
        },
        {
          id: 'line-elbow',
          kind: 'line',
          name: 'Elbow Connector',
          x: 0.27,
          y: 0.42,
          w: 0.2,
          h: 0.12,
          color: '#f472b6',
          strokeWidth: 3,
          lineSpec: { variant: 'elbow', dash: 'dotted' },
        },
        {
          id: 'sparkle',
          kind: 'element',
          elementKind: 'path',
          name: 'Sparkle Path',
          x: 0.42,
          y: 0.11,
          w: 0.04,
          h: 0.07,
          color: '#fde047',
          path: 'M 50 0 L 62 38 L 100 50 L 62 62 L 50 100 L 38 62 L 0 50 L 38 38 Z',
        },
        {
          id: 'tbl-1',
          kind: 'table',
          name: 'Revenue Table',
          x: 0.52,
          y: 0.08,
          w: 0.43,
          h: 0.35,
          color: '#111827',
          table: {
            rows: 3,
            cols: 3,
            colWidths: [0.4, 0.3, 0.3],
            rowHeights: [0.34, 0.33, 0.33],
            borderColor: '#475569',
            borderWidth: 1.5,
            borderPreset: 'all',
            tableSpacing: 0,
            cellSpacing: 8,
            defaultBgColor: '#1e293b',
            zebraColor: '#334155',
            headerBgColor: '#0ea5e9',
            headerTextColor: '#ffffff',
            cells: {
              '0:0': { text: 'Region', colSpan: 1, bold: true },
              '0:1': { text: 'Q3 & Q4 Combined', colSpan: 2, align: 'center', bold: true },
              '0:2': { text: '', mergedInto: '0:1' },
              '1:0': { text: 'North America', textColor: '#f8fafc' },
              '1:1': { text: '$2.4M', textColor: '#4ade80', align: 'right' },
              '1:2': { text: '$3.1M', textColor: '#4ade80', align: 'right' },
              '2:0': { text: 'EMEA', textColor: '#f8fafc' },
              '2:1': { text: '$1.8M', textColor: '#f8fafc', align: 'right' },
              '2:2': { text: '$2.2M', textColor: '#f8fafc', align: 'right' },
            },
          },
        },
        {
          id: 'img-cover',
          kind: 'image',
          name: 'Cover Photo',
          x: 0.52,
          y: 0.48,
          w: 0.14,
          h: 0.25,
          color: '#ffffff',
          src: GREEN_DATA_URL,
          naturalWidth: 200,
          naturalHeight: 100,
          objectFit: 'cover',
        },
        {
          id: 'img-star',
          kind: 'image',
          name: 'Star Masked Photo',
          x: 0.68,
          y: 0.48,
          w: 0.12,
          h: 0.22,
          color: '#ffffff',
          src: RED_DATA_URL,
          imageMask: 'star',
          strokeColor: '#ffffff',
          strokeWidth: 2,
          rotation: -8,
        },
        {
          id: 'collage-1',
          kind: 'collage',
          name: 'Mini Collage',
          x: 0.82,
          y: 0.48,
          w: 0.13,
          h: 0.25,
          color: '#ffffff',
          collage: {
            layoutId: '2-col',
            gap: 8,
            padding: 6,
            borderRadius: 10,
            backgroundColor: '#0f172a',
            cells: [
              { id: 'c1', x: 0, y: 0, w: 0.5, h: 1, fit: 'cover', src: GREEN_DATA_URL },
              { id: 'c2', x: 0.5, y: 0, w: 0.5, h: 1, fit: 'cover', src: RED_DATA_URL },
            ],
          },
        },
        {
          id: 'slot-empty',
          kind: 'image',
          name: 'Empty Slot',
          x: 0.05,
          y: 0.6,
          w: 0.15,
          h: 0.25,
          color: '#1e293b',
          imageMask: 'rounded',
          slot: { fit: 'cover' },
        },
        {
          id: 'raster-fallback',
          kind: 'text',
          name: 'Curved Heading Fallback',
          x: 0.24,
          y: 0.62,
          w: 0.22,
          h: 0.15,
          text: 'Curved',
          color: '#ffffff',
          textCurve: 35,
          rotation: 5,
        },
      ],
    },
    {
      id: 'p2',
      width: 1080,
      height: 1080,
      background: 'radial-gradient(circle, #312e81 0%, #09090d 100%)',
      layers: [
        {
          id: 'p2-title',
          kind: 'text',
          name: 'Square Slide Title',
          x: 0.1,
          y: 0.4,
          w: 0.8,
          h: 0.2,
          text: 'Square Slide — Page {{page}}',
          color: '#ffffff',
          fontSize: 56,
          bold: true,
        },
      ],
    },
  ];

  const rasterByLayerId = new Map([
    [
      'raster-fallback',
      {
        bytes: new Uint8Array(GREEN_1X1_PNG),
        ext: 'png',
        x: 0.24,
        y: 0.62,
        w: 0.22,
        h: 0.15,
        rotation: 5,
      },
    ],
  ]);

  const result = await buildPptxArchive({
    pages,
    width: 1920,
    height: 1080,
    title: 'Pixelify Editable Test Deck',
    rasterByLayerId,
    deflate: (data) => deflateRawSync(data),
  });

  assert.equal(result.slideCount, 2);
  assert.equal(result.stats.tables, 1);
  assert.equal(result.stats.collages, 1);
  assert.equal(result.stats.notes, 1);
  assert.equal(result.stats.raster, 1);

  const pptxPath = `${OUT_DIR}/editable-stress.pptx`;
  writeFileSync(pptxPath, result.bytes);

  // Verify ZIP CRCs, XML well-formedness, and every relationship target.
  const pkg = inspectZipWithPython(pptxPath);
  const slide1 = pkg.xmls['ppt/slides/slide1.xml'];
  const slide2 = pkg.xmls['ppt/slides/slide2.xml'];
  const notes1 = pkg.xmls['ppt/notesSlides/notesSlide1.xml'];

  // Verify native editable text & dynamic tokens
  assert.ok(slide1.includes('<a:t>Quarterly Review</a:t>'));
  assert.ok(slide1.includes('<a:t>Page 1 of 2</a:t>'));
  assert.ok(slide1.includes('<a:t>LIVE</a:t>'));
  assert.ok(slide2.includes('<a:t>Square Slide — Page 2</a:t>'));

  // Verify roundRect adj is clamped to OOXML max 50000
  assert.ok(!/name="adj" fmla="val ([5-9]\d{4}|\d{6,})"/.test(slide1.replace(/val 50000/g, 'val 49999')));

  // Verify straight horizontal line uses cy="0" (not diagonal!)
  assert.match(slide1, /<p:cxnSp>[\s\S]*?<a:ext cx="\d+" cy="0"\/>/);

  // Verify cover-fit srcRect uses 1/1000% (50000 scale, NOT 500!)
  // Frame 0.14*1920=268.8 x 0.25*1080=270 (aspect ~0.995), image 200x100 (aspect 2.0) -> crop ~25111
  assert.match(slide1, /<a:srcRect l="25\d{3}" r="25\d{3}"\/>/);

  // Verify native table with merged cell gridSpan & hMerge
  assert.ok(slide1.includes('<a:tbl>'));
  assert.ok(slide1.includes('gridSpan="2"'));
  assert.ok(slide1.includes('hMerge="1"'));
  assert.ok(slide1.includes('<a:t>North America</a:t>'));

  // Verify speaker notes
  assert.ok(notes1.includes('<a:t>Speaker note line 1</a:t>'));
  assert.ok(pkg.xmls['ppt/presentation.xml'].includes('<p:notesMasterIdLst>'));

  // Verify alpha is clamped properly (0..100000, not 10000000)
  assert.ok(!/a:alpha val="\d{6,}"/.test(slide1.replace(/val="100000"/g, 'val="99999"')));

  // Verify radial gradient on slide 2 background
  assert.ok(slide2.includes('<a:path path="circle">'));

  // Convert with LibreOffice headless if available in environment.
  if (existsSync('/usr/bin/soffice')) {
    execFileSync(
      'soffice',
      [
        '-env:UserInstallation=file:///tmp/pixelify-lo-profile',
        '--headless',
        '--norestore',
        '--convert-to',
        'pdf',
        '--outdir',
        OUT_DIR,
        pptxPath,
      ],
      { env: { ...process.env, HOME: '/tmp' } }
    );
    const pdfPath = `${OUT_DIR}/editable-stress.pdf`;
    assert.ok(existsSync(pdfPath), 'LibreOffice PDF output missing');
    const pdfText = execFileSync('pdftotext', [pdfPath, '-'], { encoding: 'utf8' });
    assert.ok(pdfText.includes('Quarterly Review'), 'Native heading text missing in PDF');
    assert.ok(pdfText.includes('North America'), 'Native table text missing in PDF');
    assert.ok(pdfText.includes('$2.4M'), 'Native table value missing in PDF');
    assert.ok(pdfText.includes('Square Slide'), 'Slide 2 native text missing in PDF');
  }
});

test('converted Canvix investor pitch template exports 100% native and converts cleanly in LibreOffice', async () => {
  mkdirSync(OUT_DIR, { recursive: true });
  const pitch = CONVERTED_CANVIX_TEMPLATES.find((t) => t.id === 'canvix-investor-pitch');
  assert.ok(pitch, 'investor pitch template exists');
  const pages = [
    { id: 'p1', background: pitch.bg, layers: pitch.layers, notes: 'Pitch intro notes' },
    ...(pitch.additionalPages || []).map((p, i) => ({
      id: `p${i + 2}`,
      background: p.background ?? pitch.bg,
      layers: p.layers,
    })),
  ];
  const result = await buildPptxArchive({
    pages,
    width: 1920,
    height: 1080,
    title: pitch.title,
    deflate: (data) => deflateRawSync(data),
  });
  assert.equal(result.stats.raster, 0);
  assert.ok(result.stats.native > 30);

  const pptxPath = `${OUT_DIR}/investor-pitch.pptx`;
  writeFileSync(pptxPath, result.bytes);
  inspectZipWithPython(pptxPath);

  if (existsSync('/usr/bin/soffice')) {
    execFileSync(
      'soffice',
      [
        '-env:UserInstallation=file:///tmp/pixelify-lo-profile',
        '--headless',
        '--norestore',
        '--convert-to',
        'pdf',
        '--outdir',
        OUT_DIR,
        pptxPath,
      ],
      { env: { ...process.env, HOME: '/tmp' } }
    );
    const pdfPath = `${OUT_DIR}/investor-pitch.pdf`;
    const pdfInfo = execFileSync('pdfinfo', [pdfPath], { encoding: 'utf8' });
    assert.match(pdfInfo, new RegExp(`Pages:\\s+${pages.length}\\b`));
  }
});
