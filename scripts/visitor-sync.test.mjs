import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  awardPoint,
  getPendingRewardCount,
  syncPendingRewards,
  addRewardUpdateListener,
} from '../lib/visitor.ts';

function setupBrowserEnv({ online }) {
  const storage = new Map();
  const target = new EventTarget();
  let isOnline = online;

  globalThis.CustomEvent = class CustomEvent extends Event {
    constructor(type, init = {}) {
      super(type);
      this.detail = init.detail;
    }
  };

  globalThis.window = {
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k),
    },
    crypto: { randomUUID: () => crypto.randomUUID() },
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
    dispatchEvent: target.dispatchEvent.bind(target),
  };

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      get onLine() {
        return isOnline;
      },
    },
  });

  return {
    setOnline(next) {
      isOnline = next;
    },
    storage,
  };
}

test('awardPoint queues offline rewards locally and syncs after reconnecting', async () => {
  const env = setupBrowserEnv({ online: false });
  const events = [];
  const unsubscribe = addRewardUpdateListener((detail) => events.push(detail));

  const serverVisitorId = crypto.randomUUID();
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, method: init?.method || 'GET', body: init?.body ? JSON.parse(init.body) : null });
    if (url === '/api/identity' || url === '/api/identity/') {
      return {
        ok: true,
        status: 200,
        json: async () => ({ visitorId: serverVisitorId }),
      };
    }
    if (url === '/api/rewards' || url === '/api/rewards/') {
      assert.equal(JSON.parse(init.body).visitorId, serverVisitorId);
      return {
        ok: true,
        status: 200,
        json: async () => ({ awarded: true }),
      };
    }
    throw new Error(`Unexpected fetch: ${url}`);
  };

  const op1 = crypto.randomUUID();
  const op2 = crypto.randomUUID();
  await awardPoint('object_removal', op1);
  await awardPoint('photo_colorization', op2);

  assert.equal(getPendingRewardCount(), 2);
  assert.equal(calls.length, 0);
  assert.equal(events.filter((e) => e.type === 'earned').length, 2);

  // Reconnect and flush queued points
  env.setOnline(true);
  await syncPendingRewards();

  assert.equal(getPendingRewardCount(), 0);
  assert.equal(calls[0].url, '/api/identity/');
  assert.equal(calls.filter((c) => c.url === '/api/rewards/').length, 2);
  const synced = events.find((e) => e.type === 'synced');
  assert.deepEqual(synced, { type: 'synced', amount: 2, pendingCount: 0 });

  unsubscribe();
});

test('syncPendingRewards recovers if identity cookie refreshes after a 400 response', async () => {
  const env = setupBrowserEnv({ online: false });
  const op = crypto.randomUUID();
  await awardPoint('face_enhancement', op);
  assert.equal(getPendingRewardCount(), 1);

  env.setOnline(true);
  const rotatedId = crypto.randomUUID();
  let identityCalls = 0;
  let rewardCalls = 0;

  globalThis.fetch = async (url, init) => {
    if (url === '/api/identity' || url === '/api/identity/') {
      identityCalls += 1;
      return {
        ok: true,
        status: 200,
        json: async () => ({ visitorId: identityCalls === 1 ? '11111111-1111-4111-8111-111111111111' : rotatedId }),
      };
    }
    if (url === '/api/rewards' || url === '/api/rewards/') {
      rewardCalls += 1;
      const body = JSON.parse(init.body);
      if (body.visitorId !== rotatedId) {
        return { ok: false, status: 400, json: async () => ({ error: 'Invalid reward request.' }) };
      }
      return { ok: true, status: 200, json: async () => ({ awarded: true }) };
    }
    throw new Error(`Unexpected fetch: ${url}`);
  };

  await syncPendingRewards();
  assert.equal(identityCalls, 2);
  assert.equal(rewardCalls, 2);
  assert.equal(getPendingRewardCount(), 0);
});
