/**
 * Exponential backoff helpers for retrying transient failures.
 */
export const DEFAULT_RETRY_OPTIONS = {
  baseMs: 100,
  factor: 2,
  maxMs: 30_000,
  jitterRatio: 0.4,
};

/**
 * Returns the delay before the given zero-based attempt. The delay is
 * the capped exponential backoff plus a random jitter of up to
 * `jitterRatio` of that backoff.
 */
export function delayFor(attempt, options = {}, random = Math.random) {
  if (attempt < 0) {
    throw new RangeError('attempt must be zero or greater');
  }
  const { baseMs, factor, maxMs, jitterRatio } = {
    ...DEFAULT_RETRY_OPTIONS,
    ...options,
  };
  const backoff = Math.min(maxMs, baseMs * factor ** attempt);
  const jitter = Math.floor(random() * backoff * jitterRatio);
  return backoff + jitter;
}

const defaultSleep = (ms) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * Calls `task(attempt)` until it resolves or `attempts` tries have been made.
 * Rejected attempts are delayed by `delayFor` before the next try.
 */
export async function retry(
  task,
  { attempts = 3, sleep = defaultSleep, onRetry, ...delayOptions } = {},
) {
  if (!Number.isInteger(attempts) || attempts < 1) {
    throw new RangeError('attempts must be a positive integer');
  }

  let lastError;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await task(attempt);
    } catch (error) {
      lastError = error;
      if (attempt === attempts - 1) {
        break;
      }
      const delayMs = delayFor(attempt, delayOptions);
      onRetry?.({ attempt, error, delayMs });
      await sleep(delayMs);
    }
  }
  throw lastError;
}
