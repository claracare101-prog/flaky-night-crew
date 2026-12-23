# Corner Store Service

A small sample service that models the pieces of an online corner store in
plain Node.js (ES modules, no runtime dependencies).

- `src/cache.js` provides a small in-memory cache whose entries expire after a
  time-to-live.
- `src/retry.js` provides exponential backoff with jitter and a `retry` helper
  for tasks that may fail transiently.
- `src/store.js` is a process-wide in-memory store for the product catalog and
  active promotions.
- `src/pricing.js` computes cart subtotals, rounds cent amounts and applies the
  store's active promotions.

## Running the tests

Requires Node.js 22 or newer:

```sh
npm test
```

The test script runs `node --test` over `test/` with randomized test ordering.
