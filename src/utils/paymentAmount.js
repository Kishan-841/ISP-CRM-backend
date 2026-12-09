/**
 * What makes an invoice payment valid.
 *
 * A payment is `amount + tdsAmount`, not `amount` alone. Tax deducted at
 * source is money the customer has parted with — it reaches the tax authority
 * instead of us — so a TDS-only receipt (amount 0, TDS 35,131) settles an
 * invoice exactly as a bank transfer does. Everything downstream already
 * agrees: the settlement total, the invoice status and the ledger credit are
 * all computed from the sum.
 *
 * Pure on purpose, and separate from the controller, because the rule is
 * easier to get wrong than it looks: `amount > 0` passes every ordinary
 * payment, so a guard written that way looks correct for years and only ever
 * blocks the one case nobody tested.
 *
 * @param {*} amount    raw `amount` from the request body
 * @param {*} tdsAmount raw `tdsAmount` from the request body
 */
export const MAX_PAYMENT = 10000000;

export function checkPaymentAmounts(amount, tdsAmount) {
  const parsedAmount = parseFloat(amount) || 0;
  const parsedTds = parseFloat(tdsAmount) || 0;
  const totalCredit = parsedAmount + parsedTds;
  const parsed = { parsedAmount, parsedTds, totalCredit };

  // Guarded separately: the sum test alone would admit 100 / -50.
  if (parsedAmount < 0 || parsedTds < 0) {
    return { ok: false, message: 'Amounts cannot be negative.', ...parsed };
  }

  // Zero is allowed in either field — just not in both.
  if (totalCredit <= 0) {
    return {
      ok: false,
      message: 'Enter an amount received, a TDS amount, or both.',
      ...parsed,
    };
  }

  // The ceiling applies to what the invoice is credited, not to one half of it.
  if (totalCredit > MAX_PAYMENT) {
    return { ok: false, message: 'Amount exceeds maximum allowed value.', ...parsed };
  }

  return { ok: true, ...parsed };
}
