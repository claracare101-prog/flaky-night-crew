import { getPromotion, listPromotions } from './store.js';

/**
 * Rounds a non-negative cent amount to the nearest `unit`, with halves
 * rounding up (for example, 125 -> 130 when rounding to 10).
 */
export function roundCents(amountCents, unit = 1) {
  if (!Number.isInteger(unit) || unit < 1) {
    throw new RangeError('unit must be a positive integer');
  }
  return Math.floor((amountCents + unit / 2) / unit) * unit;
}

export function subtotalCents(items) {
  return items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);
}

/**
 * Computes the total for a cart. The best active promotion is applied to the
 * cart unless `options.promoCode` requests a specific one.
 */
export function quote(items, options = {}) {
  const subtotal = subtotalCents(items);
  let promotion;
  if (options.promoCode !== undefined) {
    promotion = getPromotion(options.promoCode);
  } else {
    promotion = listPromotions().reduce(
      (best, candidate) =>
        best === undefined || candidate.percentOff > best.percentOff ? candidate : best,
      undefined,
    );
  }

  const percentOff = promotion?.percentOff ?? 0;
  const discountCents = roundCents(Math.round((subtotal * percentOff) / 100));
  const totalCents = roundCents(subtotal - discountCents);
  return { subtotalCents: subtotal, discountCents, totalCents };
}
