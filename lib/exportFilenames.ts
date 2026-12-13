import { zipSync } from 'fflate';

/**
 * Export filename helpers (Task 13, Wave 3): Windows-safe stems, structured
 * multi-page names, case-insensitive dedupe, and ZIP packing via fflate.
 *
 * Defaults (plan choice): single-page downloads keep their existing simple
 * `<title>.<ext>` naming in StudioEditor (unchanged); the ZIP paths built on
 * these helpers use structured names with resolved per-page sizes. No
 * timestamp is added unless the caller passes one explicitly.
 */

const MAX_STEM_LENGTH = 100;
const WINDOWS_RESERVED_BASE = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
const ILLEGAL_CHARS = /[<>:"/\\|?*]/g;
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/g;

function cleanStem(title: string): string {
  return String(title ?? '')
    .replace(CONTROL_CHARS, ' ')
    .replace(ILLEGAL_CHARS, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[.\s]+/, '')
    .replace(/[.\s]+$/, '');
}

function trimToCap(stem: string): string {
  if (stem.length <= MAX_STEM_LENGTH) return stem;
  return stem.slice(0, MAX_STEM_LENGTH).replace(/[.\s_]+$/, '');
}

/**
 * Sanitized file-name stem for a design/page title: path separators and
 * Windows-illegal/control characters removed, leading/trailing dots and
 * spaces stripped, reserved device names (CON, AUX.txt, COM1, …) neutralized
 * by inserting `_` after the reserved base — before the first dot, where
 * Windows actually checks it (`aux_.txt`, not `aux.txt_`). Capped at 100
 * chars; empty titles fall back to `untitled`.
 */
export function simpleExportStem(title: string): string {
  let stem = trimToCap(cleanStem(title)) || 'untitled';
  // Windows checks the segment before the first dot, ignoring trailing
  // spaces there — so right-strip spaces/dots from that segment before
  // testing, and drop them when inserting the suffix (`con .txt` and
  // `con\t.txt` both become `con_.txt`, never `con._txt`).
  const dotIndex = stem.indexOf('.');
  const rawBase = dotIndex >= 0 ? stem.slice(0, dotIndex) : stem;
  const base = rawBase.replace(/[.\s]+$/, '');
  if (base && WINDOWS_RESERVED_BASE.test(base)) {
    stem = trimToCap(`${base}_${stem.slice(rawBase.length)}`) || 'untitled';
  }
  return stem;
}

function structuredSegment(value: string | undefined): string {
  if (!value) return '';
  return cleanStem(value)
    .replace(/\./g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export interface StructuredExportNameInput {
  title: string;
  platform?: string;
  preset?: string;
  width: number;
  height: number;
  /** 0-based page index (codebase convention); rendered 1-based as `_pNN`. */
  pageIndex?: number;
  /** `_pNN` is emitted only when this is > 1. */
  totalPages?: number;
  ext: string;
  /** Appended verbatim (numbers truncated) as `_<timestamp>`; omit for none. */
  timestamp?: number | string;
}

/**
 * `<title>_<platform>_<preset>_<W>x<H>[_pNN][_<unix>].ext` — segments are
 * optional except title and size; spaces/dots inside segments become `_`.
 * Callers must pass the RESOLVED per-page size (Task 10 `resolvePageSize`)
 * so mixed-size decks name each page at its own dimensions. The title
 * segment is truncated so the full stem stays within 100 chars.
 */
export function structuredExportName(input: StructuredExportNameInput): string {
  const width = Math.max(1, Math.round(Number(input.width) || 0));
  const height = Math.max(1, Math.round(Number(input.height) || 0));
  const parts: string[] = [structuredSegment(input.title) || 'untitled'];
  const platform = structuredSegment(input.platform);
  if (platform) parts.push(platform);
  const preset = structuredSegment(input.preset);
  if (preset) parts.push(preset);
  parts.push(`${width}x${height}`);
  if (
    input.totalPages != null &&
    input.totalPages > 1 &&
    input.pageIndex != null &&
    Number.isFinite(input.pageIndex)
  ) {
    parts.push(`p${String(Math.trunc(input.pageIndex) + 1).padStart(2, '0')}`);
  }
  if (input.timestamp != null && input.timestamp !== '') {
    const stamp = (
      typeof input.timestamp === 'number'
        ? Number.isFinite(input.timestamp)
          ? String(Math.trunc(input.timestamp))
          : ''
        : String(input.timestamp)
    ).replace(/[^0-9A-Za-z_-]/g, '');
    if (stamp) parts.push(stamp);
  }

  let stem = parts.join('_');
  if (stem.length > MAX_STEM_LENGTH) {
    const suffix = parts.slice(1).join('_');
    const allowance = Math.max(1, MAX_STEM_LENGTH - suffix.length - 1);
    const titlePart = parts[0].slice(0, allowance).replace(/_+$/, '') || 'untitled';
    stem = trimToCap([titlePart, ...parts.slice(1)].join('_'));
  }

  const ext = String(input.ext ?? '')
    .trim()
    .replace(/^\./, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  return ext ? `${stem}.${ext}` : stem;
}

/**
 * Case-insensitive dedupe (Windows filesystems are case-preserving but
 * case-insensitive): repeats gain ` (2)`, ` (3)`, … inserted before the
 * extension, skipping suffixes already taken by literal earlier names.
 */
export function uniqueExportNames(names: string[]): string[] {
  const seen = new Set<string>();
  return names.map((raw) => {
    const name = String(raw ?? '').trim() || 'untitled';
    const key = name.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      return name;
    }
    const dot = name.lastIndexOf('.');
    const hasExt = dot > 0;
    const base = hasExt ? name.slice(0, dot) : name;
    const ext = hasExt ? name.slice(dot) : '';
    for (let n = 2; ; n += 1) {
      const candidate = `${base} (${n})${ext}`;
      const candidateKey = candidate.toLowerCase();
      if (!seen.has(candidateKey)) {
        seen.add(candidateKey);
        return candidate;
      }
    }
  });
}

export interface ZipExportFile {
  name: string;
  blob: Blob;
}

/**
 * Packs files into a ZIP blob (fflate). Entry names are flattened to their
 * final path segment (no directories/traversal) and made unique
 * case-insensitively, so a ZIP never contains colliding entries. Entries
 * are stored uncompressed: PNG/JPEG/PDF payloads are already compressed,
 * and multi-page batches stay fast/memory-light. Rejects on empty input.
 */
export async function zipExportFiles(files: ZipExportFile[]): Promise<Blob> {
  if (!files?.length) throw new Error('No files to export as ZIP.');
  const entryNames = uniqueExportNames(
    files.map((file) => {
      const flat = String(file.name ?? '')
        .replace(/\\/g, '/')
        .split('/')
        .pop()
        ?.trim();
      return flat || 'untitled';
    })
  );
  const entries: Record<string, Uint8Array> = {};
  for (let i = 0; i < files.length; i += 1) {
    entries[entryNames[i]] = new Uint8Array(await files[i].blob.arrayBuffer());
  }
  const zipped = zipSync(entries, { level: 0 });
  return new Blob([zipped], { type: 'application/zip' });
}
