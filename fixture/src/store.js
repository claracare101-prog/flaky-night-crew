/**
 * Shared in-memory store holding the catalog and active promotions.
 */
const state = {
  products: new Map(),
  promotions: new Map(),
};

export function addProduct(id, { name, priceCents }) {
  const product = { id, name, priceCents };
  state.products.set(id, product);
  return product;
}

export function getProduct(id) {
  return state.products.get(id);
}

export function removeProduct(id) {
  return state.products.delete(id);
}

export function listProducts() {
  return [...state.products.values()];
}

export function addPromotion(code, { percentOff }) {
  state.promotions.set(code, { code, percentOff });
}

export function getPromotion(code) {
  return state.promotions.get(code);
}

export function removePromotion(code) {
  return state.promotions.delete(code);
}

export function listPromotions() {
  return [...state.promotions.values()];
}

export function clearPromotions() {
  state.promotions.clear();
}
