// Vendor type for a lead, resolved from the several places it can live.
//
// Extracted from customer360.controller.js so the resolution order is testable
// and reusable — getFeasibility and the delivery screens answer the same
// question from the same fields.

// Stored as a camelCase key. Humans read the export, so render the same labels
// the delivery screens show rather than the raw key.
export const VENDOR_TYPE_LABELS = {
  ownNetwork: 'Own Network',
  fiberVendor: 'Fiber Vendor',
  commissionVendor: 'Commission Vendor',
  thirdParty: 'Third Party',
  telco: 'Telco',
};

// A linked Vendor records its own category on a different vocabulary. Three of
// the four line up with the connectivity labels above; CHANNEL_PARTNER has no
// equivalent, so it keeps its own name rather than being forced into one.
export const VENDOR_CATEGORY_LABELS = {
  FIBER: 'Fiber Vendor',
  COMMISSION: 'Commission Vendor',
  THIRD_PARTY: 'Third Party',
  CHANNEL_PARTNER: 'Channel Partner',
};

/**
 * Resolve a lead's vendor type to a display label, or '' when nothing is set.
 *
 * Order matters:
 *   1. deliveryProducts.vendorType — the delivery actual. Wins, because
 *      delivery can set up a different vendor type than feasibility planned.
 *   2. feasibilityVendorType       — the feasibility estimate.
 *   3. feasibilityNotes JSON       — where this lived before the column
 *      existed. Without it, older leads export blank despite holding the data.
 *   4. the linked Vendor's category — inferred from the vendor company itself,
 *      so it goes last: it says who the vendor is, not what was chosen.
 */
export function resolveVendorType(lead) {
  if (!lead) return '';

  const dp = lead.deliveryProducts && typeof lead.deliveryProducts === 'object'
    ? lead.deliveryProducts
    : {};

  let raw = dp.vendorType || lead.feasibilityVendorType || null;

  if (!raw && lead.feasibilityNotes) {
    try {
      const parsed = typeof lead.feasibilityNotes === 'string'
        ? JSON.parse(lead.feasibilityNotes)
        : lead.feasibilityNotes;
      raw = parsed?.vendorType || null;
    } catch {
      // feasibilityNotes is free text on most leads — not JSON, not an error.
    }
  }

  // Both sources are free-form JSON, so insist on a string before it reaches
  // the sheet. A non-primitive is written into the cell slot untyped and
  // xlsx 0.18.5 drops it silently rather than throwing.
  if (typeof raw === 'string' && raw) return VENDOR_TYPE_LABELS[raw] || raw;

  const category = lead.vendor?.category;
  if (typeof category === 'string' && category) {
    return VENDOR_CATEGORY_LABELS[category] || category;
  }

  return '';
}
