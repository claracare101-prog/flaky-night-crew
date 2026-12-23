import test from 'node:test';
import assert from 'node:assert/strict';
import { failureExcerpts, parseTap } from './parse.mjs';

test('parseTap handles empty output', () => {
  assert.deepEqual(parseTap(''), []);
});

test('parseTap reads top-level pass and fail results', () => {
  const tap = `TAP version 13
# Subtest: suite
    1..2
    ok 1 - nested
    not ok 2 - nested failure
ok 1 - passes (2.4ms)
not ok 2 - fails # time=3.1ms
1..2
# tests 2`;
  assert.deepEqual(parseTap(tap), [
    { test: 'passes', status: 'pass' },
    { test: 'fails', status: 'fail' },
  ]);
});

test('parseTap accepts CRLF and preserves names containing punctuation', () => {
  assert.deepEqual(parseTap('ok 1 - handles # hash (1ms)\r\n'), [{ test: 'handles', status: 'pass' }]);
});

test('failureExcerpts returns failing diagnostic blocks only', () => {
  const tap = `ok 1 - good
not ok 2 - bad (4ms)
  ---
  message: boom
  ...
ok 3 - later
not ok 4 - worse
  ---
  message: again
  ...`;
  assert.equal(failureExcerpts(tap), `not ok 2 - bad (4ms)\n  ---\n  message: boom\n  ...\n\nnot ok 4 - worse\n  ---\n  message: again\n  ...`);
});

test('failureExcerpts honors the character limit and invalid limits', () => {
  assert.equal(failureExcerpts('not ok 1 - bad\n  message: a very long failure', 20).length, 20);
  assert.equal(failureExcerpts('not ok 1 - bad', 0), '');
});
