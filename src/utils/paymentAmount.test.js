import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkPaymentAmounts, MAX_PAYMENT } from './paymentAmount.js';

// The case that was broken in production: Payment Mode = TDS disables Amount
// Received, so the client posts amount 0 with the real figure in tdsAmount.
test('a TDS-only payment is valid with amount 0', () => {
  const result = checkPaymentAmounts(0, 35131);
  assert.equal(result.ok, true);
  assert.equal(result.parsedAmount, 0);
  assert.equal(result.parsedTds, 35131);
  assert.equal(result.totalCredit, 35131);
});

test('an empty Amount Received field is valid alongside TDS', () => {
  // The disabled input submits '', which parseFloat turns into NaN.
  const result = checkPaymentAmounts('', '35131');
  assert.equal(result.ok, true);
  assert.equal(result.parsedAmount, 0);
  assert.equal(result.totalCredit, 35131);
});

test('a missing amount key is valid alongside TDS', () => {
  const result = checkPaymentAmounts(undefined, 5000);
  assert.equal(result.ok, true);
  assert.equal(result.totalCredit, 5000);
});

test('an ordinary payment with no TDS is still valid', () => {
  const result = checkPaymentAmounts(35131, 0);
  assert.equal(result.ok, true);
  assert.equal(result.totalCredit, 35131);
});

test('amount and TDS together credit the sum', () => {
  const result = checkPaymentAmounts(30000, 5131);
  assert.equal(result.ok, true);
  assert.equal(result.totalCredit, 35131);
});

test('both fields zero is rejected', () => {
  const result = checkPaymentAmounts(0, 0);
  assert.equal(result.ok, false);
  assert.match(result.message, /amount received, a TDS amount, or both/);
});

test('an empty form is rejected', () => {
  assert.equal(checkPaymentAmounts('', '').ok, false);
  assert.equal(checkPaymentAmounts(undefined, undefined).ok, false);
  assert.equal(checkPaymentAmounts(null, null).ok, false);
});

// A positive sum must not launder a negative component: 100 / -50 sums to 50.
test('a negative TDS is rejected even when the sum is positive', () => {
  const result = checkPaymentAmounts(100, -50);
  assert.equal(result.ok, false);
  assert.match(result.message, /negative/);
});

test('a negative amount is rejected even when the sum is positive', () => {
  const result = checkPaymentAmounts(-50, 100);
  assert.equal(result.ok, false);
  assert.match(result.message, /negative/);
});

// The ceiling guards what the invoice gets credited, not one half of it.
test('the maximum applies to the combined credit', () => {
  const justOver = checkPaymentAmounts(MAX_PAYMENT, 1);
  assert.equal(justOver.ok, false);
  assert.match(justOver.message, /maximum/);

  const exactly = checkPaymentAmounts(MAX_PAYMENT, 0);
  assert.equal(exactly.ok, true);
});

test('numeric strings from the request body are parsed', () => {
  const result = checkPaymentAmounts('30000.50', '5131.25');
  assert.equal(result.ok, true);
  assert.equal(result.totalCredit, 35131.75);
});

test('non-numeric junk is treated as zero, not NaN', () => {
  const result = checkPaymentAmounts('abc', 5000);
  assert.equal(result.ok, true);
  assert.equal(result.parsedAmount, 0);
  assert.equal(Number.isNaN(result.totalCredit), false);
});
