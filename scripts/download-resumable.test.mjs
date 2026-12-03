import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  DownloadPauseController,
  DownloadPausedError,
  downloadResumable,
  isDownloadPaused,
} from '../utils/downloadResumable.ts';
import {
  fakeIDBState,
  installFakeIndexedDB,
  resetFakeIndexedDB,
} from './fake-indexeddb.mjs';

installFakeIndexedDB();
const { readStoredModelPartMeta, readModelPartMeta } = await import('../utils/modelParts.ts');

const url = 'https://example.test/model.bin';

function responseFor(chunks, status = 200, headers = {}) {
  const stream = new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
  return new Response(stream, { status, headers });
}

beforeEach(() => resetFakeIndexedDB());

test('downloads without IndexedDB when persistence is off', async () => {
  const progress = [];
  const fetchImpl = async () =>
    responseFor([new Uint8Array([1, 2, 3, 4])], 200, { 'content-length': '4' });
  const blob = await downloadResumable({
    model: 'test',
    url,
    expectedTotal: 4,
    persist: false,
    onProgress: (loaded, total) => progress.push([loaded, total]),
    fetchImpl,
  });
  assert.deepEqual(new Uint8Array(await blob.arrayBuffer()), new Uint8Array([1, 2, 3, 4]));
  assert.deepEqual(progress.at(-1), [4, 4]);
});

test('pause aborts the stream and throws DownloadPausedError', async () => {
  const controller = new DownloadPauseController();
  let push;
  const stream = new ReadableStream({
    start(c) {
      c.enqueue(new Uint8Array([1, 2]));
      push = c;
    },
  });
  const fetchImpl = async () => new Response(stream, { status: 200, headers: { 'content-length': '8' } });
  const pending = downloadResumable({
    model: 'test',
    url,
    expectedTotal: 8,
    persist: false,
    pauseController: controller,
    fetchImpl,
  });
  await new Promise((resolve) => setTimeout(resolve, 0));
  controller.pause();
  await assert.rejects(pending, (error) => isDownloadPaused(error) && error.modelId === 'test');
  try { push.close(); } catch {}
});

test('resumes with a Range request from persisted bytes', async () => {
  const first = await downloadResumable({
    model: 'resume',
    url,
    expectedTotal: 8,
    persist: true,
    fetchImpl: async () => {
      const stream = new ReadableStream({
        start(c) {
          c.enqueue(new Uint8Array([1, 2, 3, 4]));
        },
        // Errors after the first chunk is consumed; erroring in start would
        // clear the queue and deliver nothing.
        pull(c) {
          c.error(new Error('dropped'));
        },
      });
      return new Response(stream, { status: 200, headers: { 'content-length': '8' } });
    },
  }).catch((error) => error);
  assert.ok(first instanceof Error);
  const meta = await readStoredModelPartMeta('resume');
  assert.ok(meta);
  assert.equal(meta.persisted > 0, true);

  let rangeHeader = null;
  const second = await downloadResumable({
    model: 'resume',
    url,
    expectedTotal: 8,
    persist: true,
    fetchImpl: async (_url, init) => {
      rangeHeader = new Headers(init?.headers).get('range');
      return responseFor([new Uint8Array([5, 6, 7, 8])], 206, {
        'content-range': `bytes ${meta.persisted}-7/8`,
        'content-length': String(8 - meta.persisted),
      });
    },
  });
  assert.match(rangeHeader, /^bytes=\d+-$/);
  assert.equal(new Uint8Array(await second.arrayBuffer()).byteLength, 8);
});

test('a 200 response to a range request restarts from zero', async () => {
  const first = await downloadResumable({
    model: 'restart',
    url,
    expectedTotal: 4,
    persist: true,
    fetchImpl: async () => {
      const stream = new ReadableStream({
        start(c) { c.enqueue(new Uint8Array([1, 2])); },
        pull(c) { c.error(new Error('dropped')); },
      });
      return new Response(stream, { status: 200, headers: { 'content-length': '4' } });
    },
  }).catch(() => null);
  assert.equal(first, null);

  let rangeHeader = null;
  const second = await downloadResumable({
    model: 'restart',
    url,
    expectedTotal: 4,
    persist: true,
    fetchImpl: async (_url, init) => {
      rangeHeader = new Headers(init?.headers).get('range');
      return responseFor([new Uint8Array([9, 9, 9, 9])], 200, { 'content-length': '4' });
    },
  });
  // The first attempt persisted a prefix, so the second attempt asks for a
  // range; a 200 answer must restart the transfer from zero.
  assert.match(rangeHeader, /^bytes=\d+-$/);
  assert.deepEqual(new Uint8Array(await second.arrayBuffer()), new Uint8Array([9, 9, 9, 9]));
});
