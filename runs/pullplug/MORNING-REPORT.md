# Flaky Night Crew — Morning Report (2026-12-23)

The suite completed 30 runs across 3 cycles, tracking 17 tests with 3 flaky tests.

| Test | Runs | Fails | Flake % | Wilson 95% CI | Verdict |
|---|---:|---:|---:|---|---|
| lists active promotions | 30 | 13 | 43.3% | 27.4%–60.8% | flaky |
| keeps the backoff delay close to the base delay | 30 | 10 | 33.3% | 19.2%–51.2% | flaky |
| keeps entries available until their ttl runs out | 30 | 7 | 23.3% | 11.8%–40.9% | flaky |
| adds and removes a promotion | 30 | 0 | 0.0% | 0.0%–11.4% | stable |
| adds and retrieves a product | 30 | 0 | 0.0% | 0.0%–11.4% | stable |
| applies a 20% promotion to a cart | 30 | 0 | 0.0% | 0.0%–11.4% | stable |
| drops entries once their ttl has passed | 30 | 0 | 0.0% | 0.0%–11.4% | stable |
| grows the backoff exponentially and caps it at maxMs | 30 | 0 | 0.0% | 0.0%–11.4% | stable |
| lists the products that have been added | 30 | 0 | 0.0% | 0.0%–11.4% | stable |
| prices a cart with the WELCOME10 promotion | 30 | 0 | 0.0% | 0.0%–11.4% | stable |
| prunes expired entries | 30 | 0 | 0.0% | 0.0%–11.4% | stable |
| rejects a non-positive rounding unit | 30 | 0 | 0.0% | 0.0%–11.4% | stable |
| rejects with the last error once attempts are exhausted | 30 | 0 | 0.0% | 0.0%–11.4% | stable |
| retries failed attempts until the task succeeds | 30 | 0 | 0.0% | 0.0%–11.4% | stable |
| rounds cents to the nearest unit with halves rounding up | 30 | 0 | 0.0% | 0.0%–11.4% | stable |
| stores and returns cached values | 30 | 0 | 0.0% | 0.0%–11.4% | stable |
| sums line items into a subtotal | 30 | 0 | 0.0% | 0.0%–11.4% | stable |

## Quarantine

- lists active promotions: `node --test --test-skip-pattern 'lists active promotions'`
- keeps the backoff delay close to the base delay: `node --test --test-skip-pattern 'keeps the backoff delay close to the base delay'`
- keeps entries available until their ttl runs out: `node --test --test-skip-pattern 'keeps entries available until their ttl runs out'`

## Analyst notes

lists active promotions: order-dependence — failure sees leaked 'ORDER_DEPENDENT' promotion from prior test where [] expected.
keeps entries available until their ttl runs out: timing — returns undefined instead of 'abc123' at TTL boundary; expiry/sleep timing race.
keeps the backoff delay close to the base delay: timing — measured retry delay overshot expected window due to timer/scheduler latency.

---
Runtime: 100s  
Mode: llm  
LLM tokens: 13615

