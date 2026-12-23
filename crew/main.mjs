#!/usr/bin/env node
import { appendFile, mkdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { summarize } from './stats.mjs';
import { buildReport, quarantineText } from './report.mjs';
import { atomicWrite, loadState, mode, runCycle } from './runner.mjs';

function options(argv) {
  const result = { hours: 6, cycleMinutes: 10, batchRuns: 20 };
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index].replace(/^--/, '');
    if (key === 'target') result.target = argv[++index];
    else if (key === 'out') result.out = argv[++index];
    else if (key === 'hours') result.hours = Number(argv[++index]);
    else if (key === 'cycle-minutes') result.cycleMinutes = Number(argv[++index]);
    else if (key === 'cycle-seconds') result.cycleSeconds = Number(argv[++index]);
    else if (key === 'batch-runs') result.batchRuns = Number(argv[++index]);
    else if (key === 'cycles') result.cycles = Number(argv[++index]);
  }
  if (!result.target || !result.out) throw new Error('--target and --out are required');
  return result;
}

const sleep = (milliseconds) => new Promise((resolveSleep) => setTimeout(resolveSleep, milliseconds));

async function readAnalysis(out) {
  try {
    const entries = (await (await import('node:fs/promises')).readdir(out)).filter((entry) => /^analysis-cycle-\d+\.md$/.test(entry)).sort();
    return entries.length ? (await readFile(join(out, entries.at(-1)), 'utf8')).replace(/^# Analysis[^\n]*\n\n/, '').trim() : '';
  } catch { return ''; }
}

async function main() {
  const config = options(process.argv.slice(2));
  const out = resolve(config.out);
  const target = resolve(config.target);
  await mkdir(out, { recursive: true });
  const log = async (message) => appendFile(join(out, 'crew.log'), `${new Date().toISOString()} ${message}\n`);
  let state = await loadState(out);
  const startedAt = state?.startedAt || new Date().toISOString();
  state ||= { startedAt, cyclesDone: [], totalSuiteRuns: 0, llmTokens: 0 };
  await log(state.cyclesDone.length ? `resume detected cycles=${state.cyclesDone.join(',')}` : `start mode=${mode}`);
  const interval = (config.cycleSeconds ?? config.cycleMinutes * 60) * 1000;
  const deadline = new Date(startedAt).getTime() + config.hours * 60 * 60 * 1000;
  let nextCycle = 1;
  while (true) {
    while (state.cyclesDone.includes(nextCycle)) nextCycle += 1;
    if ((config.cycles !== undefined && state.cyclesDone.length >= config.cycles) || Date.now() >= deadline) break;
    const cycleStart = Date.now();
    await log(`cycle start cycle=${nextCycle}`);
    const checkpointPath = join(out, `checkpoint-cycle-${nextCycle}.json`);
    const result = await runCycle({
      target, out, cycle: nextCycle, batchRuns: config.batchRuns, state,
      saveCheckpoint: (checkpoint) => atomicWrite(checkpointPath, checkpoint), log,
    });
    const tokenValue = result.usage?.totalTokens ?? result.usage?.total_tokens ?? (result.usage?.inputTokens || 0) + (result.usage?.outputTokens || 0);
    state = { ...state, cyclesDone: [...state.cyclesDone, nextCycle].sort((a, b) => a - b), totalSuiteRuns: state.totalSuiteRuns + config.batchRuns, llmTokens: state.llmTokens + tokenValue };
    await atomicWrite(join(out, 'state.json'), state);
    const analysis = `# Analysis cycle ${nextCycle} — ${new Date().toISOString()}\n\n${mode === 'offline' ? 'Offline mode: echo provider used.\n\n' : ''}${result.analysis || 'No analyst output was returned.'}\n`;
    await atomicWrite(join(out, `analysis-cycle-${nextCycle}.md`), analysis);
    await log(`analysis saved cycle=${nextCycle}`);
    const summary = summarize(await (await import('./runner.mjs')).readAllResults(out));
    const meta = { totalSuiteRuns: state.totalSuiteRuns, cycles: state.cyclesDone.length, runtime: `${Math.round((Date.now() - new Date(startedAt).getTime()) / 1000)}s`, mode, llmTokens: state.llmTokens, analysis: await readAnalysis(out) };
    await atomicWrite(join(out, 'MORNING-REPORT.md'), buildReport({ summary, meta }));
    await atomicWrite(join(out, 'quarantine.txt'), quarantineText(summary));
    await log(`report written cycle=${nextCycle} counts=${summary.length}`);
    await log(`cycle end cycle=${nextCycle}`);
    nextCycle += 1;
    const remaining = Math.max(0, interval - (Date.now() - cycleStart));
    if (remaining > 0 && (config.cycles === undefined || state.cyclesDone.length < config.cycles) && Date.now() < deadline) {
      await log(`sleep until next cycle ms=${remaining}`);
      for (let left = remaining; left > 0; left -= 5000) await sleep(Math.min(5000, left));
    }
  }
  const summary = summarize(await (await import('./runner.mjs')).readAllResults(out));
  const meta = { totalSuiteRuns: state.totalSuiteRuns, cycles: state.cyclesDone.length, runtime: `${Math.round((Date.now() - new Date(startedAt).getTime()) / 1000)}s`, mode, llmTokens: state.llmTokens, analysis: await readAnalysis(out) };
  await atomicWrite(join(out, 'MORNING-REPORT.md'), buildReport({ summary, meta }));
  await atomicWrite(join(out, 'quarantine.txt'), quarantineText(summary));
  await log('finished');
}

try { await main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
