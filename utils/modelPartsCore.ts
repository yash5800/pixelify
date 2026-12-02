export interface ModelPartMeta {
  model: string;
  url: string;
  etag: string | null;
  total: number;
  persisted: number;
  nextSeq: number;
  updatedAt: number;
}

export const MODEL_PARTS_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/** Maximum bytes buffered in the worker before a batch is persisted. */
export const MODEL_PART_BATCH_BYTES = 8 * 1024 * 1024;

/**
 * Even when a batch is smaller than the size cap, persist it after this long
 * so a reload can only discard a bounded tail of the transfer instead of a
 * full 8 MiB batch.
 */
export const MODEL_PART_FLUSH_INTERVAL_MS = 1000;

export function shouldFlushModelBatch(
  batchBytes: number,
  elapsedMs: number
): boolean {
  if (!Number.isFinite(batchBytes) || batchBytes <= 0) return false;
  if (batchBytes >= MODEL_PART_BATCH_BYTES) return true;
  if (!Number.isFinite(elapsedMs)) return false;
  return elapsedMs >= MODEL_PART_FLUSH_INTERVAL_MS;
}

export function isUsablePartial(
  meta: ModelPartMeta | null | undefined,
  url: string,
  expectedTotal: number,
  now: number = Date.now(),
  maxAgeMs: number = MODEL_PARTS_MAX_AGE_MS
): meta is ModelPartMeta {
  if (!meta) return false;
  if (meta.url !== url) return false;
  if (!(meta.total > 0)) return false;
  if (expectedTotal > 0 && meta.total !== expectedTotal) return false;
  if (!Number.isInteger(meta.persisted) || meta.persisted <= 0) return false;
  if (meta.persisted > meta.total) return false;
  if (!Number.isInteger(meta.nextSeq) || meta.nextSeq < 0) return false;
  if (!Number.isFinite(meta.updatedAt)) return false;
  if (now - meta.updatedAt > maxAgeMs) return false;
  return true;
}

export function parseContentRange(
  header: string | null
): { start: number; end: number; total: number } | null {
  if (!header) return null;
  const match = /^bytes\s+(\d+)-(\d+)\/(\d+)$/.exec(header.trim());
  if (!match) return null;

  const start = Number(match[1]);
  const end = Number(match[2]);
  const total = Number(match[3]);
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)) return null;
  if (!Number.isSafeInteger(total)) return null;
  if (start < 0) return null;
  if (end < start) return null;
  if (total <= end) return null;

  return { start, end, total };
}

export function isValidResumeRange(
  meta: ModelPartMeta,
  range: { start: number; end: number; total: number } | null
): boolean {
  if (!range) return false;
  return range.start === meta.persisted && range.total === meta.total;
}

export function isPartialComplete(meta: ModelPartMeta): boolean {
  return meta.total > 0 && meta.persisted === meta.total;
}

export function downloadPercent(loaded: number, total: number): number {
  if (!Number.isFinite(total) || total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((loaded / total) * 100)));
}
