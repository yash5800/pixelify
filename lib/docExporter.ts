import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { jsPDF } from 'jspdf';
import type { StudioDocContent } from './studioTypes';

export interface DocInlineRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  code?: boolean;
  color?: string;
  highlight?: string;
  fontFamily?: string;
  fontSizePt?: number;
}

export type DocBlock =
  | { kind: 'heading'; level: 1 | 2 | 3; align?: 'left' | 'center' | 'right' | 'justify'; runs: DocInlineRun[] }
  | { kind: 'paragraph'; align?: 'left' | 'center' | 'right' | 'justify'; runs: DocInlineRun[] }
  | { kind: 'blockquote'; runs: DocInlineRun[] }
  | { kind: 'bulletList'; items: DocInlineRun[][] }
  | { kind: 'orderedList'; items: DocInlineRun[][] }
  | { kind: 'taskList'; items: { checked: boolean; runs: DocInlineRun[] }[] }
  | { kind: 'divider' }
  | { kind: 'image'; src: string; alt?: string }
  | { kind: 'table'; rows: { isHeader?: boolean; cells: DocInlineRun[][] }[] };

export interface DocOutlineHeading {
  index: number;
  level: 1 | 2 | 3;
  text: string;
}

interface TiptapNode {
  type?: string;
  attrs?: Record<string, unknown>;
  text?: string;
  marks?: { type?: string; attrs?: Record<string, unknown> }[];
  content?: TiptapNode[];
}

