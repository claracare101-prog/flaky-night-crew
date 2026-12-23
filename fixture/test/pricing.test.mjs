import assert from 'node:assert/strict';
import test from 'node:test';
import { roundCents, subtotalCents } from '../src/pricing.js';

test('rounds cents to the nearest unit with halves rounding up', () => {
  assert.equal(roundCents(124, 10), 120);
  assert.equal(roundCents(125, 10), 130);
  assert.equal(roundCents(1_296), 1_296);
  assert.equal(roundCents(0, 5), 0);
});

test('rejects a non-positive rounding unit', () => {
  assert.throws(() => roundCents(100, 0), RangeError);
  assert.throws(() => roundCents(100, 2.5), RangeError);
});

test('sums line items into a subtotal', () => {
  const items = [
    { sku: 'MUG-01', unitPriceCents: 1_250, quantity: 2 },
    { sku: 'BEAN-01', unitPriceCents: 899, quantity: 3 },
  ];
  assert.equal(subtotalCents(items), 5_197);
  assert.equal(subtotalCents([]), 0);
});
