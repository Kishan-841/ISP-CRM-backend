import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveVendorType } from './vendorType.js';

test('delivery actual wins over the feasibility estimate', () => {
  assert.equal(resolveVendorType({
    deliveryProducts: { vendorType: 'thirdParty' },
    feasibilityVendorType: 'ownNetwork',
  }), 'Third Party');
});

test('falls back to the feasibility estimate', () => {
  assert.equal(resolveVendorType({ feasibilityVendorType: 'fiberVendor' }), 'Fiber Vendor');
});

test('deliveryProducts without a vendorType does not block the fallback', () => {
  assert.equal(resolveVendorType({
    deliveryProducts: { products: [] },
    feasibilityVendorType: 'telco',
  }), 'Telco');
});

test('deliveryProducts stored as an array is ignored, not crashed on', () => {
  assert.equal(resolveVendorType({
    deliveryProducts: [{ name: 'ONT' }],
    feasibilityVendorType: 'ownNetwork',
  }), 'Own Network');
});

test('reads the legacy feasibilityNotes JSON when no column is set', () => {
  assert.equal(resolveVendorType({
    feasibilityNotes: JSON.stringify({ vendorType: 'commissionVendor', capex: 1000 }),
  }), 'Commission Vendor');
});

test('accepts feasibilityNotes already parsed into an object', () => {
  assert.equal(resolveVendorType({
    feasibilityNotes: { vendorType: 'fiberVendor' },
  }), 'Fiber Vendor');
});

test('free-text feasibilityNotes is not an error', () => {
  assert.equal(resolveVendorType({
    feasibilityNotes: 'Site survey done, pole to be shared with BSNL',
  }), '');
});

test('falls back to the linked vendor category', () => {
  assert.equal(resolveVendorType({ vendor: { category: 'FIBER' } }), 'Fiber Vendor');
  assert.equal(resolveVendorType({ vendor: { category: 'THIRD_PARTY' } }), 'Third Party');
  assert.equal(resolveVendorType({ vendor: { category: 'COMMISSION' } }), 'Commission Vendor');
});

test('CHANNEL_PARTNER keeps its own label', () => {
  assert.equal(resolveVendorType({ vendor: { category: 'CHANNEL_PARTNER' } }), 'Channel Partner');
});

test('an explicit choice beats the linked vendor category', () => {
  assert.equal(resolveVendorType({
    feasibilityVendorType: 'ownNetwork',
    vendor: { category: 'FIBER' },
  }), 'Own Network');
});

test('a linked vendor with no category does not produce a label', () => {
  assert.equal(resolveVendorType({ vendor: { companyName: 'Acme Fiber', category: null } }), '');
});

test('an unknown key passes through rather than vanishing', () => {
  assert.equal(resolveVendorType({ feasibilityVendorType: 'satellite' }), 'satellite');
});

test('nothing set exports an empty cell', () => {
  assert.equal(resolveVendorType({}), '');
  assert.equal(resolveVendorType(null), '');
  assert.equal(resolveVendorType(undefined), '');
});

test('a non-string vendorType never reaches the sheet', () => {
  // Both sources are free-form JSON. xlsx 0.18.5 drops an untyped object cell
  // silently, so the label must be a string or nothing.
  assert.equal(resolveVendorType({ deliveryProducts: { vendorType: { key: 'fiberVendor' } } }), '');
  assert.equal(resolveVendorType({ feasibilityNotes: { vendorType: ['fiberVendor'] } }), '');
  assert.equal(resolveVendorType({ vendor: { category: { name: 'FIBER' } } }), '');
});

test('every return value is a string', () => {
  const cases = [
    {}, null, { feasibilityVendorType: 'ownNetwork' }, { vendor: { category: 'FIBER' } },
    { deliveryProducts: { vendorType: 42 } }, { feasibilityVendorType: '' },
  ];
  for (const c of cases) assert.equal(typeof resolveVendorType(c), 'string');
});
