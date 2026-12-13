// THROWAWAY SPIKE RUNNER (Task 15) — builds the 5-deck sample + corpus scan.
// Run: node --import ./scripts/ts-resolve-hooks.mjs scripts/pptx-spike/run.mjs [outDir]
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { CONVERTED_CANVIX_TEMPLATES } from '../../Real_Assests/templates/convertedCanvixTemplates.ts';
import { buildPptx, classifyLayer, parseColor, crc32 } from './writer.mjs';

const outDir = process.argv[2] || '/tmp/opencode/pptx-spike-out';
mkdirSync(outDir, { recursive: true });

function ratioDims(ratio) {
  if (!ratio || ratio === '1:1') return { w: 1, h: 1 };
  if (ratio === 'A4') return { w: 2480, h: 3508 };
  if (ratio === 'doc') return { w: 816, h: 1056 };
  const m = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(String(ratio).trim());
  if (m) return { w: Number(m[1]), h: Number(m[2]) };
  return { w: 4, h: 3 };
}

/** Canvas px width: fontSize/fontSizeScale is exact in converted layers; else longest side 1080. */
function deriveCanvas(tpl) {
  const all = [...tpl.layers, ...(tpl.additionalPages || []).flatMap((p) => p.layers || [])];
  const widths = [];
  for (const l of all) {
    if (l.fontSize && l.fontSizeScale) widths.push(l.fontSize / l.fontSizeScale);
  }
  const { w, h } = ratioDims(tpl.ratio);
  if (widths.length) {
    widths.sort((a, b) => a - b);
    const W = Math.round(widths[Math.floor(widths.length / 2)]);
    return { W, H: Math.round((W * h) / w) };
  }
  if (w >= 64 && h >= 64) return { W: w, H: h };
  const scale = 1080 / Math.max(w, h);
  return { W: Math.round(w * scale), H: Math.round(h * scale) };
}

function templateToDeck(tpl, notesByPage = []) {
  const { W, H } = deriveCanvas(tpl);
  const pages = [
    { background: tpl.bg, layers: tpl.layers },
    ...(tpl.additionalPages || []).map((p) => ({ background: p.background ?? tpl.bg, layers: p.layers })),
  ].map((p, i) => ({ ...p, notes: notesByPage[i] || '' }));
  return { title: tpl.title, W, H, pages };
}

// --- minimal PNG encoder (solid color 16x16) for the synthetic image layer ---
function solidPngDataUrl(rgb = [34, 197, 94]) {
  const W = 16, H = 16;
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) {
    raw[y * (W * 3 + 1)] = 0;
    for (let x = 0; x < W; x++) {
      const o = y * (W * 3 + 1) + 1 + x * 3;
      raw[o] = rgb[0]; raw[o + 1] = rgb[1]; raw[o + 2] = rgb[2];
    }
  }
  return { W, H, raw };
}
function makePngDataUrl(rgb) {
  const { W, H, raw } = solidPngDataUrl(rgb);
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td), 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[12] = 0;
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  return `data:image/png;base64,${png.toString('base64')}`;
}

const SPARKLE = 'M12 0C12.96 6.24 14.88 8.16 21.12 9.12L23.04 12L21.12 14.88C14.88 15.84 12.96 17.76 12 24L11.04 17.76C9.12 15.84 6.24 14.88 2.88 14.88L0.96 12L2.88 9.12C6.24 8.16 9.12 6.24 10.08 0Z';

function stressDeck() {
  const img = makePngDataUrl([34, 197, 94]);
  const img2 = makePngDataUrl([239, 68, 68]);
  const layers = [
    { kind: 'text', name: 'Heading', x: 0.05, y: 0.08, w: 0.7, h: 0.18, color: '#FFFFFF', text: 'SPIKE STRESS DECK', fontSize: 110, fontFamily: 'Inter', bold: true, fontWeight: '700', lineHeight: 1.1, align: 'left', rotation: -6 },
    { kind: 'rect', name: 'Gradient pill', x: 0.05, y: 0.34, w: 0.4, h: 0.16, color: '#111111', gradientFill: 'linear-gradient(90deg, #FF5C8A, #FFB84C)', borderRadius: 32 },
    { kind: 'circle', name: 'Ring', x: 0.62, y: 0.32, w: 0.18, h: 0.3, color: '#22C55E', strokeColor: '#FFFFFF', strokeWidth: 6 },
    { kind: 'line', name: 'Dashed arrow', x: 0.05, y: 0.58, w: 0.5, h: 0.002, color: '#F59E0B', strokeWidth: 5, lineSpec: { variant: 'straight', dash: 'dashed', startCap: 'none', endCap: 'arrow' } },
    { kind: 'element', name: 'Sparkle', elementKind: 'path', path: SPARKLE, x: 0.85, y: 0.08, w: 0.1, h: 0.18, color: '#FFFFFF' },
    { kind: 'image', name: 'Photo cover', src: img, x: 0.05, y: 0.66, w: 0.3, h: 0.28, color: '#000000', objectFit: 'cover', naturalWidth: 16, naturalHeight: 16 },
    { kind: 'image', name: 'Avatar circle', src: img2, x: 0.42, y: 0.68, w: 0.12, h: 0.2, color: '#000000', objectFit: 'cover', naturalWidth: 16, naturalHeight: 16, imageMask: 'circle' },
    { kind: 'table', name: 'Table', x: 0.05, y: 0.98, w: 0.3, h: 0.001, color: '#FFFFFF', table: { rows: 2, cols: 2, colWidths: [0.5, 0.5], rowHeights: [0.5, 0.5], borderColor: '#FFFFFF', borderWidth: 1, borderPreset: 'all', tableSpacing: 0, cellSpacing: 0, defaultBgColor: 'transparent', cells: { '0:0': { text: 'A' }, '0:1': { text: 'B' }, '1:0': { text: 'C' }, '1:1': { text: 'D' } } } },
    { kind: 'element', name: 'Chart', elementKind: 'chart', chart: { type: 'bar' }, x: 0.9, y: 0.3, w: 0.08, h: 0.15, color: '#FFFFFF' },
    { kind: 'text', name: 'Curved', x: 0.05, y: 0.99, w: 0.3, h: 0.001, color: '#FFFFFF', text: 'CURVED', fontSize: 40, fontFamily: 'Inter', textCurve: 35 },
    { kind: 'element', name: 'Mockup', elementKind: 'mockup', mockup: { kind: 'phone' }, x: 0.92, y: 0.5, w: 0.06, h: 0.1, color: '#FFFFFF' },
    { kind: 'text', name: 'Pilled', x: 0.05, y: 0.995, w: 0.2, h: 0.001, color: '#FFFFFF', text: 'PILLED', fontSize: 30, fontFamily: 'Inter', bgPill: '#F59E0B' },
    { kind: 'text', name: 'Shadowed', x: 0.3, y: 0.995, w: 0.2, h: 0.001, color: '#FFFFFF', text: 'SHADOW', fontSize: 30, fontFamily: 'Inter', textShadow: '2px 2px 0 #000000' },
  ];
  return {
    title: 'Spike stress deck',
    W: 1920, H: 1080,
    pages: [{ background: '#111827', layers, notes: 'Stress deck note: raster-required layers are skipped by the Node spike.' }],
  };
}

