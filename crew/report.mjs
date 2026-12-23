import { quarantineList } from './stats.mjs';

function percent(value) { return `${(value * 100).toFixed(1)}%`; }
function interval(item) { return `${percent(item.wilsonLow)}–${percent(item.wilsonHigh)}`; }

export function buildReport({ summary, meta = {} }) {
  const rank = { flaky: 0, broken: 1, suspect: 2, stable: 3 };
  const sorted = [...summary].sort((a, b) => (rank[a.verdict] - rank[b.verdict]) || b.flakeRate - a.flakeRate || a.test.localeCompare(b.test));
  const quarantined = quarantineList(summary);
  const notes = meta.analysis || 'No analyst notes are available yet.';
  const suiteRuns = meta.totalSuiteRuns ?? 0;
  const cycles = meta.cycles ?? 0;
  const flaky = summary.filter((item) => item.verdict === 'flaky').length;
  const rows = sorted.map((item) => `| ${item.test.replaceAll('|', '\\|')} | ${item.runs} | ${item.fails} | ${percent(item.flakeRate)} | ${interval(item)} | ${item.verdict} |`).join('\n') || '| — | 0 | 0 | 0.0% | — | — |';
  const quarantine = quarantined.length
    ? quarantined.map((name) => `- ${name}: ${String.fromCharCode(96)}node --test --test-skip-pattern '${name.replaceAll("'", "\\'")}'${String.fromCharCode(96)}`).join('\n')
    : 'Nothing is currently quarantined.';
  return `# Flaky Night Crew — Morning Report (${meta.date || new Date().toISOString().slice(0, 10)})

The suite completed ${suiteRuns} runs across ${cycles} cycle${cycles === 1 ? '' : 's'}, tracking ${summary.length} test${summary.length === 1 ? '' : 's'} with ${flaky} flaky test${flaky === 1 ? '' : 's'}.

| Test | Runs | Fails | Flake % | Wilson 95% CI | Verdict |
|---|---:|---:|---:|---|---|
${rows}

## Quarantine

${quarantine}

## Analyst notes

${notes.trim()}

---
Runtime: ${meta.runtime || 'unknown'}  
Mode: ${meta.mode || 'offline'}  
LLM tokens: ${meta.llmTokens ?? 0}
`;
}

export function quarantineText(summary) {
  const list = quarantineList(summary);
  return list.length ? `${list.join('\n')}\n` : '';
}
