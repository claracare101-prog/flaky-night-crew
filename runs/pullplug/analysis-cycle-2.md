# Analysis cycle 2 — 2026-12-23T00:42:08.146Z

lists active promotions: order-dependence — returns leaked ['ORDER_DEPENDENT'] instead of an empty list, indicating shared state or test-order leakage.
keeps entries available until their ttl runs out: timing — real-time TTL window; the entry is already undefined when checked, consistent with expiry/scheduling race.
keeps the backoff delay close to the base delay: randomness — captured delay values (505-542ms) overshoot the expected window, consistent with randomized backoff jitter; test duration itself is only ~1-3ms.

