import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveTentativeCapex, resolveTentativeOpex } from './feasibilityEstimate.js';

test('reads the tentative columns when set', () => {
  assert.equal(resolveTentativeCapex({ tentativeCapex: 125000 }), 125000);
  assert.equal(resolveTentativeOpex({ tentativeOpex: 4500 }), 4500);
});

test('a tentative estimate of 0 is a real answer, not a missing one', () => {
  assert.equal(resolveTentativeCapex({ tentativeCapex: 0 }), 0);
  assert.equal(resolveTentativeOpex({ tentativeOpex: 0 }), 0);
});

test('falls back to the legacy feasibilityNotes blob', () => {
  const lead = {
    feasibilityNotes: JSON.stringify({
      vendorType: 'fiberVendor',
      vendorDetails: { capex: 90000, opex: 3000 },
    }),
  };
  assert.equal(resolveTentativeCapex(lead), 90000);
  assert.equal(resolveTentativeOpex(lead), 3000);
});

test('accepts a legacy blob already parsed into an object', () => {
  const lead = { feasibilityNotes: { vendorType: 'telco', vendorDetails: { capex: 10 } } };
  assert.equal(resolveTentativeCapex(lead), 10);
});

test('the column wins over the legacy blob', () => {
  const lead = {
    tentativeCapex: 50000,
    feasibilityNotes: JSON.stringify({ vendorType: 'fiberVendor', vendorDetails: { capex: 90000 } }),
  };
  assert.equal(resolveTentativeCapex(lead), 50000);
});

test('the legacy blob is ignored once feasibilityVendorType is set', () => {
  // Mirrors getFeasibility: a lead on the new column does not read the old blob,
  // so the export and the Feasibility tab agree.
  const lead = {
    feasibilityVendorType: 'fiberVendor',
    feasibilityNotes: JSON.stringify({ vendorType: 'fiberVendor', vendorDetails: { capex: 90000 } }),
  };
  assert.equal(resolveTentativeCapex(lead), '');
});

test('a legacy blob with no vendorType is not treated as an estimate', () => {
  const lead = { feasibilityNotes: JSON.stringify({ vendorDetails: { capex: 90000 } }) };
  assert.equal(resolveTentativeCapex(lead), '');
});

test('a legacy blob with no vendorDetails exports an empty cell', () => {
  const lead = { feasibilityNotes: JSON.stringify({ vendorType: 'ownNetwork' }) };
  assert.equal(resolveTentativeCapex(lead), '');
  assert.equal(resolveTentativeOpex(lead), '');
});

test('free-text feasibilityNotes is not an error', () => {
  const lead = { feasibilityNotes: 'Survey done, OFC pull approx 400m from nearest POP' };
  assert.equal(resolveTentativeCapex(lead), '');
  assert.equal(resolveTentativeOpex(lead), '');
});

test('capex and opex resolve independently', () => {
  const lead = {
    tentativeCapex: 75000,
    feasibilityNotes: JSON.stringify({ vendorType: 'fiberVendor', vendorDetails: { opex: 2500 } }),
  };
  assert.equal(resolveTentativeCapex(lead), 75000);
  assert.equal(resolveTentativeOpex(lead), 2500);
});

test('nothing set exports an empty cell', () => {
  assert.equal(resolveTentativeCapex({}), '');
  assert.equal(resolveTentativeOpex({}), '');
  assert.equal(resolveTentativeCapex(null), '');
  assert.equal(resolveTentativeOpex(undefined), '');
});

// ── Legacy blobs are free-form JSON: the figure may not be a figure ──────────

test('a numeric string becomes a number, so Excel can sum the column', () => {
  const lead = { feasibilityNotes: { vendorType: 'fiberVendor', vendorDetails: { capex: '90000' } } };
  const got = resolveTentativeCapex(lead);
  assert.equal(got, 90000);
  assert.equal(typeof got, 'number');
});

test('an Indian-format money string is parsed, not dropped', () => {
  const lead = { feasibilityNotes: { vendorType: 'fiberVendor', vendorDetails: { capex: '\u20B9 2,85,000' } } };
  assert.equal(resolveTentativeCapex(lead), 285000);
});

test('a non-numeric string is not exported as text', () => {
  const lead = { feasibilityNotes: { vendorType: 'fiberVendor', vendorDetails: { capex: 'TBD' } } };
  assert.equal(resolveTentativeCapex(lead), '');
});

test('a non-primitive never reaches the sheet', () => {
  // xlsx 0.18.5 writes an object into the cell slot untyped and then silently
  // drops the cell, so a blank would read as "no estimate" rather than bad data.
  const obj = { feasibilityNotes: { vendorType: 'telco', vendorDetails: { capex: { amount: 5 } } } };
  assert.equal(resolveTentativeCapex(obj), '');
  const arr = { feasibilityNotes: { vendorType: 'telco', vendorDetails: { opex: [1, 2] } } };
  assert.equal(resolveTentativeOpex(arr), '');
});

test('every return value is a number or an empty string', () => {
  const cases = [
    {}, null, { tentativeCapex: 0 }, { tentativeCapex: 1200.5 },
    { tentativeCapex: NaN }, { tentativeCapex: Infinity },
    { feasibilityNotes: { vendorType: 'telco', vendorDetails: { capex: true } } },
    { feasibilityNotes: { vendorType: 'telco', vendorDetails: { capex: '  ' } } },
  ];
  for (const c of cases) {
    const got = resolveTentativeCapex(c);
    assert.ok(typeof got === 'number' || got === '', `got ${typeof got}: ${JSON.stringify(got)}`);
  }
});