const byId = (id) => CONVERTED_CANVIX_TEMPLATES.find((t) => t.id === id);
const sample = [
  { file: 'spike-investor-pitch.pptx', deck: templateToDeck(byId('canvix-investor-pitch'), [
    'Investor pitch — opening. Ask: seed extension.', 'Traction slide: MRR +38% QoQ.', 'Team slide placeholder.', 'The ask: $2M seed extension.',
  ]) },
  { file: 'spike-mega-sale.pptx', deck: templateToDeck(byId('canvix-mega-sale')) },
  { file: 'spike-clean-invoice.pptx', deck: templateToDeck(byId('canvix-clean-invoice')) },
  { file: 'spike-startup-pitch.pptx', deck: templateToDeck(byId('canvix-startup-pitch'), ['', 'Problem: onboarding churn at 41%.', '']) },
  { file: 'spike-stress.pptx', deck: stressDeck() },
];

const report = { outDir, decks: [] };
for (const s of sample) {
  const { buffer, stats, parts } = buildPptx(s.deck);
  writeFileSync(`${outDir}/${s.file}`, buffer);
  const visible = stats.native + stats.raster;
  report.decks.push({
    file: s.file, title: s.deck.title, canvas: `${s.deck.W}x${s.deck.H}`, pages: s.deck.pages.length,
    bytes: buffer.length, parts: parts.length, ...stats,
    nativePctVisible: visible ? +((stats.native / visible) * 100).toFixed(1) : null,
  });
  console.log(`${s.file}  ${s.deck.W}x${s.deck.H} pages=${s.deck.pages.length} bytes=${buffer.length} native=${stats.native} raster=${stats.raster} hidden=${stats.hidden} notes=${stats.notes}`);
  if (Object.keys(stats.byReason).length) console.log('   raster reasons:', JSON.stringify(stats.byReason));
}

// Corpus-wide classifier projection over all 122 converted templates.
const corpus = { native: 0, raster: 0, hidden: 0, byKind: {}, byReason: {}, unparsedColors: 0, colorSeen: 0 };
for (const tpl of CONVERTED_CANVIX_TEMPLATES) {
  const all = [...tpl.layers, ...(tpl.additionalPages || []).flatMap((p) => p.layers || [])];
  for (const l of all) {
    const c = classifyLayer(l);
    corpus[c.status]++;
    const k = l.kind + (l.elementKind ? `:${l.elementKind}` : '');
    corpus.byKind[k] = corpus.byKind[k] || { native: 0, raster: 0, hidden: 0 };
    corpus.byKind[k][c.status]++;
    if (c.status === 'raster') corpus.byReason[c.reason] = (corpus.byReason[c.reason] || 0) + 1;
    if (l.color) { corpus.colorSeen++; if (!parseColor(l.color)?.hex && l.color !== 'transparent') corpus.unparsedColors++; }
    if (l.strokeColor) { corpus.colorSeen++; if (!parseColor(l.strokeColor)?.hex) corpus.unparsedColors++; }
  }
}
const visibleTotal = corpus.native + corpus.raster;
report.corpus = { ...corpus, nativePctVisible: +((corpus.native / visibleTotal) * 100).toFixed(2) };
console.log('\nCORPUS (122 converted templates):', JSON.stringify(report.corpus, null, 1));
writeFileSync(`${outDir}/spike-stats.json`, JSON.stringify(report, null, 1));
console.log(`\nWrote ${sample.length} decks + spike-stats.json → ${outDir}`);
