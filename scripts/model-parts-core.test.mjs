import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MODEL_PART_BATCH_BYTES,
  MODEL_PART_FLUSH_INTERVAL_MS,
  MODEL_PARTS_MAX_AGE_MS,
  downloadPercent,
  isPartialComplete,
  isUsablePartial,
  isValidResumeRange,
  parseContentRange,
  shouldFlushModelBatch,
} from '../utils/modelPartsCore.ts';

const now = 1_800_000_000_000;
const url = 'https://huggingface.co/Joker5800/pixelify/resolve/main/Eren.onnx';
const partial = {
  model: 'objectRemover',
  url,
  etag: '"abc"',
  total: 100,
  persisted: 40,
  nextSeq: 5,
  updatedAt: now - 1_000,
};

test('accepts a matching fresh partial', () => {
  assert.equal(isUsablePartial(partial, url, 100, now), true);
});

test('rejects a partial for another URL', () => {
  assert.equal(isUsablePartial(partial, `${url}?v=2`, 100, now), false);
});

test('rejects a stale partial', () => {
  assert.equal(
    isUsablePartial(partial, url, 100, now + MODEL_PARTS_MAX_AGE_MS + 1),
    false
  );
});

test('rejects persisted bytes beyond the total', () => {
  assert.equal(isUsablePartial({ ...partial, persisted: 101 }, url, 100, now), false);
});

test('rejects a total that does not match the registry', () => {
  assert.equal(isUsablePartial(partial, url, 101, now), false);
});

test('rejects a zero prefix, a negative sequence and an invalid timestamp', () => {
  assert.equal(isUsablePartial({ ...partial, persisted: 0 }, url, 100, now), false);
  assert.equal(isUsablePartial({ ...partial, nextSeq: -1 }, url, 100, now), false);
  assert.equal(
    isUsablePartial({ ...partial, updatedAt: Number.NaN }, url, 100, now),
    false
  );
});

test('accepts a partial when the expected total is unknown', () => {
  assert.equal(isUsablePartial(partial, url, 0, now), true);
});

test('parses a valid Content-Range', () => {
  assert.deepEqual(parseContentRange('bytes 40-99/100'), {
    start: 40,
    end: 99,
    total: 100,
  });
});

test('rejects a malformed Content-Range', () => {
  assert.equal(parseContentRange('bytes 40-99/*'), null);
  assert.equal(parseContentRange('bytes 99-40/100'), null);
  assert.equal(parseContentRange('bytes 40-100/100'), null);
  assert.equal(parseContentRange(null), null);
});

test('accepts a single-byte range and trims surrounding whitespace', () => {
  assert.deepEqual(parseContentRange('  bytes 0-0/1  '), {
    start: 0,
    end: 0,
    total: 1,
  });
});

test('accepts a range that starts at the persisted byte', () => {
  assert.equal(
    isValidResumeRange(partial, { start: 40, end: 99, total: 100 }),
    true
  );
});

test('rejects a range that starts elsewhere', () => {
  assert.equal(
    isValidResumeRange(partial, { start: 39, end: 99, total: 100 }),
    false
  );
  assert.equal(
    isValidResumeRange(partial, { start: 40, end: 99, total: 101 }),
    false
  );
  assert.equal(isValidResumeRange(partial, null), false);
});

test('detects a complete partial', () => {
  assert.equal(isPartialComplete({ ...partial, persisted: 100, nextSeq: 13 }), true);
  assert.equal(isPartialComplete(partial), false);
  assert.equal(isPartialComplete({ ...partial, total: 0, persisted: 0 }), false);
});

test('clamps download percentages', () => {
  assert.equal(downloadPercent(50, 100), 50);
  assert.equal(downloadPercent(-1, 100), 0);
  assert.equal(downloadPercent(200, 100), 100);
  assert.equal(downloadPercent(50, 0), 0);
  assert.equal(downloadPercent(50, -1), 0);
  assert.equal(downloadPercent(50, Number.POSITIVE_INFINITY), 0);
});

test('keeps a sub-batch buffered until the flush interval', () => {
  assert.equal(
    shouldFlushModelBatch(1024, MODEL_PART_FLUSH_INTERVAL_MS - 1),
    false
  );
  assert.equal(
    shouldFlushModelBatch(1024, MODEL_PART_FLUSH_INTERVAL_MS),
    true
  );
});

test('flushes a full batch immediately', () => {
  assert.equal(shouldFlushModelBatch(MODEL_PART_BATCH_BYTES, 0), true);
  assert.equal(shouldFlushModelBatch(MODEL_PART_BATCH_BYTES - 1, 0), false);
});

test('never flushes an empty or invalid batch', () => {
  assert.equal(shouldFlushModelBatch(0, 60_000), false);
  assert.equal(shouldFlushModelBatch(-1, 60_000), false);
  assert.equal(shouldFlushModelBatch(Number.NaN, 60_000), false);
});

test('ignores an invalid elapsed time for time-based flushing', () => {
  assert.equal(shouldFlushModelBatch(1024, Number.NaN), false);
  assert.equal(shouldFlushModelBatch(1024, Number.POSITIVE_INFINITY), false);
});
