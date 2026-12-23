# Analysis cycle 3 — 2026-12-23T00:42:43.817Z

lists active promotions: order-dependence — failure sees leaked 'ORDER_DEPENDENT' promotion from prior test where [] expected.
keeps entries available until their ttl runs out: timing — returns undefined instead of 'abc123' at TTL boundary; expiry/sleep timing race.
keeps the backoff delay close to the base delay: timing — measured retry delay overshot expected window due to timer/scheduler latency.

