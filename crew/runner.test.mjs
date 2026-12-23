import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildReport, quarantineText } from './report.mjs';
import { summarize } from './stats.mjs';

// Must be cleared before runner.mjs (and its agents.mjs import) is evaluated.
delete process.env.CREW_LLM_API_KEY;
delete process.env.MELDPORT_API_KEY;
// The spawned target suite must behave like a top-level `node --test` run.
delete process.env.NODE_TEST_CONTEXT;
delete process.env.NODE_TEST_WORKER_ID;

const { atomicWrite, loadState, mode, readAllResults, runCycle } = await import('./runner.mjs');

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fixtureTarget = join(root, 'fixture');

async function tempOut(t) {
  const out = await mkdtemp(join(tmpdir(), 'flaky-night-crew-'));
  t.after(() => rm(out, { recursive: true, force: true }));
  return out;
}

async function readLines(path) {
  const text = await readFile(path, 'utf8');
  return text.split(/\r?\n/).filter(Boolean);
}

test('runCycle runs a 3-run offline batch and does not duplicate cached results', { timeout: 120000 }, async (t) => {
  assert.equal(mode, 'offline');
  const out = await tempOut(t);
  const logEntries = [];
  const log = async (message) => { logEntries.push(message); };
  const saveCheckpoint = (checkpoint) => atomicWrite(join(out, 'checkpoint-cycle-1.json'), checkpoint);
  const state = { startedAt: new Date().toISOString(), cyclesDone: [], totalSuiteRuns: 0, llmTokens: 0 };
  assert.equal(await loadState(out), null);

  const first = await runCycle({ target: fixtureTarget, out, cycle: 1, batchRuns: 3, state, saveCheckpoint, log });

  const lines = await readLines(join(out, 'results.jsonl'));
  assert.equal(lines.length, 3);
  const records = lines.map((line) => JSON.parse(line));
  assert.deepEqual(records.map((record) => record.run), [1, 2, 3]);
  assert.ok(records.every((record) => record.cycle === 1));
  assert.ok(records.every((record) => typeof record.ts === 'string' && record.ts.length > 0));
  assert.ok(records.every((record) => Array.isArray(record.results) && record.results.length > 0));
  assert.ok(records.every((record) => typeof record.failures === 'string'));

  assert.equal(first.analysisFailed, undefined);
  assert.equal(typeof first.analysis, 'string');
  assert.ok(first.analysis.length > 0);
  assert.equal(first.usage.totalTokens, first.usage.inputTokens + first.usage.outputTokens);

  const allResults = await readAllResults(out);
  const summary = summarize(allResults);
  assert.equal(summary.length, first.summary.length);
  assert.ok(summary.length > 0);
  assert.ok(summary.every((item) => item.runs === 3));
  assert.equal(allResults.length, records.length * records[0].results.length);

  // Persist the same inputs main.mjs uses to build the analysis/state/report artifacts.
  const analysisPath = join(out, 'analysis-cycle-1.md');
  await atomicWrite(analysisPath, `# Analysis cycle 1 — ${new Date().toISOString()}\n\n${first.analysis}\n`);
  assert.ok((await readFile(analysisPath, 'utf8')).includes(first.analysis));

  const nextState = { ...state, cyclesDone: [1], totalSuiteRuns: 3, llmTokens: first.usage.totalTokens };
  await atomicWrite(join(out, 'state.json'), nextState);
  assert.deepEqual(await loadState(out), nextState);

  const report = buildReport({
    summary,
    meta: { totalSuiteRuns: 3, cycles: 1, mode, llmTokens: first.usage.totalTokens, analysis: first.analysis },
  });
  assert.ok(report.includes(`tracking ${summary.length} test`));
  assert.ok(report.includes(`Mode: ${mode}`));
  assert.ok(report.includes('LLM tokens: 0'));
  await atomicWrite(join(out, 'MORNING-REPORT.md'), report);
  await atomicWrite(join(out, 'quarantine.txt'), quarantineText(summary));
  assert.ok(report.length > 0);

  const files = await readdir(out);
  for (const expected of ['results.jsonl', 'checkpoint-cycle-1.json', 'analysis-cycle-1.md', 'state.json', 'MORNING-REPORT.md', 'quarantine.txt']) {
    assert.ok(files.includes(expected), `expected ${expected} in ${files.join(', ')}`);
  }
  assert.ok(logEntries.some((entry) => entry.includes('checkpoint saved cycle=1')));

  const second = await runCycle({ target: fixtureTarget, out, cycle: 1, batchRuns: 3, state: nextState, saveCheckpoint: async () => {}, log });
  const linesAfter = await readLines(join(out, 'results.jsonl'));
  assert.equal(linesAfter.length, 3);
  assert.deepEqual(linesAfter, lines);
  assert.equal(typeof second.analysis, 'string');
  assert.ok(second.analysis.length > 0);
  assert.equal(second.summary.length, first.summary.length);
});

test('runCycle logs a broken run when the target has no tests', { timeout: 120000 }, async (t) => {
  const out = await tempOut(t);
  const logEntries = [];
  const result = await runCycle({
    target: join(out, 'missing-target'),
    out,
    cycle: 1,
    batchRuns: 1,
    state: { cyclesDone: [] },
    saveCheckpoint: async () => {},
    log: async (message) => { logEntries.push(message); },
  });

  const lines = await readLines(join(out, 'results.jsonl'));
  assert.equal(lines.length, 1);
  const [record] = lines.map((line) => JSON.parse(line));
  assert.equal(record.cycle, 1);
  assert.equal(record.run, 1);
  assert.deepEqual(record.results, []);
  assert.ok(logEntries.includes('broken run cycle=1 run=1: zero parsed tests'));
  assert.equal(result.analysisFailed, undefined);
  assert.equal(typeof result.analysis, 'string');
});

test('loadState returns null when missing and rethrows corrupt state', async (t) => {
  const out = await tempOut(t);
  assert.equal(await loadState(out), null);
  await writeFile(join(out, 'state.json'), '{"cyclesDone":[1]');
  await assert.rejects(loadState(out));
  await atomicWrite(join(out, 'state.json'), { cyclesDone: [1, 2] });
  assert.deepEqual(await loadState(out), { cyclesDone: [1, 2] });
});

test('atomicWrite writes strings verbatim and replaces files without leftovers', async (t) => {
  const out = await tempOut(t);
  await atomicWrite(join(out, 'note.md'), '# first');
  await atomicWrite(join(out, 'note.md'), '# second');
  assert.equal(await readFile(join(out, 'note.md'), 'utf8'), '# second\n');
  assert.deepEqual(await readdir(out), ['note.md']);
});

test('readAllResults flattens records and skips malformed lines', async (t) => {
  const out = await tempOut(t);
  assert.deepEqual(await readAllResults(out), []);
  await writeFile(join(out, 'results.jsonl'), [
    JSON.stringify({ results: [{ test: 'a', status: 'pass' }] }),
    '{not json',
    '',
    JSON.stringify({ results: [{ test: 'b', status: 'fail' }] }),
  ].join('\n'));
  assert.deepEqual(await readAllResults(out), [
    { test: 'a', status: 'pass' },
    { test: 'b', status: 'fail' },
  ]);
});
