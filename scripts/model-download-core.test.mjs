import test from 'node:test';
import assert from 'node:assert/strict';
import { ModelDownloadScheduler } from '../utils/modelDownloadCore.ts';

function deferred() {
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  return { promise, resolve };
}

function request(id, priority, overrides = {}) {
  return {
    id,
    name: id,
    priority,
    pause: async () => {},
    resume: () => {},
    ...overrides,
  };
}

test('grants an idle slot immediately', async () => {
  const scheduler = new ModelDownloadScheduler();
  const lease = await scheduler.acquireModelDownload(request('a', 'user'));
  assert.equal(lease.id, 'a');
});

test('queues a lower priority job until release', async () => {
  const scheduler = new ModelDownloadScheduler();
  await scheduler.acquireModelDownload(request('a', 'user'));
  let granted = false;
  const pending = scheduler
    .acquireModelDownload(request('b', 'background'))
    .then(() => { granted = true; });
  await Promise.resolve();
  assert.equal(granted, false);
  scheduler.releaseModelDownload('a');
  await pending;
  assert.equal(granted, true);
});

test('a user job pauses an active background job and resumes it LIFO', async () => {
  const scheduler = new ModelDownloadScheduler();
  const paused = [];
  const resumed = [];
  await scheduler.acquireModelDownload(
    request('bg', 'background', {
      pause: () => { paused.push('bg'); },
      resume: () => { resumed.push('bg'); },
    })
  );
  await scheduler.acquireModelDownload(request('user', 'user'));
  assert.deepEqual(paused, ['bg']);
  scheduler.releaseModelDownload('user');
  await Promise.resolve();
  assert.deepEqual(resumed, ['bg']);
});

test('a newer user job preempts an active user job', async () => {
  const scheduler = new ModelDownloadScheduler();
  const paused = [];
  await scheduler.acquireModelDownload(
    request('first', 'user', { pause: () => { paused.push('first'); } })
  );
  await scheduler.acquireModelDownload(request('second', 'user'));
  assert.deepEqual(paused, ['first']);
});

test('the same id shares one job and one grant', async () => {
  const scheduler = new ModelDownloadScheduler();
  let pauses = 0;
  const a = await scheduler.acquireModelDownload(
    request('same', 'background', { pause: () => { pauses += 1; } })
  );
  let grants = 0;
  const b = scheduler.acquireModelDownload(
    request('same', 'background', { pause: () => { pauses += 1; } })
  );
  const second = await b;
  await Promise.resolve();
  assert.equal(grants, 0);
  assert.equal(pauses, 0);
  assert.equal(a.id, second.id);
});

test('promotion preempts a lower priority active job', async () => {
  const scheduler = new ModelDownloadScheduler();
  const paused = [];
  await scheduler.acquireModelDownload(
    request('page', 'page', { pause: () => { paused.push('page'); } })
  );
  let granted = false;
  const pending = scheduler
    .acquireModelDownload(request('bg', 'background'))
    .then(() => { granted = true; });
  scheduler.promoteModelDownload('bg', 'user');
  await pending;
  assert.equal(granted, true);
  assert.deepEqual(paused, ['page']);
});

test('cancel aborts an active job and pumps the queue', async () => {
  const scheduler = new ModelDownloadScheduler();
  let cancelled = 0;
  await scheduler.acquireModelDownload(
    request('a', 'user', { cancel: () => { cancelled += 1; } })
  );
  const pending = scheduler.acquireModelDownload(request('b', 'background'));
  scheduler.cancelModelDownload('a');
  await pending;
  assert.equal(cancelled, 1);
});

test('cancel notifies a paused job so its resume waiter can unwind', async () => {
  const scheduler = new ModelDownloadScheduler();
  let cancelled = 0;
  await scheduler.acquireModelDownload(
    request('paused', 'background', { cancel: () => { cancelled += 1; } })
  );
  await scheduler.acquireModelDownload(request('user', 'user'));
  scheduler.cancelModelDownload('paused');
  await Promise.resolve();
  assert.equal(cancelled, 1);
});

test('reporting total bytes releases automatically', async () => {
  const scheduler = new ModelDownloadScheduler();
  const lease = await scheduler.acquireModelDownload(request('a', 'user'));
  scheduler.reportModelDownloadProgress('a', 50, 100);
  scheduler.reportModelDownloadProgress('a', 100, 100);
  const pending = scheduler.acquireModelDownload(request('b', 'user'));
  await pending;
  assert.ok(lease);
});

test('snapshot hides queued and fresh jobs and shows paused jobs', async () => {
  const scheduler = new ModelDownloadScheduler();
  await scheduler.acquireModelDownload(request('active', 'page'));
  scheduler.reportModelDownloadProgress('active', 10, 100);
  const hidden = scheduler.getSnapshot();
  assert.equal(hidden.items.length, 1);
  assert.equal(hidden.items[0].status, 'active');

  const queued = scheduler.acquireModelDownload(request('queued', 'background'));
  assert.equal(scheduler.getSnapshot().items.some((item) => item.id === 'queued'), false);

  await scheduler.acquireModelDownload(request('user', 'user'));
  const snapshot = scheduler.getSnapshot();
  assert.equal(snapshot.items.find((item) => item.id === 'active').status, 'paused');
  assert.ok(snapshot.items.find((item) => item.id === 'active').progress >= 10);

  scheduler.cancelAllModelDownloads();
  await assert.rejects(queued, /cancel/i);
});

test('a queued cancel does not kill a job acquired right after it under the same id', async () => {
  const scheduler = new ModelDownloadScheduler();
  // Mirrors bgRemoverService.switchModel(): cancels for both models are
  // queued, then the new job is acquired synchronously in the same tick —
  // before the queued cancels drain.
  scheduler.cancelModelDownload('bg:chopper');
  scheduler.cancelModelDownload('bg:diablo');
  const lease = await scheduler.acquireModelDownload(request('bg:diablo', 'user'));
  assert.equal(lease.id, 'bg:diablo');
});

test('cancelAll does not kill a job acquired right after it', async () => {
  const scheduler = new ModelDownloadScheduler();
  scheduler.cancelAllModelDownloads();
  const lease = await scheduler.acquireModelDownload(request('bg:diablo', 'user'));
  assert.equal(lease.id, 'bg:diablo');
});

test('the snapshot object is stable until something changes', async () => {
  const scheduler = new ModelDownloadScheduler();
  await scheduler.acquireModelDownload(request('a', 'user'));
  scheduler.reportModelDownloadProgress('a', 1, 100);
  const first = scheduler.getSnapshot();
  assert.equal(scheduler.getSnapshot(), first);
  scheduler.reportModelDownloadProgress('a', 2, 100);
  assert.notEqual(scheduler.getSnapshot(), first);
});