function normalizeHex(input?: string): string | undefined {
  if (!input) return undefined;
  const hexMatch = /^#?([0-9a-f]{6})$/i.exec(input.trim());
  if (hexMatch) return hexMatch[1].toUpperCase();
  const shortMatch = /^#?([0-9a-f]{3})$/i.exec(input.trim());
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].split('');
    return `${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  const rgbMatch = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(input.trim());
  if (rgbMatch) {
    return [rgbMatch[1], rgbMatch[2], rgbMatch[3]]
      .map((n) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
  }
  return undefined;
}

function hexToRgbTuple(hex?: string): [number, number, number] {
  const norm = normalizeHex(hex);
  if (!norm) return [24, 24, 27];
  return [
    parseInt(norm.slice(0, 2), 16),
    parseInt(norm.slice(2, 4), 16),
    parseInt(norm.slice(4, 6), 16),
  ];
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
}

function parseInlineRunsFromNode(node: TiptapNode): DocInlineRun[] {
  if (node.type === 'text') {
    const run: DocInlineRun = { text: node.text || '' };
    for (const mark of node.marks || []) {
      if (mark.type === 'bold') run.bold = true;
      else if (mark.type === 'italic') run.italic = true;
      else if (mark.type === 'underline') run.underline = true;
      else if (mark.type === 'strike') run.strike = true;
      else if (mark.type === 'code') run.code = true;
      else if (mark.type === 'highlight') {
        run.highlight = typeof mark.attrs?.color === 'string' ? mark.attrs.color : '#fef08a';
      } else if (mark.type === 'textStyle') {
        if (typeof mark.attrs?.color === 'string') run.color = mark.attrs.color;
        if (typeof mark.attrs?.fontFamily === 'string') run.fontFamily = mark.attrs.fontFamily;
        if (typeof mark.attrs?.fontSize === 'string') {
          const px = parseFloat(mark.attrs.fontSize);
          if (Number.isFinite(px) && px > 0) run.fontSizePt = Math.round(px * 0.75);
        }
      }
    }
    return [run];
  }
  if (node.type === 'hardBreak') return [{ text: '\n' }];
  const out: DocInlineRun[] = [];
  for (const child of node.content || []) {
    out.push(...parseInlineRunsFromNode(child));
  }
  return out;
}

function extractBlocksFromJson(root: TiptapNode): DocBlock[] {
  const blocks: DocBlock[] = [];
  for (const node of root.content || []) {
    const align = node.attrs?.textAlign as 'left' | 'center' | 'right' | 'justify' | undefined;
    if (node.type === 'heading') {
      const level = Math.min(3, Math.max(1, Number(node.attrs?.level) || 1)) as 1 | 2 | 3;
      blocks.push({ kind: 'heading', level, align, runs: parseInlineRunsFromNode(node) });
    } else if (node.type === 'paragraph') {
      blocks.push({ kind: 'paragraph', align, runs: parseInlineRunsFromNode(node) });
    } else if (node.type === 'blockquote') {
      blocks.push({ kind: 'blockquote', runs: parseInlineRunsFromNode(node) });
    } else if (node.type === 'horizontalRule') {
      blocks.push({ kind: 'divider' });
    } else if (node.type === 'image' && typeof node.attrs?.src === 'string') {
      blocks.push({
        kind: 'image',
        src: node.attrs.src,
        alt: typeof node.attrs.alt === 'string' ? node.attrs.alt : undefined,
      });
    } else if (node.type === 'bulletList') {
      const items = (node.content || []).map((li) => parseInlineRunsFromNode(li));
      blocks.push({ kind: 'bulletList', items });
    } else if (node.type === 'orderedList') {
      const items = (node.content || []).map((li) => parseInlineRunsFromNode(li));
      blocks.push({ kind: 'orderedList', items });
    } else if (node.type === 'taskList') {
      const items = (node.content || []).map((li) => ({
        checked: Boolean(li.attrs?.checked),
        runs: parseInlineRunsFromNode(li),
      }));
      blocks.push({ kind: 'taskList', items });
    } else if (node.type === 'table') {
      const rows = (node.content || []).map((tr) => ({
        isHeader: (tr.content || []).some((cell) => cell.type === 'tableHeader'),
        cells: (tr.content || []).map((cell) => parseInlineRunsFromNode(cell)),
      }));
      blocks.push({ kind: 'table', rows });
    } else if (node.content?.length) {
      blocks.push({ kind: 'paragraph', align, runs: parseInlineRunsFromNode(node) });
    }
  }
  return blocks;
}

function parseInlineRunsFromHtml(fragment: string): DocInlineRun[] {
  const runs: DocInlineRun[] = [];
  const tokenRe = /(<\/?(?:strong|b|em|i|u|s|del|code|br|span)[^>]*>)|([^<]+)/gi;
  let bold = false;
  let italic = false;
  let underline = false;
  let strike = false;
  let code = false;
  let match: RegExpExecArray | null;

  while ((match = tokenRe.exec(fragment)) !== null) {
    if (match[1]) {
      const tag = match[1].toLowerCase();
      if (tag.startsWith('<strong') || tag.startsWith('<b')) bold = true;
      else if (tag.startsWith('</strong') || tag.startsWith('</b')) bold = false;
      else if (tag.startsWith('<em') || tag.startsWith('<i')) italic = true;
      else if (tag.startsWith('</em') || tag.startsWith('</i')) italic = false;
      else if (tag.startsWith('<u')) underline = true;
      else if (tag.startsWith('</u')) underline = false;
      else if (tag.startsWith('<s') || tag.startsWith('<del')) strike = true;
      else if (tag.startsWith('</s') || tag.startsWith('</del')) strike = false;
      else if (tag.startsWith('<code')) code = true;
      else if (tag.startsWith('</code')) code = false;
      else if (tag.startsWith('<br')) runs.push({ text: '\n' });
    } else if (match[2]) {
      const txt = decodeHtmlEntities(match[2]);
      if (txt) runs.push({ text: txt, bold, italic, underline, strike, code });
    }
  }
  return runs;
}

function extractBlocksFromHtml(html: string): DocBlock[] {
  const blocks: DocBlock[] = [];
  const blockRe =
    /<(h1|h2|h3|p|blockquote|ul|ol|table)([^>]*)>([\s\S]*?)<\/\1>|<hr\s*\/?>|<img([^>]*)\/?>/gi;
  let match: RegExpExecArray | null;
  while ((match = blockRe.exec(html)) !== null) {
    const raw = match[0];
    if (raw.toLowerCase().startsWith('<hr')) {
      blocks.push({ kind: 'divider' });
      continue;
    }
    if (raw.toLowerCase().startsWith('<img')) {
      const srcMatch = /src=["']([^"']+)["']/i.exec(match[4] || '');
      if (srcMatch?.[1]) blocks.push({ kind: 'image', src: srcMatch[1] });
      continue;
    }
    const tag = match[1].toLowerCase();
    const attrs = match[2] || '';
    const inner = match[3] || '';
    const alignMatch = /text-align:\s*(left|center|right|justify)/i.exec(attrs);
    const align = alignMatch?.[1]?.toLowerCase() as 'left' | 'center' | 'right' | 'justify' | undefined;

    if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
      const level = Number(tag.slice(1)) as 1 | 2 | 3;
      blocks.push({ kind: 'heading', level, align, runs: parseInlineRunsFromHtml(inner) });
    } else if (tag === 'p') {
      blocks.push({ kind: 'paragraph', align, runs: parseInlineRunsFromHtml(inner) });
    } else if (tag === 'blockquote') {
      blocks.push({ kind: 'blockquote', runs: parseInlineRunsFromHtml(inner) });
    } else if (tag === 'ul' || tag === 'ol') {
      const isTask = /data-type=["']taskList["']/i.test(attrs);
      const liRe = /<li([^>]*)>([\s\S]*?)<\/li>/gi;
      if (isTask) {
        const items: { checked: boolean; runs: DocInlineRun[] }[] = [];
        let li: RegExpExecArray | null;
        while ((li = liRe.exec(inner)) !== null) {
          const checked = /data-checked=["']true["']/i.test(li[1] || '');
          items.push({ checked, runs: parseInlineRunsFromHtml(li[2]) });
        }
        blocks.push({ kind: 'taskList', items });
      } else {
        const items: DocInlineRun[][] = [];
        let li: RegExpExecArray | null;
        while ((li = liRe.exec(inner)) !== null) {
          items.push(parseInlineRunsFromHtml(li[2]));
        }
        blocks.push({ kind: tag === 'ol' ? 'orderedList' : 'bulletList', items });
      }
    } else if (tag === 'table') {
      const rows: { isHeader?: boolean; cells: DocInlineRun[][] }[] = [];
      const trRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
      let tr: RegExpExecArray | null;
      while ((tr = trRe.exec(inner)) !== null) {
        const cells: DocInlineRun[][] = [];
        let isHeader = false;
        const cellRe = /<(th|td)[^>]*>([\s\S]*?)<\/\1>/gi;
        let cell: RegExpExecArray | null;
        while ((cell = cellRe.exec(tr[1])) !== null) {
          if (cell[1].toLowerCase() === 'th') isHeader = true;
          cells.push(parseInlineRunsFromHtml(cell[2]));
        }
        if (cells.length) rows.push({ isHeader, cells });
      }
      if (rows.length) blocks.push({ kind: 'table', rows });
    }
  }
  return blocks;
}

export function extractDocBlocks(doc: StudioDocContent): DocBlock[] {
  if (doc.bodyJson && Array.isArray((doc.bodyJson as TiptapNode).content)) {
    return extractBlocksFromJson(doc.bodyJson as TiptapNode);
  }
  if (doc.bodyHtml) {
    return extractBlocksFromHtml(doc.bodyHtml);
  }
  return [];
}

export function extractDocOutline(doc: StudioDocContent): DocOutlineHeading[] {
  const blocks = extractDocBlocks(doc);
  const headings: DocOutlineHeading[] = [];
  let hIdx = 0;
  for (const block of blocks) {
    if (block.kind === 'heading') {
      const text = block.runs.map((r) => r.text).join('').trim();
      if (text) {
        headings.push({ index: hIdx, level: block.level, text });
      }
      hIdx += 1;
    }
  }
  return headings;
}

export function countDocWordsAndChars(doc: StudioDocContent): { words: number; chars: number } {
  const blocks = extractDocBlocks(doc);
  const text = blocks
    .map((b) => {
      if (b.kind === 'heading' || b.kind === 'paragraph' || b.kind === 'blockquote') {
        return b.runs.map((r) => r.text).join('');
      }
      if (b.kind === 'bulletList' || b.kind === 'orderedList') {
        return b.items.map((it) => it.map((r) => r.text).join('')).join(' ');
      }
      if (b.kind === 'taskList') {
        return b.items.map((it) => it.runs.map((r) => r.text).join('')).join(' ');
      }
      if (b.kind === 'table') {
        return b.rows.map((r) => r.cells.map((c) => c.map((x) => x.text).join('')).join(' ')).join(' ');
      }
      return '';
    })
    .join(' ')
    .trim();
  if (!text) return { words: 0, chars: 0 };
  return {
    words: text.split(/\s+/).filter(Boolean).length,
    chars: text.length,
  };
}

function mapDocxAlignment(align?: string) {
  if (align === 'center') return AlignmentType.CENTER;
  if (align === 'right') return AlignmentType.RIGHT;
  if (align === 'justify') return AlignmentType.JUSTIFIED;
  return AlignmentType.LEFT;
}

function toDocxRuns(runs: DocInlineRun[], defaultSizeHalfPt = 22, defaultColor = '1E293B'): TextRun[] {
  if (!runs.length) return [new TextRun({ text: '' })];
  return runs.map(
    (run) =>
      new TextRun({
        text: run.text,
        bold: run.bold,
        italics: run.italic,
        underline: run.underline ? {} : undefined,
        strike: run.strike,
        font: run.code ? 'Courier New' : run.fontFamily || 'Inter',
        size: run.fontSizePt ? run.fontSizePt * 2 : defaultSizeHalfPt,
        color: normalizeHex(run.color) || defaultColor,
      })
  );
}

function buildTokenRuns(template: string): (TextRun | typeof PageNumber.CURRENT | string)[] {
  // Split {{page}} and {{total_pages}} tokens for docx Header/Footer
  const parts = template.split(/(\{\{page\}\}|\{\{total_pages\}\})/g);
  return parts
    .filter(Boolean)
    .map((part) => {
      if (part === '{{page}}') {
        return new TextRun({ children: [PageNumber.CURRENT], size: 18, color: '64748B' });
      }
      if (part === '{{total_pages}}') {
        return new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 18, color: '64748B' });
      }
      return new TextRun({ text: part, size: 18, color: '64748B' });
    });
}

async function fetchImageBytes(src: string): Promise<{ data: Uint8Array; type: 'png' | 'jpg' | 'gif' } | null> {
  try {
    if (src.startsWith('data:image/')) {
      const match = /^data:image\/(png|jpeg|jpg|gif);base64,(.+)$/i.exec(src);
      if (!match) return null;
      const fmt = match[1].toLowerCase() === 'jpeg' || match[1].toLowerCase() === 'jpg' ? 'jpg' : match[1].toLowerCase() === 'gif' ? 'gif' : 'png';
      const binary = atob(match[2]);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return { data: bytes, type: fmt };
    }
    if (typeof fetch !== 'undefined') {
      const res = await fetch(src);
      if (!res.ok) return null;
      const mime = res.headers.get('content-type') || '';
      const type = mime.includes('jpeg') || mime.includes('jpg') ? 'jpg' : mime.includes('gif') ? 'gif' : 'png';
      return { data: new Uint8Array(await res.arrayBuffer()), type };
    }
  } catch {
    return null;
  }
  return null;
}

export async function exportDocToDocx(doc: StudioDocContent, title: string): Promise<Blob> {
  const blocks = extractDocBlocks(doc);
  const children: (Paragraph | Table)[] = [];

  for (const block of blocks) {
    if (block.kind === 'heading') {
      const heading =
        block.level === 1
          ? HeadingLevel.HEADING_1
          : block.level === 2
            ? HeadingLevel.HEADING_2
            : HeadingLevel.HEADING_3;
      const sizeHalfPt = block.level === 1 ? 44 : block.level === 2 ? 32 : 26;
      children.push(
        new Paragraph({
          heading,
          alignment: mapDocxAlignment(block.align),
          spacing: { before: 240, after: 120 },
          children: toDocxRuns(
            block.runs.map((r) => ({ ...r, bold: r.bold ?? true })),
            sizeHalfPt,
            '0F172A'
          ),
        })
      );
    } else if (block.kind === 'paragraph') {
      children.push(
        new Paragraph({
          alignment: mapDocxAlignment(block.align),
          spacing: { after: 140, line: 276 },
          children: toDocxRuns(block.runs),
        })
      );
    } else if (block.kind === 'blockquote') {
      children.push(
        new Paragraph({
          indent: { left: 420 },
          border: {
            left: { style: BorderStyle.SINGLE, size: 18, color: '0099FF', space: 12 },
          },
          shading: { type: ShadingType.CLEAR, fill: 'F1F5F9' },
          spacing: { before: 120, after: 160 },
          children: toDocxRuns(block.runs, 22, '334155'),
        })
      );
    } else if (block.kind === 'bulletList') {
      for (const itemRuns of block.items) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 80 },
            children: toDocxRuns(itemRuns),
          })
        );
      }
    } else if (block.kind === 'orderedList') {
      block.items.forEach((itemRuns, idx) => {
        children.push(
          new Paragraph({
            indent: { left: 360 },
            spacing: { after: 80 },
            children: [new TextRun({ text: `${idx + 1}. `, bold: true, size: 22, color: '0F172A' }), ...toDocxRuns(itemRuns)],
          })
        );
      });
    } else if (block.kind === 'taskList') {
      for (const item of block.items) {
        children.push(
          new Paragraph({
            indent: { left: 360 },
            spacing: { after: 80 },
            children: [
              new TextRun({ text: item.checked ? '☑ ' : '☐ ', size: 22, color: item.checked ? '22C55E' : '64748B' }),
              ...toDocxRuns(item.runs),
            ],
          })
        );
      }
    } else if (block.kind === 'divider') {
      children.push(
        new Paragraph({
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1', space: 4 } },
          spacing: { before: 120, after: 160 },
        })
      );
    } else if (block.kind === 'image') {
      const img = await fetchImageBytes(block.src);
      if (img) {
        children.push(
          new Paragraph({
            spacing: { before: 120, after: 160 },
            children: [
              new ImageRun({
                data: img.data,
                type: img.type,
                transformation: { width: 480, height: 300 },
              }),
            ],
          })
        );
      }
    } else if (block.kind === 'table' && block.rows.length) {
      const tableRows = block.rows.map(
        (r) =>
          new TableRow({
            tableHeader: r.isHeader,
            children: r.cells.map(
              (cellRuns) =>
                new TableCell({
                  shading: r.isHeader ? { type: ShadingType.CLEAR, fill: 'F1F5F9' } : undefined,
                  margins: { top: 100, bottom: 100, left: 140, right: 140 },
                  children: [
                    new Paragraph({
                      children: toDocxRuns(
                        r.isHeader ? cellRuns.map((c) => ({ ...c, bold: true })) : cellRuns,
                        20,
                        '0F172A'
                      ),
                    }),
                  ],
                })
            ),
          })
      );
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: tableRows,
        })
      );
      children.push(new Paragraph({ spacing: { after: 140 } }));
    }
  }

  if (!children.length) {
    children.push(new Paragraph({ children: [new TextRun({ text: title || '' })] }));
  }

  const docxDoc = new Document({
    title: title || 'Pixelify Document',
    creator: 'Pixelify Studio',
    sections: [
      {
        properties: {
          page: {
            size:
              doc.pageSize === 'letter'
                ? { width: 12240, height: 15840 }
                : { width: 11906, height: 16838 },
            margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
          },
        },
        headers: doc.showHeader
          ? {
              default: new Header({
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: buildTokenRuns(doc.headerText || title || '') as TextRun[],
                  }),
                ],
              }),
            }
          : undefined,
        footers: doc.showFooter
          ? {
              default: new Footer({
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: buildTokenRuns(doc.footerText || 'Page {{page}} of {{total_pages}}') as TextRun[],
                  }),
                ],
              }),
            }
          : undefined,
        children,
      },
    ],
  });

  if (typeof Packer.toBlob === 'function' && typeof Blob !== 'undefined') {
    try {
      return await Packer.toBlob(docxDoc);
    } catch {
      // Fallback for Node test environments
    }
  }
  const buf = await Packer.toBuffer(docxDoc);
  return new Blob([new Uint8Array(buf)], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

export async function exportDocToPdf(doc: StudioDocContent, title: string): Promise<Blob> {
  const format = doc.pageSize === 'letter' ? 'letter' : 'a4';
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const marginX = 54;
  const topY = 64;
  const bottomLimit = pageH - 58;
  const maxW = pageW - marginX * 2;
  let y = topY;

  const ensureSpace = (needed: number) => {
    if (y + needed > bottomLimit) {
      pdf.addPage();
      y = topY;
    }
  };

  const blocks = extractDocBlocks(doc);
  for (const block of blocks) {
    if (block.kind === 'heading') {
      const pt = block.level === 1 ? 22 : block.level === 2 ? 16 : 13;
      const lineH = pt * 1.3;
      const text = block.runs.map((r) => r.text).join('').trim();
      if (!text) continue;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(pt);
      const [r, g, b] = hexToRgbTuple(block.runs[0]?.color || '#0f172a');
      pdf.setTextColor(r, g, b);
      const lines = pdf.splitTextToSize(text, maxW) as string[];
      ensureSpace(lines.length * lineH + 12);
      y += 6;
      for (const line of lines) {
        const align = block.align === 'center' ? 'center' : block.align === 'right' ? 'right' : 'left';
        const tx = align === 'center' ? pageW / 2 : align === 'right' ? pageW - marginX : marginX;
        pdf.text(line, tx, y, { align });
        y += lineH;
      }
      y += 6;
    } else if (block.kind === 'paragraph') {
      const text = block.runs.map((r) => r.text).join('');
      if (!text.trim()) {
        y += 10;
        continue;
      }
      const hasBold = block.runs.some((r) => r.bold);
      const hasItalic = block.runs.some((r) => r.italic);
      pdf.setFont('helvetica', hasBold && hasItalic ? 'bolditalic' : hasBold ? 'bold' : hasItalic ? 'italic' : 'normal');
      pdf.setFontSize(11);
      const [r, g, b] = hexToRgbTuple(block.runs[0]?.color || '#1e293b');
      pdf.setTextColor(r, g, b);
      const lines = pdf.splitTextToSize(text, maxW) as string[];
      ensureSpace(lines.length * 16 + 6);
      const align = block.align === 'center' ? 'center' : block.align === 'right' ? 'right' : 'left';
      const tx = align === 'center' ? pageW / 2 : align === 'right' ? pageW - marginX : marginX;
      for (const line of lines) {
        ensureSpace(16);
        pdf.text(line, tx, y, { align });
        y += 16;
      }
      y += 6;
    } else if (block.kind === 'blockquote') {
      const text = block.runs.map((r) => r.text).join('').trim();
      if (!text) continue;
      pdf.setFont('helvetica', 'italic');
      pdf.setFontSize(11);
      const lines = pdf.splitTextToSize(text, maxW - 20) as string[];
      const boxH = lines.length * 16 + 12;
      ensureSpace(boxH + 8);
      pdf.setFillColor(241, 245, 249);
      pdf.rect(marginX, y - 10, maxW, boxH, 'F');
      pdf.setFillColor(0, 153, 255);
      pdf.rect(marginX, y - 10, 3, boxH, 'F');
      pdf.setTextColor(51, 65, 85);
      for (const line of lines) {
        pdf.text(line, marginX + 12, y + 2);
        y += 16;
      }
      y += 12;
    } else if (block.kind === 'bulletList' || block.kind === 'orderedList' || block.kind === 'taskList') {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(11);
      pdf.setTextColor(30, 41, 59);
      block.items.forEach((item, idx) => {
        const prefix =
          block.kind === 'orderedList'
            ? `${idx + 1}. `
            : block.kind === 'taskList'
              ? `${(item as { checked: boolean }).checked ? '[x]' : '[ ]'} `
              : '• ';
        const text =
          block.kind === 'taskList'
            ? (item as { runs: DocInlineRun[] }).runs.map((r) => r.text).join('')
            : (item as DocInlineRun[]).map((r) => r.text).join('');
        const lines = pdf.splitTextToSize(`${prefix}${text}`, maxW - 14) as string[];
        for (const line of lines) {
          ensureSpace(16);
          pdf.text(line, marginX + 10, y);
          y += 16;
        }
      });
      y += 6;
    } else if (block.kind === 'divider') {
      ensureSpace(18);
      pdf.setDrawColor(203, 213, 225);
      pdf.setLineWidth(0.8);
      pdf.line(marginX, y, pageW - marginX, y);
      y += 14;
    } else if (block.kind === 'table' && block.rows.length) {
      const colCount = Math.max(1, ...block.rows.map((r) => r.cells.length));
      const colW = maxW / colCount;
      for (const row of block.rows) {
        const wrappedCells = row.cells.map((c) =>
          pdf.splitTextToSize(c.map((x) => x.text).join(''), Math.max(24, colW - 10)) as string[]
        );
        const maxLines = Math.max(1, ...wrappedCells.map((l) => l.length));
        const rowH = maxLines * 14 + 10;
        ensureSpace(rowH + 4);
        row.cells.forEach((_, cIdx) => {
          const cx = marginX + cIdx * colW;
          if (row.isHeader) {
            pdf.setFillColor(241, 245, 249);
            pdf.rect(cx, y - 10, colW, rowH, 'FD');
          } else {
            pdf.setDrawColor(203, 213, 225);
            pdf.rect(cx, y - 10, colW, rowH, 'S');
          }
          pdf.setFont('helvetica', row.isHeader ? 'bold' : 'normal');
          pdf.setFontSize(10);
          pdf.setTextColor(15, 23, 42);
          (wrappedCells[cIdx] || []).forEach((ln, lIdx) => {
            pdf.text(ln, cx + 5, y + 2 + lIdx * 14);
          });
        });
        y += rowH;
      }
      y += 10;
    }
  }

  // Stamp Header & Footer across all pages
  const totalPages = pdf.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(100, 116, 139);
    if (doc.showHeader && (doc.headerText || title)) {
      const headerLine = (doc.headerText || title)
        .replace(/\{\{page\}\}/g, String(p))
        .replace(/\{\{total_pages\}\}/g, String(totalPages));
      pdf.text(headerLine, pageW - marginX, 34, { align: 'right' });
    }
    if (doc.showFooter && doc.footerText) {
      const footerLine = doc.footerText
        .replace(/\{\{page\}\}/g, String(p))
        .replace(/\{\{total_pages\}\}/g, String(totalPages));
      pdf.text(footerLine, pageW / 2, pageH - 28, { align: 'center' });
    }
  }

  return pdf.output('blob');
}

export function exportDocToMarkdown(doc: StudioDocContent, title: string): Blob {
  const blocks = extractDocBlocks(doc);
  const lines: string[] = [];
  if (doc.showHeader && doc.headerText) lines.push(`<!-- Header: ${doc.headerText} -->`, '');
  for (const block of blocks) {
    if (block.kind === 'heading') {
      lines.push(`${'#'.repeat(block.level)} ${block.runs.map((r) => r.text).join('')}`, '');
    } else if (block.kind === 'paragraph') {
      const text = block.runs
        .map((r) => {
          let t = r.text;
          if (r.bold) t = `**${t}**`;
          if (r.italic) t = `*${t}*`;
          if (r.strike) t = `~~${t}~~`;
          return t;
        })
        .join('');
      lines.push(text, '');
    } else if (block.kind === 'blockquote') {
      lines.push(`> ${block.runs.map((r) => r.text).join('')}`, '');
    } else if (block.kind === 'bulletList') {
      block.items.forEach((it) => lines.push(`- ${it.map((r) => r.text).join('')}`));
      lines.push('');
    } else if (block.kind === 'orderedList') {
      block.items.forEach((it, idx) => lines.push(`${idx + 1}. ${it.map((r) => r.text).join('')}`));
      lines.push('');
    } else if (block.kind === 'taskList') {
      block.items.forEach((it) => lines.push(`- [${it.checked ? 'x' : ' '}] ${it.runs.map((r) => r.text).join('')}`));
      lines.push('');
    } else if (block.kind === 'divider') {
      lines.push('---', '');
    } else if (block.kind === 'table' && block.rows.length) {
      block.rows.forEach((row, rIdx) => {
        lines.push(`| ${row.cells.map((c) => c.map((x) => x.text).join('')).join(' | ')} |`);
        if (rIdx === 0) lines.push(`| ${row.cells.map(() => '---').join(' | ')} |`);
      });
      lines.push('');
    } else if (block.kind === 'image') {
      lines.push(`![${block.alt || 'image'}](${block.src})`, '');
    }
  }
  if (doc.showFooter && doc.footerText) lines.push(`<!-- Footer: ${doc.footerText} -->`);
  return new Blob([lines.join('\n') || `# ${title}\n`], { type: 'text/markdown;charset=utf-8' });
}

