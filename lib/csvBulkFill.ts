// ─────────────────────────────────────────────────────────────
// CSV bulk fill (Canvix+Doory port, Wave 1 — Task 7).
// Pure logic only — no React, no storage: the caller supplies the
// save function (StudioEditor wires it to saveLocalProject).
//
// Semantics (spec Review Focus #3):
//  - Cap: BULK_CSV_ROW_CAP = 100 data rows (partner decision;
//    Canvix upstream allows 500 — Pixelify caps lower for device).
//  - Headers must provide every template field key, else a hard
//    error listing the missing keys — nothing is created.
//  - Bad data rows (blank, repeated header, duplicate of an
//    earlier row, missing value, wrong field count) are reported
//    per-row and skipped; valid rows are kept.
//  - Saves run strictly sequentially with a progress callback.
//    Cancelling stops before the next row; projects already
//    created REMAIN (never rolled back) and the result says so.
//  - The source template is never mutated: filling delegates to
//    fillTemplateFields (Task 6), which deep-clones layers.
// Row numbers in errors/results are 1-based DATA row numbers
// (first row under the header = row 1), so parse errors and
// bulk-fill failures use the same numbering. Kept rows carry their
// original CSV row number (ParseBulkCsvResult.rowNumbers, parallel
// to `rows`) through bulkFillProjects so failures after skipped
// parse-error rows still name the CSV row the user must fix.
// ─────────────────────────────────────────────────────────────

import { fillTemplateFields, type TemplateField } from './templateFields';
import type { StudioLayer } from './studioTypes';

/** Partner-decided first-release cap: 100 rows per bulk fill. */
export const BULK_CSV_ROW_CAP = 100;

export interface BulkCsvRowError {
  row: number;
  message: string;
}

export interface ParseBulkCsvResult {
  rows: Record<string, string>[];
  /** Original 1-based CSV data-row number per kept row, parallel to `rows`. */
  rowNumbers: number[];
  errors: BulkCsvRowError[];
  /** True when more valid rows existed than the cap kept. */
  truncated: boolean;
}

/** Structural minimum a bulk-fill template must expose. */
type FillableLayer = Pick<StudioLayer, 'text' | 'table'>;

export interface BulkFillTemplate<L extends FillableLayer = FillableLayer> {
  title?: string;
  bg?: string;
  layers: readonly L[];
  additionalPages?: readonly { background?: string; layers: readonly L[] }[];
  fields?: readonly TemplateField[];
}

/** One filled project handed to the caller's save function. */
export interface BulkFilledProject<L extends FillableLayer = FillableLayer> {
  /** `<template title> — <first field value>` (whitespace-collapsed, ≤80 chars). */
  name: string;
  /** 1-based data row number this project was filled from. */
  row: number;
  values: Record<string, string>;
  pages: { background: string; layers: L[] }[];
}

export interface BulkFillProgress {
  /** 1-based data row just attempted. */
  row: number;
  /** Rows attempted so far (created + failed). */
  done: number;
  total: number;
  created: number;
  failed: number;
}

export interface BulkFillResult {
  created: number;
  failed: { row: number; message: string }[];
  /** True when stopped early by a cancel request; `created` projects remain saved. */
  cancelled: boolean;
}

// ── CSV tokenizer (hand-rolled: quoted fields, "" escapes, CRLF/LF/CR) ──

function parseCsvRecords(text: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let field = '';
  let inQuotes = false;
  // Whether the current record has any content at all — distinguishes a
  // trailing newline at EOF (no extra record) from a blank line.
  let recordDirty = false;

  const endField = () => {
    record.push(field);
    field = '';
  };
  const endRecord = () => {
    endField();
    records.push(record);
    record = [];
    recordDirty = false;
  };

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"' && field === '') {
      inQuotes = true;
      recordDirty = true;
    } else if (ch === ',') {
      recordDirty = true;
      endField();
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      // Every terminator ends a record — an empty line yields a ['']
      // record so the validator can report it as a blank data row.
      endRecord();
    } else {
      field += ch;
      recordDirty = true;
    }
  }
  // Flush the final unterminated record. Input ending exactly on a
  // terminator (trailing newline) leaves nothing pending, so no
  // phantom blank row is produced.
  if (field !== '' || record.length > 0 || recordDirty) {
    endRecord();
  }
  return records;
}

