// ─────────────────────────────────────────────────────────────
// Smart template fields (Canvix+Doory port, Wave 1 — Task 6).
// Adapted from Canvix's `{{key}}` smart-template convention
// (MIT, © 2026 Ashiq Hussain Mir — see THIRD_PARTY.md): templates
// whose text/table-cell strings carry `{{key}}` markers open a
// fill dialog; applying produces a filled COPY as the working
// pages. The stored template definition is never mutated.
//
// Pure functions only — no React, no storage. Fill deep-clones
// every plain-data field (same semantics as lib/templateVariants:
// arrays/plain objects copied, Blob & class instances by
// reference) so outputs never alias input nested structures.
// Template layers arrive as drafts (`Omit<StudioLayer,'id'>`
// plus extras like `fontSizeScale`), so the generics accept any
// layer shape exposing the text/table fields touched here —
// Task 4 precedent for widening beyond `StudioLayer[]`.
// ─────────────────────────────────────────────────────────────

import type { StudioLayer } from './studioTypes';

/** One fillable field: marker key, human label, optional example hint. */
export interface TemplateField {
  key: string;
  label: string;
  example?: string;
}

/** Structural minimum: layers carrying display text or a table. */
type FieldBearingLayer = Pick<StudioLayer, 'text' | 'table'>;

// `{{page}}` / `{{total_pages}}` / `{{page_of_total}}` are Pixelify
// dynamic tokens (lib/studioTypes resolveDynamicText), resolved
// per page at render time — never smart-template fields.
const RESERVED_KEYS = new Set(['page', 'total_pages', 'page_of_total']);

const MARKER_RE = /\{\{\s*([A-Za-z0-9_][A-Za-z0-9_-]*)\s*\}\}/g;

/** `recipient_name` -> `Recipient name`; `fullName` -> `Full name`. */
export function templateFieldLabelFromKey(key: string): string {
  const spaced = key
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .trim()
    .toLowerCase();
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : key;
}

function scanKeys(text: string | undefined, into: string[]): void {
  if (!text) return;
  for (const match of text.matchAll(MARKER_RE)) {
    const key = match[1];
    if (RESERVED_KEYS.has(key.toLowerCase())) continue;
    if (!into.includes(key)) into.push(key);
  }
}

/**
 * Ordered, deduped field list for a layer set. Scan order is the
 * layer order, then left-to-right in `text`, then table cells in
 * stored order. When the template definition declares `fields`,
 * declared keys that actually appear in the layers lead (in the
 * author's order) with their label/example; any remaining scanned
 * keys follow in scan order with key-derived labels. Declared
 * keys absent from the layers are excluded — a dialog field with
 * no marker to fill would be a dead input.
 */
export function extractTemplateFields<L extends FieldBearingLayer>(
  layers: readonly L[],
  declaredFields?: readonly TemplateField[]
): TemplateField[] {
  const scanned: string[] = [];
  for (const layer of layers) {
    scanKeys(layer.text, scanned);
    if (layer.table) {
      for (const cell of Object.values(layer.table.cells)) scanKeys(cell.text, scanned);
    }
  }
  const declaredByKey = new Map<string, TemplateField>();
  for (const field of declaredFields || []) {
    if (field && typeof field.key === 'string' && field.key && !declaredByKey.has(field.key)) {
      declaredByKey.set(field.key, field);
    }
  }
  const orderedKeys = [
    [...declaredByKey.keys()].filter((key) => scanned.includes(key)),
    scanned.filter((key) => !declaredByKey.has(key)),
  ].flat();
  return orderedKeys.map((key) => {
    const declared = declaredByKey.get(key);
    if (declared) {
      return {
        key,
        label: declared.label || templateFieldLabelFromKey(key),
        ...(declared.example ? { example: declared.example } : {}),
      };
    }
    return { key, label: templateFieldLabelFromKey(key) };
  });
}

/** Structural minimum for the deep-link deferral check below. */
export interface DeepLinkTemplateLike<L extends FieldBearingLayer = FieldBearingLayer> {
  docContent?: unknown;
  layers: readonly L[];
  additionalPages?: readonly { layers: readonly L[] }[];
  fields?: readonly TemplateField[];
}

/**
 * True when a `?template=` deep link targets a smart (marker-carrying,
 * non-doc) template. The editor uses this to DEFER starter-page
 * construction until the fill dialog is confirmed: building the starter
 * pages up front would leave raw `{{markers}}` in a savable/exportable
 * design if the user cancels the fill. Plain templates (no markers),
 * docContent templates (applied via doc content, not markers), and
 * reserved dynamic tokens (`{{page}}` etc.) never defer.
 */
export function shouldDeferDeepLinkStarterPages<L extends FieldBearingLayer>(
  template: DeepLinkTemplateLike<L> | null | undefined
): boolean {
  if (!template || template.docContent) return false;
  const layers = [
    ...(template.layers || []),
    ...(template.additionalPages || []).flatMap((page) => page?.layers || []),
  ];
  return extractTemplateFields(layers, template.fields).length > 0;
}

// ── plain-data deep clone (mirrors lib/templateVariants) ──────

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function clonePlainData<T>(value: T): T {
  const seen = new WeakMap<object, unknown>();
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) {
      const cached = seen.get(v);
      if (cached) return cached;
      const copy: unknown[] = [];
      seen.set(v, copy);
      for (const item of v) copy.push(walk(item));
      return copy;
    }
    if (isPlainObject(v)) {
      const cached = seen.get(v);
      if (cached) return cached;
      const copy: Record<string, unknown> = {};
      seen.set(v, copy);
      for (const [key, val] of Object.entries(v)) copy[key] = walk(val);
      return copy;
    }
    return v;
  };
  return walk(value) as T;
}

// ── fill ──────────────────────────────────────────────────────

function fillString(text: string, values: Record<string, string>): string {
  return text.replace(MARKER_RE, (marker, key: string) => {
    if (RESERVED_KEYS.has(key.toLowerCase())) return marker;
    const value = values[key];
    // Missing (absent/undefined) values leave the marker visible so
    // an unfilled design shows exactly what is still unfilled.
    // An explicitly supplied empty string replaces with blank.
    return value === undefined ? marker : value;
  });
}

/**
 * Returns a deep-copied layer array with every `{{key}}` marker in
 * `text` and table cell strings replaced by `values[key]` where a
 * value is supplied. Grouped layers are flat array members sharing
 * a `groupId` and are filled like any other layer. Inputs are
 * never mutated (safe on deep-frozen templates).
 */
export function fillTemplateFields<L extends FieldBearingLayer>(
  layers: readonly L[],
  values: Record<string, string>
): L[] {
  return layers.map((layer) => {
    const out = clonePlainData(layer);
    if (typeof out.text === 'string') out.text = fillString(out.text, values);
    if (out.table) {
      for (const cell of Object.values(out.table.cells)) {
        if (typeof cell.text === 'string') cell.text = fillString(cell.text, values);
      }
    }
    return out;
  });
}