export function exportDocToHtml(doc: StudioDocContent, title: string): Blob {
  const safeTitle = title.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
  <style>
    body { font-family: Inter, -apple-system, sans-serif; color: #0f172a; max-width: 816px; margin: 40px auto; padding: 0 32px; line-height: 1.6; }
    header { font-size: 12px; color: #64748b; text-align: right; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px; margin-bottom: 24px; }
    footer { font-size: 12px; color: #64748b; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 8px; margin-top: 32px; }
    h1 { font-size: 28px; margin: 0 0 12px; }
    h2 { font-size: 20px; margin: 20px 0 8px; }
    h3 { font-size: 16px; margin: 16px 0 6px; }
    blockquote { border-left: 3px solid #0099ff; background: #f1f5f9; padding: 10px 14px; margin: 12px 0; border-radius: 0 8px 8px 0; }
    table { width: 100%; border-collapse: collapse; margin: 14px 0; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
    th { background: #f1f5f9; }
    img { max-width: 100%; border-radius: 8px; }
  </style>
</head>
<body>
  ${doc.showHeader && doc.headerText ? `<header>${stripTags(doc.headerText)}</header>` : ''}
  <main>${doc.bodyHtml || ''}</main>
  ${doc.showFooter && doc.footerText ? `<footer>${stripTags(doc.footerText)}</footer>` : ''}
</body>
</html>`;
  return new Blob([html], { type: 'text/html;charset=utf-8' });
}
