import test from 'node:test';
import assert from 'node:assert/strict';
import { quarantineList, summarize } from './stats.mjs';

test('summarize returns an empty array for no results', () => {
  assert.deepEqual(summarize([]), []);
});

test('summarize counts a single passing run as stable', () => {
  const [item] = summarize([{ test: 'works', status: 'pass' }]);
  assert.equal(item.test, 'works');
  assert.equal(item.runs, 1);
  assert.equal(item.fails, 0);
  assert.equal(item.flakeRate, 0);
  assert.equal(item.verdict, 'stable');
  assert.equal(item.wilsonLow, 0);
  assert.ok(item.wilsonHigh > 0 && item.wilsonHigh < 1);
});

test('classifies stable, suspect, flaky, and broken tests', () => {
  const summary = summarize([
    { test: 'stable', status: 'pass' }, { test: 'stable', status: 'pass' },
    { test: 'suspect', status: 'fail' }, { test: 'suspect', status: 'pass' },
    { test: 'flaky', status: 'fail' }, { test: 'flaky', status: 'pass' },
    { test: 'flaky', status: 'fail' }, { test: 'broken', status: 'fail' },
    { test: 'broken', status: 'fail' },
  ]);
  assert.deepEqual(summary.map(({ test: name, verdict }) => [name, verdict]), [
    ['stable', 'stable'], ['suspect', 'suspect'], ['flaky', 'flaky'], ['broken', 'broken'],
  ]);
  assert.equal(summary.find(({ test: name }) => name === 'flaky').flakeRate, 2 / 3);
});

test('Wilson intervals are bounded and contain the observed rate', () => {
  for (const item of summarize([
    { test: 'mixed', status: 'fail' }, { test: 'mixed', status: 'pass' },
    { test: 'mixed', status: 'pass' }, { test: 'mixed', status: 'fail' },
  ])) {
    assert.ok(item.wilsonLow >= 0 && item.wilsonLow <= item.flakeRate);
    assert.ok(item.wilsonHigh >= item.flakeRate && item.wilsonHigh <= 1);
  }
});

test('quarantineList selects and sorts flaky and broken tests', () => {
  const summary = summarize([
    { test: 'flaky', status: 'fail' }, { test: 'flaky', status: 'pass' }, { test: 'flaky', status: 'fail' },
    { test: 'broken', status: 'fail' }, { test: 'broken', status: 'fail' },
    { test: 'suspect', status: 'fail' }, { test: 'suspect', status: 'pass' },
  ]);
  assert.deepEqual(quarantineList(summary), ['broken', 'flaky']);
});