// ── parse + validate ──────────────────────────────────────────

/**
 * Parses CSV text against the template's field list.
 *
 * Hard errors (thrown — nothing is created):
 *  - no fields supplied, empty CSV, duplicate header names, or
 *    headers missing any required field key (listed by key).
 * Header matching trims whitespace and is case-insensitive; row
 * objects are keyed by the canonical field keys. Extra columns
 * are ignored. Cell values are trimmed.
 *
 * Per-row errors (returned in `errors`, row skipped): blank rows,
 * rows repeating the header, rows duplicating an earlier valid
 * row, rows missing a value for a required field, and rows whose
 * field count differs from the header's.
 */
export function parseBulkCsv(
  text: string,
  fields: readonly TemplateField[],
  cap: number = BULK_CSV_ROW_CAP
): ParseBulkCsvResult {
  if (!fields || fields.length === 0) {
    throw new Error('Bulk fill needs a template with fields — no fields were provided.');
  }
  const source = text.startsWith('\uFEFF') ? text.slice(1) : text;
  const records = parseCsvRecords(source);
  const headerRecord = records[0] || [];
  const headers = headerRecord.map((h) => h.trim());

  const seenHeaders = new Set<string>();
  const duplicateHeaders: string[] = [];
  for (const header of headers) {
    const folded = header.toLowerCase();
    if (folded && seenHeaders.has(folded)) duplicateHeaders.push(header);
    seenHeaders.add(folded);
  }
  if (duplicateHeaders.length) {
    throw new Error(
      `CSV headers contain duplicate column(s): ${[...new Set(duplicateHeaders)].join(', ')}. Remove the duplicates and try again.`
    );
  }

  const columnByField = new Map<string, number>();
  const missing: string[] = [];
  for (const field of fields) {
    let index = headers.indexOf(field.key);
    if (index < 0) {
      const folded = field.key.toLowerCase();
      index = headers.findIndex((h) => h.toLowerCase() === folded);
    }
    if (index < 0) missing.push(field.key);
    else columnByField.set(field.key, index);
  }
  if (missing.length) {
    throw new Error(
      `CSV headers are missing required field(s): ${missing.join(', ')}. Add these columns and try again.`
    );
  }

  const effectiveCap = Number.isFinite(cap) && cap > 0 ? Math.floor(cap) : BULK_CSV_ROW_CAP;
  const rows: Record<string, string>[] = [];
  const rowNumbers: number[] = [];
  const errors: BulkCsvRowError[] = [];
  const firstRowBySignature = new Map<string, number>();
  let validCount = 0;

  for (let i = 1; i < records.length; i += 1) {
    const rowNumber = i; // records[0] is the header → first data row = 1
    const record = records[i];
    const cells = record.map((c) => c.trim());

    if (cells.every((c) => c === '')) {
      errors.push({ row: rowNumber, message: 'Row is blank.' });
      continue;
    }
    const isHeaderRepeat =
      cells.length === headers.length && cells.every((c, idx) => c.toLowerCase() === headers[idx].toLowerCase());
    if (isHeaderRepeat) {
      errors.push({ row: rowNumber, message: 'Row repeats the CSV header — skipped.' });
      continue;
    }
    if (record.length !== headers.length) {
      errors.push({
        row: rowNumber,
        message: `Row has ${record.length} field(s); expected ${headers.length}.`,
      });
      continue;
    }

    const values: Record<string, string> = {};
    const missingValues: string[] = [];
    for (const field of fields) {
      const value = cells[columnByField.get(field.key) as number] ?? '';
      values[field.key] = value;
      if (value === '') missingValues.push(field.key);
    }
    if (missingValues.length) {
      errors.push({
        row: rowNumber,
        message: `Missing value(s) for: ${missingValues.join(', ')}.`,
      });
      continue;
    }

    const signature = fields.map((f) => values[f.key]).join('\u0000');
    const firstRow = firstRowBySignature.get(signature);
    if (firstRow !== undefined) {
      errors.push({ row: rowNumber, message: `Row duplicates row ${firstRow}.` });
      continue;
    }
    firstRowBySignature.set(signature, rowNumber);
    validCount += 1;
    if (rows.length < effectiveCap) {
      rows.push(values);
      rowNumbers.push(rowNumber);
    }
  }

  return { rows, rowNumbers, errors, truncated: validCount > effectiveCap };
}

