/**
 * Minimal time-to-live cache used to hold short-lived lookup results.
 */
export function createCache({ defaultTtlMs = 60_000, now = Date.now } = {}) {
  const entries = new Map();

  function isExpired(entry, at) {
    return at >= entry.expiresAt;
  }

  return {
    set(key, value, ttlMs = defaultTtlMs) {
      const expiresAt = now() + ttlMs;
      entries.set(key, { value, expiresAt });
      return value;
    },

    get(key) {
      const entry = entries.get(key);
      if (entry === undefined) {
        return undefined;
      }
      if (isExpired(entry, now())) {
        entries.delete(key);
        return undefined;
      }
      return entry.value;
    },

    has(key) {
      return this.get(key) !== undefined;
    },

    delete(key) {
      return entries.delete(key);
    },

    prune() {
      const at = now();
      let removed = 0;
      for (const [key, entry] of entries) {
        if (isExpired(entry, at)) {
          entries.delete(key);
          removed += 1;
        }
      }
      return removed;
    },

    get size() {
      return entries.size;
    },
  };
}
