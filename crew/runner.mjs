import { appendFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { resolve, join } from 'node:path';
import { parseTap, failureExcerpts } from './parse.mjs';
import { summarize } from './stats.mjs';
import { agentStep, AgentWorkflowRunner, createOmega, defineWorkflow, inputStep, outputStep, tool, toolStep } from '@future-agi/omega-core';
import { analyst, mode, provider } from './agents.mjs';

const atomicWrite = async (path, value) => {
  const temporary = `${path}.tmp-${process.pid}`;
  await writeFile(temporary, `${typeof value === 'string' ? value : JSON.stringify(value, null, 2)}\n`);
  await rename(temporary, path);
};

async function loadState(out) {
  try { return JSON.parse(await readFile(join(out, 'state.json'), 'utf8')); } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

function runSuite(target) {
  return new Promise((resolveRun) => {
    const major = Number(process.versions.node.split('.')[0]);
    const args = ['--test', '--test-reporter=tap', ...(major >= 24 ? ['--test-randomize'] : [])];
    const child = spawn(process.execPath, args, { cwd: target, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('error', (error) => resolveRun({ stdout: `${stdout}\n${error.message}`, stderr }));
    child.on('close', () => resolveRun({ stdout, stderr }));
  });
}

async function readResultRecords(out) {
  try {
    const text = await readFile(join(out, 'results.jsonl'), 'utf8');
    return text.split(/\r?\n/).filter(Boolean).flatMap((line) => {
      try { return [JSON.parse(line)]; } catch { return []; }
    });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

export async function readAllResults(out) {
  return (await readResultRecords(out)).flatMap((record) => record.results || []);
}

export function createCrewWorkflow(batchTool) {
  return defineWorkflow({
    name: 'flaky-night-cycle',
    steps: [
      inputStep(),
      toolStep('batch', batchTool, { arguments: { cycle: '{{input.cycle}}' } }),
      agentStep('analyze', analyst, { input: 'Current test summary and failure excerpts:\n{{nodes.batch.content.summary}}' }),
      outputStep('final', { inputFrom: 'nodes.analyze.content' }),
    ],
  });
}

const ANALYST_VERDICTS = new Set(['flaky', 'suspect', 'broken']);

async function analystPayload(out, cycle, batchRuns) {
  const records = (await readResultRecords(out)).filter((record) => Number(record.cycle) === cycle).slice(-batchRuns);
  const summary = summarize(await readAllResults(out)).filter((item) => ANALYST_VERDICTS.has(item.verdict));
  const excerpts = records.map((record) => record.failures).filter(Boolean);
  return { summary, excerpts };
}

export async function runCycle({ target, out, cycle, batchRuns, state, saveCheckpoint, log }) {
  const cached = state.cyclesDone.includes(cycle);
  const batchTool = tool({
    name: 'batch',
    description: 'Run the target test suite sequentially and summarize the observations.',
    inputSchema: { cycle: 'string' },
    execute: async () => {
      const existing = (await readResultRecords(out)).filter((record) => Number(record.cycle) === cycle);
      if (!cached && existing.length < batchRuns) {
        for (let run = existing.length + 1; run <= batchRuns; run += 1) {
          const started = new Date().toISOString();
          const execution = await runSuite(target);
          const parsed = parseTap(execution.stdout);
          const failures = failureExcerpts(execution.stdout, 2000);
          const record = { ts: started, cycle, run, results: parsed, failures };
          await appendFile(join(out, 'results.jsonl'), `${JSON.stringify(record)}\n`);
          if (parsed.length === 0) {
            await log(`broken run cycle=${cycle} run=${run}: zero parsed tests`);
          }
        }
      }
      const payload = await analystPayload(out, cycle, batchRuns);
      return { summary: JSON.stringify(payload) };
    },
  });
  const workflow = createCrewWorkflow(batchTool);
  const app = createOmega({ providers: [provider], tools: [batchTool], agents: [analyst] });
  const usageEvents = [];
  const runner = new AgentWorkflowRunner({
    runtime: app.runtime,
    agents: [analyst.spec],
    onEvent: async (event) => {
      if (event.kind === 'workflow.model.stream') usageEvents.push(event);
      if (event.kind === 'workflow.checkpointed') {
        await saveCheckpoint({ state: event.checkpoint, input: event.checkpoint?.state?.input });
        await log(`checkpoint saved cycle=${cycle}`);
      }
    },
  });
  let result;
  try {
    result = await runner.run(workflow.workflow, { input: { cycle: String(cycle) } });
  } catch (error) {
    const reason = String(error?.message || error).replace(/[\r\n]+/g, ' ');
    const summary = summarize(await readAllResults(out));
    const analysis = `Analysis failed for cycle ${cycle}: ${reason}`;
    await log(`analysis failed cycle=${cycle} reason=${reason}`);
    await atomicWrite(join(out, `analysis-cycle-${cycle}.md`), `# Analysis cycle ${cycle} — ${new Date().toISOString()}\n\n${analysis}\n`);
    return { analysis, analysisFailed: true, summary, usage: collectUsage({}) };
  }
  const output = result.output ?? result.state?.nodes?.final?.content ?? result.state?.nodes?.analyze?.content ?? '';
  const usage = collectUsage({ result, usageEvents });
  const analysis = extractText(output) || extractText(result.state?.nodes?.analyze?.content) || '';
  if (!analysis) await log(`analysis empty cycle=${cycle}: analyst returned no text (provider unreachable or step failed)`);
  return { analysis: analysis || `Analysis unavailable for cycle ${cycle}: analyst returned no text.`, summary: summarize(await readAllResults(out)), usage };
}

function extractText(value) {
  if (typeof value === 'string') return value.trim();
  if (!value || typeof value !== 'object') return '';
  for (const key of ['content', 'text', 'output', 'message']) {
    const text = extractText(value[key]);
    if (text) return text;
  }
  return '';
}

function collectUsage(value) {
  const totals = { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
  const seen = new Set();
  const visit = (current) => {
    if (!current || typeof current !== 'object' || seen.has(current)) return;
    seen.add(current);
    if (current.usage && typeof current.usage === 'object') {
      for (const [key, target] of [['inputTokens', 'inputTokens'], ['input_tokens', 'inputTokens'], ['outputTokens', 'outputTokens'], ['output_tokens', 'outputTokens'], ['totalTokens', 'totalTokens'], ['total_tokens', 'totalTokens']]) {
        if (Number.isFinite(current.usage[key])) totals[target] += current.usage[key];
      }
    }
    for (const child of Object.values(current)) visit(child);
  };
  visit(value);
  if (totals.totalTokens === 0) totals.totalTokens = totals.inputTokens + totals.outputTokens;
  return totals;
}

export { atomicWrite, loadState, mode };