// ── bulk fill ─────────────────────────────────────────────────

function templatePages<L extends FillableLayer>(
  template: BulkFillTemplate<L>
): { background: string; layers: readonly L[] }[] {
  const fallbackBg = template.bg ?? '#ffffff';
  return [
    { background: fallbackBg, layers: template.layers },
    ...(template.additionalPages || []).map((page) => ({
      background: page.background ?? fallbackBg,
      layers: page.layers,
    })),
  ];
}

function bulkProjectName<L extends FillableLayer>(
  template: BulkFillTemplate<L>,
  values: Record<string, string>,
  row: number,
  fields: readonly TemplateField[]
): string {
  const base = (template.title || 'Bulk-filled design').trim() || 'Bulk-filled design';
  const firstKey = fields[0]?.key;
  const firstValue = (firstKey ? values[firstKey] : '')?.replace(/\s+/g, ' ').trim() ?? '';
  const label = firstValue || `Row ${row}`;
  const name = `${base} — ${label}`;
  return name.length > 80 ? `${name.slice(0, 79)}…` : name;
}

/**
 * Fills the template once per row and saves each filled project
 * sequentially via `save` (StudioEditor wires this to
 * `saveLocalProject`). Projects already created when a cancel is
 * requested are kept — the result reports `cancelled: true` and
 * `created` so the caller can tell the user exactly what remains.
 *
 * Cancel control: pass `shouldCancel` (consulted before each row)
 * and/or return `false` from `onProgress`. `onProgress` fires after
 * every attempted row. A throwing fill or `save` marks only that row
 * failed; later rows still run (one malformed row never aborts the
 * run). `rowNumbers`, when supplied (from parseBulkCsv), names each
 * row by its original CSV data-row number in results/progress/project
 * names; without it rows are numbered 1..n in array order.
 */
export async function bulkFillProjects<L extends FillableLayer>(
  template: BulkFillTemplate<L>,
  rows: readonly Record<string, string>[],
  save: (project: BulkFilledProject<L>) => Promise<unknown>,
  onProgress?: (progress: BulkFillProgress) => boolean | void,
  shouldCancel?: () => boolean,
  rowNumbers?: readonly number[]
): Promise<BulkFillResult> {
  const fields = template.fields || [];
  const pagesTemplate = templatePages(template);
  const failed: { row: number; message: string }[] = [];
  let created = 0;
  let cancelled = false;

  for (let i = 0; i < rows.length; i += 1) {
    if (shouldCancel?.()) {
      cancelled = true;
      break;
    }
    const mappedRow = rowNumbers?.[i];
    const rowNumber = mappedRow !== undefined && Number.isInteger(mappedRow) && mappedRow > 0 ? mappedRow : i + 1;
    try {
      const values = { ...rows[i] };
      const project: BulkFilledProject<L> = {
        name: bulkProjectName(template, values, rowNumber, fields),
        row: rowNumber,
        values,
        // fillTemplateFields deep-clones — the template is never mutated.
        // Inside the try: a fill throw fails only this row.
        pages: pagesTemplate.map((page) => ({
          background: page.background,
          layers: fillTemplateFields(page.layers, values),
        })),
      };
      await save(project);
      created += 1;
    } catch (error) {
      failed.push({
        row: rowNumber,
        message: error instanceof Error ? error.message : 'Could not save this project.',
      });
    }
    const progressResult = onProgress?.({
      row: rowNumber,
      done: created + failed.length,
      total: rows.length,
      created,
      failed: failed.length,
    });
    if (progressResult === false && i < rows.length - 1) {
      cancelled = true;
      break;
    }
  }

  return { created, failed, cancelled };
}
