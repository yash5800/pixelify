import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const worker = readFileSync(new URL('../workers/aiTool.worker.ts', import.meta.url), 'utf8');
const service = readFileSync(new URL('../services/aiToolService.ts', import.meta.url), 'utf8');

test('worker lazily re-initializes an evicted session before inference', () => {
  assert.match(worker, /lastInitParams/, 'worker does not remember INIT params');
  const runSlice = worker.slice(
    worker.indexOf('async function runInference'),
    worker.indexOf('const modelRunQueues'),
  );
  assert.ok(runSlice.length > 0, 'runInference not found');
  assert.match(runSlice, /ensureModelInit\(/, 'runInference must re-ensure the session');
  assert.match(runSlice, /has not been initialized yet/, 'never-initialized still errors');
});

test('service run retries when the session is evicted mid-flight', () => {
  const runSlice = service.slice(
    service.indexOf('public async run('),
    service.indexOf('public dispose()'),
  );
  assert.ok(runSlice.length > 0, 'client run() not found');
  assert.match(runSlice, /for \(let attempt/, 'run() must retry');
  assert.match(runSlice, /unloaded for another tool/);
  assert.match(runSlice, /has not been initialized/);
});
