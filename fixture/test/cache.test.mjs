import assert from 'node:assert/strict';
import test from 'node:test';
import { createCache } from '../src/cache.js';

function fakeClock(start = 1_000) {
  let current = start;
  return {
    now: () => current,
    advance(ms) {
      current += ms;
    },
  };
}

const sleep = (ms) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

test('stores and returns cached values', () => {
  const cache = createCache();
  cache.set('user:1', { name: 'Ada' });
  assert.deepEqual(cache.get('user:1'), { name: 'Ada' });
  assert.equal(cache.has('user:1'), true);
});

test('drops entries once their ttl has passed', () => {
  const clock = fakeClock();
  const cache = createCache({ now: clock.now });
  cache.set('rate:eur', 1.08, 500);
  clock.advance(499);
  assert.equal(cache.get('rate:eur'), 1.08);
  clock.advance(1);
  assert.equal(cache.get('rate:eur'), undefined);
  assert.equal(cache.has('rate:eur'), false);
});

test('prunes expired entries', () => {
  const clock = fakeClock();
  const cache = createCache({ now: clock.now });
  cache.set('a', 1, 100);
  cache.set('b', 2, 300);
  clock.advance(150);
  assert.equal(cache.prune(), 1);
  assert.equal(cache.size, 1);
  assert.equal(cache.get('b'), 2);
});

test('keeps entries available until their ttl runs out', async () => {
  const cache = createCache({ defaultTtlMs: 72 });
  cache.set('session-token', 'abc123');
  await sleep(59);
  assert.equal(cache.get('session-token'), 'abc123');
});
