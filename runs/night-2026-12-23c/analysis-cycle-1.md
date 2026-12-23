# Analysis cycle 1 — 2026-12-23T10:55:04.356Z

keeps entries available until their ttl runs out — timing: the TTL-sensitive assertion intermittently observes the entry as expired, returning undefined instead of abc123.

lists active promotions — order-dependence: the failure explicitly reports an unexpected ORDER_DEPENDENT state, indicating leaked or sequence-sensitive state.

keeps the backoff delay close to the base delay — timing: measured delays vary and overshoot the narrow expected window, likely due to scheduler or runtime timing jitter.

