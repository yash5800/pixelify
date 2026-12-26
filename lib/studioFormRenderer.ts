import type { FormField, FormFieldKind, FormSpec } from '../components/bgremove/elementSpecs';
import { isLightBackground } from './studioTypes';

const xmlEsc = (v: string): string =>
  v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const num = (v: number): string => (Math.round(v * 10) / 10).toString();

export const FORM_FIELD_TYPES: { kind: FormFieldKind; label: string }[] = [
  { kind: 'text', label: 'Short answer' },
  { kind: 'textarea', label: 'Paragraph' },
  { kind: 'email', label: 'Email' },
  { kind: 'phone', label: 'Phone' },
  { kind: 'number', label: 'Number' },
  { kind: 'radio', label: 'Multiple choice' },
  { kind: 'multiselect', label: 'Checkboxes' },
  { kind: 'checkbox', label: 'Single checkbox' },
  { kind: 'select', label: 'Drop-down' },
  { kind: 'file', label: 'File upload' },
  { kind: 'scale', label: 'Linear scale' },
  { kind: 'rating', label: 'Rating' },
  { kind: 'radio-grid', label: 'Multiple-choice grid' },
  { kind: 'checkbox-grid', label: 'Tick box grid' },
  { kind: 'date', label: 'Date' },
  { kind: 'time', label: 'Time' },
  { kind: 'toggle', label: 'Toggle switch' },
  { kind: 'signature', label: 'Signature box' },
  { kind: 'heading', label: 'Section heading' },
  { kind: 'divider', label: 'Divider' },
  { kind: 'button', label: 'Submit button' },
];

function fieldHeight(field: FormField, gap: number): number {
  switch (field.kind) {
    case 'divider':
      return 12 + gap * 0.4;
    case 'heading':
      return 28 + gap * 0.5;
    case 'textarea':
      return 64 + (field.helperText ? 14 : 0) + gap;
    case 'signature':
    case 'file':
      return 60 + (field.helperText ? 14 : 0) + gap;
    case 'button':
      return 42 + gap;
    case 'scale':
      return 56 + (field.helperText ? 12 : 0) + gap;
    case 'radio-grid':
    case 'checkbox-grid': {
      const rowCount = field.rows?.length ? field.rows.length : 3;
      return 44 + rowCount * 24 + (field.helperText ? 12 : 0) + gap;
    }
    case 'checkbox':
    case 'multiselect':
    case 'radio':
    case 'toggle': {
      const opts = field.options?.length ? field.options.length : 1;
      return 22 + opts * 20 + (field.helperText ? 12 : 0) + gap;
    }
    case 'rating':
      return 44 + (field.helperText ? 12 : 0) + gap;
    default:
      return 52 + (field.helperText || field.errorMessage ? 14 : 0) + gap;
  }
}

