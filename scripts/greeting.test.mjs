import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGreeting,
  DEFAULT_GREETING_NAME,
  normalizeGreetingName,
  resolveGreetingPeriod,
} from '../lib/greeting.ts';

test('resolveGreetingPeriod maps local hours accurately', () => {
  assert.equal(resolveGreetingPeriod(5), 'morning');
  assert.equal(resolveGreetingPeriod(9), 'morning');
  assert.equal(resolveGreetingPeriod(11), 'morning');
  assert.equal(resolveGreetingPeriod(12), 'afternoon');
  assert.equal(resolveGreetingPeriod(16), 'afternoon');
  assert.equal(resolveGreetingPeriod(17), 'evening');
  assert.equal(resolveGreetingPeriod(20), 'evening');
  assert.equal(resolveGreetingPeriod(21), 'night');
  assert.equal(resolveGreetingPeriod(2), 'night');
});

test('buildGreeting uses saved name when set and falls back to Sensei', () => {
  const morning = new Date(2026, 0, 1, 8, 30);
  const g1 = buildGreeting(morning, '');
  assert.equal(g1.name, DEFAULT_GREETING_NAME);
  assert.equal(g1.text, 'Good morning, Sensei');

  const g2 = buildGreeting(new Date(2026, 0, 1, 14, 0), '  Kira  Tanaka ');
  assert.equal(g2.text, 'Good afternoon, Kira Tanaka');
  assert.equal(normalizeGreetingName('   '), 'Sensei');
});
