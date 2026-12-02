import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  fakeIDBState,
  installFakeIndexedDB,
  resetFakeIndexedDB,
} from './fake-indexeddb.mjs';

installFakeIndexedDB();
const {
  createModelPartWriter,
  readModelPartBlob,
  readModelPartMeta,
} = await import('../utils/modelParts.ts');

const model = 'objectRemover';
const url =
  'https://huggingface.co/Joker5800/pixelify/resolve/main/Eren.onnx';

function bytes(length, start) {
  return new Uint8Array(Array.from({ length }, (_, index) => start + index));
}

async function blobBytes(blob) {
  return new Uint8Array(await blob.arrayBuffer());
}

beforeEach(() => resetFakeIndexedDB());

test('assigns distinct sequence numbers to concurrent appends', async () => {
  const first = new Blob([bytes(4, 1)]);
  const second = new Blob([bytes(4, 11)]);
  const writer = await createModelPartWriter(model, url, null, 8, null);

  assert.ok(writer);
  const results = await Promise.all([
    writer.append(first),
    writer.append(second),
  ]);
  assert.deepEqual(results, ['ok', 'ok']);
  assert.equal(await writer.flush(), true);

  const meta = await readModelPartMeta(model, url, 8);
  assert.ok(meta);
  assert.equal(meta.persisted, 8);
  assert.equal(meta.nextSeq, 2);

  const assembled = await readModelPartBlob(model, meta);
  assert.ok(assembled);
  const expected = new Uint8Array([...bytes(4, 1), ...bytes(4, 11)]);
  assert.deepEqual(await blobBytes(assembled), expected);
});

test('skips queued appends after a failed batch', async () => {
  const first = new Blob([bytes(4, 1)]);
  const second = new Blob([bytes(8, 21)]);
  const third = new Blob([bytes(12, 41)]);
  const writer = await createModelPartWriter(model, url, null, 24, null);

  assert.ok(writer);
  fakeIDBState.failChunkPutAt = 2;
  fakeIDBState.chunkPutCount = 0;

  const results = await Promise.all([
    writer.append(first),
    writer.append(second),
    writer.append(third),
  ]);

  assert.deepEqual(results, ['ok', 'error', 'error']);
  assert.equal(writer.failed, true);
  assert.equal(await writer.flush(), false);
  assert.equal(writer.persistedBytes, 4);

  const meta = await readModelPartMeta(model, url, 24);
  assert.ok(meta);
  assert.equal(meta.persisted, 4);
  assert.equal(meta.nextSeq, 1);

  const assembled = await readModelPartBlob(model, meta);
  assert.ok(assembled);
  assert.deepEqual(await blobBytes(assembled), bytes(4, 1));
});
