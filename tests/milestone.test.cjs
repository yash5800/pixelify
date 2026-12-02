const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const ts = require('typescript');

const milestonePath = path.join(__dirname, '..', 'lib', 'milestone.ts');
const compiled = ts.transpileModule(fs.readFileSync(milestonePath, 'utf8'), {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
  },
});

const mod = { exports: {} };
vm.runInNewContext(compiled.outputText, {
  module: mod,
  exports: mod.exports,
});

const {
  MILESTONE_TARGET,
  MILESTONE_WINDOW_MS,
  evaluateMilestone1000,
  findMilestoneReachedAt,
} = mod.exports;

test('milestone 1000 stays inactive below 1000 visitors', () => {
  const res = evaluateMilestone1000(999, null, Date.parse('2026-12-01T00:00:00.000Z'));
  assert.equal(res.target, MILESTONE_TARGET);
  assert.equal(res.reached, false);
  assert.equal(res.active, false);
  assert.equal(res.reachedAt, null);
  assert.equal(res.expiresAt, null);
});

test('milestone 1000 activates at 1000 visitors for exactly 24 hours', () => {
  const reachedAt = '2026-12-01T10:00:00.000Z';
  const startMs = Date.parse(reachedAt);

  const atStart = evaluateMilestone1000(1000, reachedAt, startMs);
  assert.equal(atStart.reached, true);
  assert.equal(atStart.active, true);
  assert.equal(atStart.reachedAt, reachedAt);
  assert.equal(atStart.expiresAt, '2026-12-02T10:00:00.000Z');

  const justBeforeEnd = evaluateMilestone1000(1042, reachedAt, startMs + MILESTONE_WINDOW_MS - 1);
  assert.equal(justBeforeEnd.active, true);

  const atEnd = evaluateMilestone1000(1050, reachedAt, startMs + MILESTONE_WINDOW_MS);
  assert.equal(atEnd.reached, true);
  assert.equal(atEnd.active, false);
});

test('findMilestoneReachedAt picks exact timestamp of threshold distinct visitor', () => {
  const rows = [
    { visitor_id: 'v1', network_hash: 'h1', created_at: '2026-12-01T01:00:00.000Z' },
    { visitor_id: 'v2', network_hash: 'h1', created_at: '2026-12-01T02:00:00.000Z' }, // same network hash -> same unique visitor
    { visitor_id: 'v3', network_hash: null, created_at: '2026-12-01T03:00:00.000Z' },
    { visitor_id: 'v4', network_hash: 'h2', created_at: '2026-12-01T04:00:00.000Z' },
  ];

  assert.equal(findMilestoneReachedAt(rows, 2), '2026-12-01T03:00:00.000Z');
  assert.equal(findMilestoneReachedAt(rows, 3), '2026-12-01T04:00:00.000Z');
  assert.equal(findMilestoneReachedAt(rows, 4), null);
});
