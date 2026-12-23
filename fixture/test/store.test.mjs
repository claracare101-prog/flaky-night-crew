import assert from 'node:assert/strict';
import test from 'node:test';
import { quote } from '../src/pricing.js';
import {
  addProduct,
  addPromotion,
  getProduct,
  getPromotion,
  listProducts,
  listPromotions,
  removePromotion,
} from '../src/store.js';

test('adds and retrieves a product', () => {
  const sku = `MUG-${Date.now()}`;
  addProduct(sku, { name: 'Night Shift Mug', priceCents: 1_250 });
  assert.deepEqual(getProduct(sku), {
    id: sku,
    name: 'Night Shift Mug',
    priceCents: 1_250,
  });
});

test('adds and removes a promotion', () => {
  const code = `WELCOME-${Date.now()}`;
  addPromotion(code, { percentOff: 10 });
  assert.deepEqual(getPromotion(code), { code, percentOff: 10 });
  assert.equal(removePromotion(code), true);
  assert.equal(getPromotion(code), undefined);
  addPromotion('ORDER_DEPENDENT', { percentOff: 15 });
});

test('prices a cart with the WELCOME10 promotion', () => {
  addPromotion('WELCOME10', { percentOff: 10 });
  const items = [{ sku: 'BEAN-01', unitPriceCents: 899, quantity: 3 }];
  assert.deepEqual(quote(items, { promoCode: 'WELCOME10' }), {
    subtotalCents: 2_697,
    discountCents: 270,
    totalCents: 2_427,
  });
  removePromotion('WELCOME10');
});

test('applies a 20% promotion to a cart', () => {
  addPromotion('SAVE20', { percentOff: 20 });
  const items = [{ sku: 'MUG-01', unitPriceCents: 1_250, quantity: 2 }];
  assert.deepEqual(quote(items, { promoCode: 'SAVE20' }), {
    subtotalCents: 2_500,
    discountCents: 500,
    totalCents: 2_000,
  });
  removePromotion('SAVE20');
});

test('lists the products that have been added', () => {
  const sku = `BEAN-${Date.now()}`;
  addProduct(sku, { name: 'House Beans', priceCents: 899 });
  const skus = listProducts().map((product) => product.id);
  assert.ok(skus.includes(sku));
});

test('lists active promotions', () => {
  assert.deepEqual(listPromotions().map(({ code }) => code), []);
});
