import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReport, quarantineText } from './report.mjs';
import { summarize } from './stats.mjs';

const summaryFor = (...observations) =>
  summarize(observations.flatMap(([name, statuses]) => statuses.map((status) => ({ test: name, status }))));

test('buildReport orders flaky tests first by flake rate, then broken, suspect, and stable', () => {
  const summary = summaryFor(
    ['stable', ['pass', 'pass', 'pass']],
    ['suspect', ['fail', 'pass', 'pass']],
    ['alpha flaky', ['fail', 'fail', 'pass', 'pass']],
    ['broken', ['fail', 'fail']],
    ['beta flaky', ['fail', 'fail', 'fail', 'pass']],
  );
  const report = buildReport({
    summary,
    meta: { date: '2026-12-23', totalSuiteRuns: 15, cycles: 2, runtime: '12s', mode: 'offline', llmTokens: 0, analysis: 'notes' },
  });
  const order = ['beta flaky', 'alpha flaky', 'broken', 'suspect', 'stable'];
  const positions = order.map((name) => report.indexOf(`| ${name} |`));
  assert.ok(positions.every((position) => position >= 0));
  assert.deepEqual(positions, [...positions].sort((left, right) => left - right));
  assert.match(report, /tracking 5 tests with 2 flaky tests\./);
  assert.ok(report.includes('| beta flaky | 4 | 3 | 75.0% |'));
  assert.ok(report.includes('| alpha flaky | 4 | 2 | 50.0% |'));
});

test('buildReport includes a quarantine command for every flaky and broken test', () => {
  const summary = summaryFor(
    ['stable', ['pass', 'pass']],
    ['flaky one', ['fail', 'fail', 'pass']],
    ['broken one', ['fail', 'fail']],
  );
  const report = buildReport({ summary, meta: { date: '2026-12-23' } });
  const quarantine = report.slice(report.indexOf('## Quarantine'));
  assert.ok(quarantine.includes("node --test --test-skip-pattern 'flaky one'"));
  assert.ok(quarantine.includes("node --test --test-skip-pattern 'broken one'"));
  assert.ok(quarantine.indexOf('broken one') < quarantine.indexOf('flaky one'));
  assert.ok(!quarantine.includes('test-skip-pattern \'stable\''));
});

test('buildReport handles a stable-only summary and empty summary', () => {
  const stable = buildReport({
    summary: summaryFor(['steady', ['pass', 'pass']]),
    meta: { date: '2026-12-23', totalSuiteRuns: 2, cycles: 1, analysis: 'All good.' },
  });
  assert.ok(stable.includes('## Quarantine\n\nNothing is currently quarantined.'));
  assert.match(stable, /tracking 1 test with 0 flaky tests\./);
  assert.equal(quarantineText(summaryFor(['steady', ['pass', 'pass']])), '');

  const empty = buildReport({ summary: [], meta: { date: '2026-12-23' } });
  assert.ok(empty.includes('| — | 0 | 0 | 0.0% | — | — |'));
  assert.match(empty, /tracking 0 tests with 0 flaky tests\./);
  assert.match(empty, /completed 0 runs across 0 cycles/);
});

test('buildReport renders the meta footer and defaults when meta is sparse', () => {
  const explicit = buildReport({
    summary: [],
    meta: { date: '2026-12-23', totalSuiteRuns: 7, cycles: 1, runtime: '42s', mode: 'llm', llmTokens: 123, analysis: '  Keep an eye on cache.  ' },
  });
  assert.ok(explicit.startsWith('# Flaky Night Crew — Morning Report (2026-12-23)\n'));
  assert.match(explicit, /completed 7 runs across 1 cycle,/);
  assert.ok(explicit.includes('## Analyst notes\n\nKeep an eye on cache.\n\n---'));
  assert.ok(explicit.endsWith('Runtime: 42s  \nMode: llm  \nLLM tokens: 123\n'));

  const defaults = buildReport({ summary: [] });
  assert.ok(defaults.includes(`(${new Date().toISOString().slice(0, 10)})`));
  assert.ok(defaults.includes('No analyst notes are available yet.'));
  assert.ok(defaults.endsWith('Runtime: unknown  \nMode: offline  \nLLM tokens: 0\n'));
});

test('buildReport escapes pipes in test names and quotes in quarantine commands', () => {
  const summary = summaryFor(
    ["it's flaky", ['fail', 'fail', 'pass']],
    ['a | b', ['fail', 'fail', 'pass']],
  );
  const report = buildReport({ summary, meta: { date: '2026-12-23' } });
  assert.ok(report.includes('| a \\| b | 3 | 2 | 66.7% |'));
  assert.ok(report.includes("node --test --test-skip-pattern 'it\\'s flaky'"));
  assert.ok(report.includes("node --test --test-skip-pattern 'a | b'"));
});

test('quarantineText returns one test name per line only when needed', () => {
  const summary = summaryFor(
    ['flaky', ['fail', 'fail', 'pass']],
    ['broken', ['fail', 'fail']],
    ['stable', ['pass', 'pass']],
  );
  const text = quarantineText(summary);
  assert.equal(text, 'broken\nflaky\n');
  assert.equal(quarantineText([]), '');
});
