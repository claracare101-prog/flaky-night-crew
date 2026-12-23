# Analysis cycle 5 — 2026-12-23T11:34:58.417Z

keeps entries available until their ttl runs out — timing: the entry expires before the assertion, indicating a TTL boundary or asynchronous timing race.

lists active promotions — order-dependence: the failure explicitly reports an unexpected ORDER_DEPENDENT condition.

keeps the backoff delay close to the base delay — randomness: variable delays overshoot the expected range, consistent with jitter or nondeterministic backoff behavior.

