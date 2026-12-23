const Z_SCORE = 1.96;

/**
 * Summarize pass/fail observations by test name.
 * @param {{test: string, status: 'pass'|'fail'}[]} results
 * @returns {{test: string, runs: number, fails: number, flakeRate: number, wilsonLow: number, wilsonHigh: number, verdict: string}[]}
 */
export function summarize(results) {
  const byTest = new Map();

  for (const result of results) {
    if (!byTest.has(result.test)) {
      byTest.set(result.test, { runs: 0, fails: 0 });
    }
    const counts = byTest.get(result.test);
    counts.runs += 1;
    if (result.status === 'fail') counts.fails += 1;
  }

  return [...byTest].map(([test, counts]) => {
    const { runs, fails } = counts;
    const flakeRate = fails / runs;
    const { low, high } = wilsonInterval(fails, runs);
    let verdict = 'stable';
    if (fails === runs) verdict = 'broken';
    else if (fails >= 2 && fails < runs) verdict = 'flaky';
    else if (fails === 1) verdict = 'suspect';

    return { test, runs, fails, flakeRate, wilsonLow: low, wilsonHigh: high, verdict };
  });
}

/** @param {ReturnType<typeof summarize>} summary */
export function quarantineList(summary) {
  return summary
    .filter((item) => item.verdict === 'flaky' || item.verdict === 'broken')
    .sort((left, right) => right.flakeRate - left.flakeRate)
    .map((item) => item.test);
}

function wilsonInterval(successes, trials) {
  const proportion = successes / trials;
  const denominator = 1 + (Z_SCORE ** 2 / trials);
  const centre = proportion + (Z_SCORE ** 2 / (2 * trials));
  const margin = Z_SCORE * Math.sqrt((proportion * (1 - proportion) + (Z_SCORE ** 2 / (4 * trials))) / trials);
  return {
    low: Math.max(0, (centre - margin) / denominator),
    high: Math.min(1, (centre + margin) / denominator),
  };
}
