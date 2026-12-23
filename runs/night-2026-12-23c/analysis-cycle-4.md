# Analysis cycle 4 — 2026-12-23T11:25:40.883Z

keeps entries available until their ttl runs out — timing: the entry is already undefined before the TTL boundary, suggesting timing-sensitive expiration.

lists active promotions — order-dependence: the failure explicitly reports the ORDER_DEPENDENT marker.

keeps the backoff delay close to the base delay — randomness: variable jitter produces delays that sometimes exceed the asserted window.

