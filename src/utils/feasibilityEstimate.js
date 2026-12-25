// Feasibility's tentative CAPEX / OPEX for a lead.
//
// These normally live in their own columns, but on leads created before those
// columns existed they sit inside the feasibilityNotes JSON blob alongside the
// vendor type. Reading only the columns makes older leads look like they never
// had an estimate. See resolveVendorType in ./vendorType.js — same blob.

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
      capex: parsed.vendorDetails?.capex ?? null,
      opex: parsed.vendorDetails?.opex ?? null,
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
  if (lead.tentativeCapex != null) return lead.tentativeCapex;
  return legacyFeasibility(lead)?.capex ?? '';
}

export function resolveTentativeOpex(lead) {
  if (!lead) return '';
  if (lead.tentativeOpex != null) return lead.tentativeOpex;
  return legacyFeasibility(lead)?.opex ?? '';
}
