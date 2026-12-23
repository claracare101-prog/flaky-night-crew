import assert from 'node:assert/strict';
import test from 'node:test';
import { delayFor, retry } from '../src/retry.js';

test('grows the backoff exponentially and caps it at maxMs', () => {
  const noJitter = () => 0;
  assert.equal(delayFor(0, { baseMs: 100 }, noJitter), 100);
  assert.equal(delayFor(1, { baseMs: 100 }, noJitter), 200);
  assert.equal(delayFor(2, { baseMs: 100 }, noJitter), 400);
  assert.equal(delayFor(10, { baseMs: 100, maxMs: 1_000 }, noJitter), 1_000);
});

test('retries failed attempts until the task succeeds', async () => {
  const delays = [];
  const sleep = async (ms) => {
    delays.push(ms);
  };
  let calls = 0;

  const result = await retry(
    async () => {
      calls += 1;
      if (calls < 3) {
        throw new Error(`transient failure ${calls}`);
      }
      return 'done';
    },
    { attempts: 4, sleep },
  );

  assert.equal(result, 'done');
  assert.equal(calls, 3);
  assert.equal(delays.length, 2);
});

test('rejects with the last error once attempts are exhausted', async () => {
  const sleep = async () => {};
  const errors = [new Error('first'), new Error('second')];
  let calls = 0;

  await assert.rejects(
    retry(
      async () => {
        const error = errors[calls];
        calls += 1;
        throw error;
      },
      { attempts: 2, sleep },
    ),
    /second/,
  );
  assert.equal(calls, 2);
});

test('keeps the backoff delay close to the base delay', () => {
  const delay = delayFor(2, { baseMs: 100 });
  assert.ok(delay >= 400, `delay ${delay}ms was below the base backoff`);
  assert.ok(delay <= 500, `delay ${delay}ms overshot the expected window`);
});
