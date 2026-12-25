// Feasibility's tentative CAPEX / OPEX for a lead.
//
// These normally live in their own columns, but on leads created before those
// columns existed they sit inside the feasibilityNotes JSON blob alongside the
// vendor type. Reading only the columns makes older leads look like they never
// had an estimate. See resolveVendorType in ./vendorType.js — same blob.

/**
 * Coerce a legacy blob value to a finite number, or null.
 *
 * The blob is free-form JSON from before these had typed columns, so the
 * figure can arrive as a number, as "90000", as "90,000", or as something that
 * isn't a figure at all. Two reasons this matters:
 *
 *   1. A numeric string lands in the sheet as a TEXT cell, so Excel will not
 *      sum or average the column and the mistake is invisible on screen.
 *   2. A non-primitive (an object or array, from a malformed blob) is written
 *      into the cell slot untyped; xlsx 0.18.5 does not throw, it silently
 *      drops the cell, which then reads as "no estimate".
 */
function toAmount(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v !== 'string') return null;
  // Indian money strings: strip the rupee sign, thousands commas, whitespace.
  const cleaned = v.replace(/[\u20B9,\s]/g, '');
  if (cleaned === '') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/**
 * Parse the legacy feasibility blob, or null when there isn't one.
 *
 * Gated on the blob carrying a vendorType, mirroring getFeasibility exactly,
 * so the export and the lead's Feasibility tab never disagree about whether a
 * legacy estimate exists.
 */
function legacyFeasibility(lead) {
  if (lead.feasibilityVendorType || !lead.feasibilityNotes) return null;
  try {
    const parsed = typeof lead.feasibilityNotes === 'string'
      ? JSON.parse(lead.feasibilityNotes)
      : lead.feasibilityNotes;
    if (!parsed?.vendorType) return null;
    return {
      capex: toAmount(parsed.vendorDetails?.capex),
      opex: toAmount(parsed.vendorDetails?.opex),
    };
  } catch {
    // feasibilityNotes is free text on most leads — not JSON, not an error.
    return null;
  }
}

// `!= null` rather than a truthiness check: a genuine estimate of 0 — own
// network, nothing to spend — is a real answer and must not read as missing.
export function resolveTentativeCapex(lead) {
  if (!lead) return '';
  const column = toAmount(lead.tentativeCapex);
  if (column != null) return column;
  return legacyFeasibility(lead)?.capex ?? '';
}

export function resolveTentativeOpex(lead) {
  if (!lead) return '';
  const column = toAmount(lead.tentativeOpex);
  if (column != null) return column;
  return legacyFeasibility(lead)?.opex ?? '';
}