export function renderFormToSvg(
  spec: FormSpec,
  width = 420,
  canvasBg?: string
): { width: number; height: number; svg: string } {
  const w = Math.max(260, Math.round(width));
  const isTransparent = spec.variant === 'minimal' || spec.backgroundColor === 'transparent';
  const effectiveBg = isTransparent
    ? canvasBg || (spec.tone === 'light' ? '#ffffff' : '#14161c')
    : spec.backgroundColor || (spec.tone === 'light' ? '#ffffff' : spec.tone === 'dark' ? '#14161c' : canvasBg || '#14161c');
  const isLight =
    spec.tone === 'light' && !isTransparent
      ? true
      : spec.tone === 'dark' && !isTransparent
        ? false
        : isLightBackground(effectiveBg);
  const accent = spec.accentColor || '#0099ff';
  const cardBg = isTransparent
    ? 'transparent'
    : spec.backgroundColor || (isLight ? '#ffffff' : '#14161c');
  const borderCol =
    spec.borderColor || (isLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.12)');
  const inputBg = isLight ? 'rgba(15,23,42,0.045)' : 'rgba(255,255,255,0.06)';
  const inputBorder = isLight ? 'rgba(15,23,42,0.14)' : 'rgba(255,255,255,0.14)';
  const textMain = spec.textColor || (isLight ? '#0f172a' : '#f8fafc');
  const textMuted = isLight ? 'rgba(15,23,42,0.58)' : 'rgba(255,255,255,0.62)';
  const radius = spec.borderRadius ?? 16;
  const gap = spec.spacing === 'compact' ? 8 : spec.spacing === 'relaxed' ? 18 : 12;
  const cols = spec.columns === 2 ? 2 : 1;
  const padX = spec.variant === 'minimal' ? 8 : 22;
  const splitOffset = spec.variant === 'split' ? Math.round(w * 0.28) : 0;
  const contentX = splitOffset + padX;
  const contentW = Math.max(160, w - splitOffset - padX * 2);

  const isCorporate = spec.templateStyle === 'corporate-sections';
  const sectionBarBg = spec.sectionBarColor || accent;
  const titleFont = spec.titleFont || 'Plus Jakarta Sans';
  const bodyFont = spec.bodyFont || 'Inter';
  const titlePx = Math.max(14, Math.min(36, spec.titleSize ?? 18));
  const bodyPx = Math.max(9.5, Math.min(20, spec.fontSize ?? 11.5));
  let sectionCounter = 0;
  const headerBandH = spec.headerBg ? (spec.title ? titlePx + 28 : 0) + (spec.description ? bodyPx + 12 : 0) + 18 : 0;

  let y = spec.variant === 'minimal' ? 12 : 24;
  const parts: string[] = [];

  if (spec.title) {
    parts.push(
      `<text x="${isCorporate ? w / 2 : contentX}" y="${y + titlePx}" ${isCorporate ? 'text-anchor="middle"' : ''} font-family="${xmlEsc(titleFont)}, Inter, sans-serif" font-size="${titlePx}" font-weight="800" fill="${textMain}">${xmlEsc(spec.title)}</text>`
    );
    y += titlePx + 10;
  }
  if (spec.description) {
    parts.push(
      `<text x="${isCorporate ? w / 2 : contentX}" y="${y + bodyPx}" ${isCorporate ? 'text-anchor="middle"' : ''} font-family="${xmlEsc(bodyFont)}, Inter, sans-serif" font-size="${bodyPx}" ${spec.templateStyle === 'pastel-gradient' ? 'font-style="italic"' : ''} fill="${textMuted}">${xmlEsc(spec.description)}</text>`
    );
    y += bodyPx + 10;
  }
  if (spec.title || spec.description) y += spec.headerBg ? 14 : 6;

  // Lay out fields in 1 or 2 columns
  let i = 0;
  while (i < spec.fields.length) {
    const f1 = spec.fields[i];
    const spanFull =
      cols === 1 ||
      f1.colSpan === 2 ||
      f1.kind === 'divider' ||
      f1.kind === 'heading' ||
      f1.kind === 'button' ||
      f1.kind === 'textarea' ||
      f1.kind === 'signature' ||
      f1.kind === 'file' ||
      f1.kind === 'scale' ||
      f1.kind === 'radio-grid' ||
      f1.kind === 'checkbox-grid';

    const rowFields: { field: FormField; x: number; fw: number }[] = [];
    if (spanFull) {
      rowFields.push({ field: f1, x: contentX, fw: contentW });
      i += 1;
    } else {
      const colW = (contentW - 12) / 2;
      rowFields.push({ field: f1, x: contentX, fw: colW });
      const f2 = spec.fields[i + 1];
      if (
        f2 &&
        f2.colSpan !== 2 &&
        f2.kind !== 'divider' &&
        f2.kind !== 'heading' &&
        f2.kind !== 'button' &&
        f2.kind !== 'textarea' &&
        f2.kind !== 'signature' &&
        f2.kind !== 'file' &&
        f2.kind !== 'scale' &&
        f2.kind !== 'radio-grid' &&
        f2.kind !== 'checkbox-grid'
      ) {
        rowFields.push({ field: f2, x: contentX + colW + 12, fw: colW });
        i += 2;
      } else {
        i += 1;
      }
    }

    let maxRowH = 0;
    for (const { field, x, fw } of rowFields) {
      const h = fieldHeight(field, gap);
      if (h > maxRowH) maxRowH = h;
      let fy = y;
      const showError = Boolean(spec.showValidationPreview && (field.required || (field.validation && field.validation !== 'none')));

      if (field.kind === 'divider') {
        parts.push(
          `<line x1="${x}" y1="${fy + 6}" x2="${x + fw}" y2="${fy + 6}" stroke="${borderCol}" stroke-width="1"/>`
        );
        continue;
      }
      if (field.kind === 'heading') {
        if (isCorporate) {
          sectionCounter += 1;
          parts.push(
            `<rect x="${x}" y="${fy + 2}" width="${fw}" height="22" rx="3" fill="${xmlEsc(sectionBarBg)}" fill-opacity="0.12" stroke="${xmlEsc(sectionBarBg)}" stroke-opacity="0.35"/>`,
            `<rect x="${x}" y="${fy + 2}" width="78" height="22" rx="3" fill="${xmlEsc(sectionBarBg)}"/>`,
            `<text x="${x + 10}" y="${fy + 16}" font-family="Inter, sans-serif" font-size="10" font-weight="700" fill="#ffffff">SECTION ${sectionCounter}</text>`,
            `<text x="${x + 88}" y="${fy + 16}" font-family="Plus Jakarta Sans, Inter, sans-serif" font-size="11" font-weight="700" fill="${xmlEsc(sectionBarBg)}">${xmlEsc(field.label.toUpperCase())}</text>`
          );
        } else {
          parts.push(
            `<text x="${x}" y="${fy + 18}" font-family="Plus Jakarta Sans, Inter, sans-serif" font-size="14" font-weight="700" fill="${textMain}">${xmlEsc(field.label)}</text>`
          );
        }
        continue;
      }
      if (field.kind === 'button') {
        parts.push(
          `<rect x="${x}" y="${fy + 4}" width="${fw}" height="36" rx="10" fill="${xmlEsc(accent)}"/>`,
          `<text x="${x + fw / 2}" y="${fy + 26}" text-anchor="middle" font-family="Inter, sans-serif" font-size="13" font-weight="700" fill="#ffffff">${xmlEsc(field.label || 'Submit')}</text>`
        );
        continue;
      }

      // Field label + required asterisk
      parts.push(
        `<text x="${x}" y="${fy + 11}" font-family="${xmlEsc(bodyFont)}, Inter, sans-serif" font-size="${bodyPx}" font-weight="600" fill="${textMain}">${xmlEsc(field.label)}${field.required ? ' <tspan fill="#ff5577">*</tspan>' : ''}</text>`
      );
      fy += 17;

      if (field.kind === 'textarea') {
        parts.push(
          `<rect x="${x}" y="${fy}" width="${fw}" height="44" rx="8" fill="${inputBg}" stroke="${showError ? '#ff5577' : inputBorder}" stroke-width="1"/>`,
          `<text x="${x + 10}" y="${fy + 18}" font-family="Inter, sans-serif" font-size="11.5" fill="${textMuted}">${xmlEsc(field.placeholder || '')}</text>`
        );
        fy += 48;
      } else if (field.kind === 'select') {
        parts.push(
          `<rect x="${x}" y="${fy}" width="${fw}" height="32" rx="8" fill="${inputBg}" stroke="${showError ? '#ff5577' : inputBorder}" stroke-width="1"/>`,
          `<text x="${x + 10}" y="${fy + 20}" font-family="Inter, sans-serif" font-size="11.5" fill="${textMuted}">${xmlEsc(field.options?.[0] || field.placeholder || 'Select an option')}</text>`,
          `<path d="M ${x + fw - 18} ${fy + 14} L ${x + fw - 13} ${fy + 19} L ${x + fw - 8} ${fy + 14}" fill="none" stroke="${textMuted}" stroke-width="1.6" stroke-linecap="round"/>`
        );
        fy += 36;
      } else if (field.kind === 'checkbox') {
        const active = field.defaultValue === true;
        parts.push(
          `<rect x="${x}" y="${fy + 2}" width="14" height="14" rx="4" fill="${active ? accent : inputBg}" stroke="${active ? accent : inputBorder}" stroke-width="1.2"/>`,
          `<text x="${x + 21}" y="${fy + 13}" font-family="Inter, sans-serif" font-size="11.5" fill="${textMain}" opacity="0.88">${xmlEsc(field.placeholder || field.label)}</text>`
        );
        fy += 20;
      } else if (field.kind === 'radio' || field.kind === 'multiselect') {
        const opts = field.options?.length ? field.options : [field.placeholder || field.label];
        opts.forEach((opt, idx) => {
          const oy = fy + idx * 20;
          const active = idx === 0 && field.defaultValue === true;
          const isMulti = field.kind === 'multiselect';
          parts.push(
            `<rect x="${x}" y="${oy + 2}" width="14" height="14" rx="${isMulti ? 4 : 7}" fill="${active ? accent : inputBg}" stroke="${active ? accent : inputBorder}" stroke-width="1.2"/>`,
            `<text x="${x + 21}" y="${oy + 13}" font-family="Inter, sans-serif" font-size="11.5" fill="${textMain}" opacity="0.88">${xmlEsc(opt)}</text>`
          );
        });
        fy += opts.length * 20 + 4;
      } else if (field.kind === 'toggle') {
        const on = field.defaultValue === true;
        parts.push(
          `<rect x="${x}" y="${fy + 2}" width="34" height="18" rx="9" fill="${on ? accent : inputBorder}"/>`,
          `<circle cx="${on ? x + 25 : x + 9}" cy="${fy + 11}" r="6.5" fill="#ffffff"/>`,
          `<text x="${x + 42}" y="${fy + 15}" font-family="Inter, sans-serif" font-size="11.5" fill="${textMuted}">${xmlEsc(field.placeholder || 'Enabled')}</text>`
        );
        fy += 24;
      } else if (field.kind === 'rating') {
        for (let s = 0; s < 5; s += 1) {
          const cx = x + 10 + s * 22;
          const cy = fy + 11;
          const pts: string[] = [];
          for (let p = 0; p < 10; p += 1) {
            const ang = (Math.PI / 5) * p - Math.PI / 2;
            const r = p % 2 === 0 ? 8 : 3.6;
            pts.push(`${num(cx + Math.cos(ang) * r)},${num(cy + Math.sin(ang) * r)}`);
          }
          parts.push(`<polygon points="${pts.join(' ')}" fill="${s < 4 ? '#fbbf24' : inputBorder}"/>`);
        }
        fy += 26;
      } else if (field.kind === 'scale') {
        const minV = field.scaleMin ?? 1;
        const maxV = Math.max(minV + 1, field.scaleMax ?? 5);
        const count = Math.min(10, maxV - minV + 1);
        const stepW = fw / count;
        for (let k = 0; k < count; k += 1) {
          const cx = x + stepW * k + stepW / 2;
          parts.push(
            `<text x="${num(cx)}" y="${fy + 10}" text-anchor="middle" font-family="${xmlEsc(bodyFont)}, Inter, sans-serif" font-size="9.5" fill="${textMuted}">${minV + k}</text>`,
            `<circle cx="${num(cx)}" cy="${fy + 24}" r="7" fill="${inputBg}" stroke="${k === Math.floor(count / 2) ? accent : inputBorder}" stroke-width="1.3"/>`
          );
        }
        if (field.scaleMinLabel) {
          parts.push(`<text x="${x}" y="${fy + 38}" font-family="${xmlEsc(bodyFont)}, Inter, sans-serif" font-size="9" fill="${textMuted}">${xmlEsc(field.scaleMinLabel)}</text>`);
        }
        if (field.scaleMaxLabel) {
          parts.push(`<text x="${x + fw}" y="${fy + 38}" text-anchor="end" font-family="${xmlEsc(bodyFont)}, Inter, sans-serif" font-size="9" fill="${textMuted}">${xmlEsc(field.scaleMaxLabel)}</text>`);
        }
        fy += 42;
      } else if (field.kind === 'radio-grid' || field.kind === 'checkbox-grid') {
        const rows = field.rows?.length ? field.rows : ['Row 1', 'Row 2', 'Row 3'];
        const colsList = field.options?.length ? field.options : ['1', '2', '3', '4'];
        const labelW = Math.min(110, fw * 0.34);
        const colW = (fw - labelW) / Math.max(1, colsList.length);
        colsList.forEach((cLabel, ci) => {
          const cx = x + labelW + colW * ci + colW / 2;
          parts.push(
            `<text x="${num(cx)}" y="${fy + 11}" text-anchor="middle" font-family="${xmlEsc(bodyFont)}, Inter, sans-serif" font-size="9" font-weight="600" fill="${textMuted}">${xmlEsc(cLabel.slice(0, 10))}</text>`
          );
        });
        rows.forEach((rLabel, ri) => {
          const ry = fy + 22 + ri * 24;
          parts.push(
            `<rect x="${x}" y="${ry - 6}" width="${fw}" height="20" rx="4" fill="${inputBg}" opacity="0.65"/>`,
            `<text x="${x + 6}" y="${ry + 7}" font-family="${xmlEsc(bodyFont)}, Inter, sans-serif" font-size="9.5" fill="${textMain}">${xmlEsc(rLabel.slice(0, 18))}</text>`
          );
          colsList.forEach((_, ci) => {
            const cx = x + labelW + colW * ci + colW / 2;
            if (field.kind === 'radio-grid') {
              parts.push(`<circle cx="${num(cx)}" cy="${ry + 4}" r="5" fill="none" stroke="${inputBorder}" stroke-width="1.2"/>`);
            } else {
              parts.push(`<rect x="${num(cx - 5)}" y="${ry - 1}" width="10" height="10" rx="2.5" fill="none" stroke="${inputBorder}" stroke-width="1.2"/>`);
            }
          });
        });
        fy += 24 + rows.length * 24;
      } else if (field.kind === 'time') {
        parts.push(
          `<rect x="${x}" y="${fy}" width="${fw}" height="32" rx="8" fill="${inputBg}" stroke="${showError ? '#ff5577' : inputBorder}" stroke-width="1"/>`,
          `<text x="${x + 10}" y="${fy + 20}" font-family="${xmlEsc(bodyFont)}, Inter, sans-serif" font-size="${bodyPx}" fill="${textMuted}">${xmlEsc(field.placeholder || '--:--')}</text>`
        );
        fy += 36;
      } else if (field.kind === 'file') {
        parts.push(
          `<rect x="${x}" y="${fy}" width="${fw}" height="40" rx="8" fill="${inputBg}" stroke="${inputBorder}" stroke-dasharray="4 3" stroke-width="1.2"/>`,
          `<text x="${x + fw / 2}" y="${fy + 24}" text-anchor="middle" font-family="Inter, sans-serif" font-size="11" fill="${textMuted}">${xmlEsc(field.placeholder || 'Drop file or click to upload')}</text>`
        );
        fy += 44;
      } else if (field.kind === 'signature') {
        parts.push(
          `<rect x="${x}" y="${fy}" width="${fw}" height="40" rx="8" fill="${inputBg}" stroke="${inputBorder}" stroke-width="1"/>`,
          `<path d="M ${x + 14} ${fy + 28} C ${x + 30} ${fy + 8}, ${x + 44} ${fy + 34}, ${x + 62} ${fy + 20} C ${x + 76} ${fy + 10}, ${x + 92} ${fy + 30}, ${x + 114} ${fy + 16}" fill="none" stroke="${accent}" stroke-width="2" stroke-linecap="round"/>`
        );
        fy += 44;
      } else {
        parts.push(
          `<rect x="${x}" y="${fy}" width="${fw}" height="32" rx="8" fill="${inputBg}" stroke="${showError ? '#ff5577' : inputBorder}" stroke-width="1"/>`,
          `<text x="${x + 10}" y="${fy + 20}" font-family="Inter, sans-serif" font-size="11.5" fill="${textMuted}">${xmlEsc(field.placeholder || '')}</text>`
        );
        fy += 36;
      }

      if (showError) {
        parts.push(
          `<text x="${x}" y="${fy + 10}" font-family="Inter, sans-serif" font-size="10" fill="#ff5577">${xmlEsc(field.errorMessage || `${field.label} is required`)}</text>`
        );
      } else if (field.helperText) {
        parts.push(
          `<text x="${x}" y="${fy + 10}" font-family="Inter, sans-serif" font-size="10" fill="${textMuted}">${xmlEsc(field.helperText)}</text>`
        );
      }
    }

    y += maxRowH;
  }

  const h = Math.max(140, Math.round(y + (spec.variant === 'minimal' ? 12 : 20)));
  const bgNodes: string[] = [];

  if (spec.variant !== 'minimal' && cardBg !== 'transparent') {
    bgNodes.push(
      `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="${radius}" fill="${xmlEsc(cardBg)}" stroke="${xmlEsc(borderCol)}" stroke-width="1"/>`
    );
  }
  if (spec.headerBg && headerBandH > 0) {
    bgNodes.push(
      `<rect x="1" y="1" width="${w - 2}" height="${Math.min(h - 2, headerBandH)}" rx="${Math.max(0, radius - 1)}" fill="${xmlEsc(spec.headerBg)}"/>`,
      isCorporate
        ? `<line x1="1" y1="${headerBandH}" x2="${w - 1}" y2="${headerBandH}" stroke="${xmlEsc(sectionBarBg)}" stroke-width="2"/>`
        : ''
    );
  }
  if (spec.variant === 'split' && splitOffset > 0) {
    bgNodes.push(
      `<rect x="1" y="1" width="${splitOffset}" height="${h - 2}" rx="${Math.max(0, radius - 1)}" fill="${xmlEsc(accent)}" opacity="0.18"/>`,
      `<line x1="${splitOffset}" y1="0" x2="${splitOffset}" y2="${h}" stroke="${xmlEsc(borderCol)}" stroke-width="1"/>`
    );
  }

  return {
    width: w,
    height: h,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${bgNodes.join('')}${parts.join('')}</svg>`,
  };
}
