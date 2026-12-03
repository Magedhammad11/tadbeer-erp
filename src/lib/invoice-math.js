/**
 * Shared invoice calculations - used by the POS, the invoice forms and the mock API
 * so totals are always computed the same way.
 *
 * line net     = qty * price - line discount
 * subtotal     = sum(line net)
 * taxable      = subtotal - invoice discount
 * tax          = taxable * taxRate / 100
 * total        = taxable + tax
 */
export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export function lineNet(item) {
  const qty = Number(item.qty) || 0;
  const price = Number(item.price) || 0;
  const discount = Number(item.discount) || 0;
  return round2(Math.max(qty * price - discount, 0));
}

export function computeTotals(items = [], { discount = 0, taxRate = 0 } = {}) {
  const subtotal = round2(items.reduce((sum, item) => sum + lineNet(item), 0));
  const safeDiscount = round2(Math.min(Math.max(Number(discount) || 0, 0), subtotal));
  const taxable = round2(subtotal - safeDiscount);
  const tax = round2((taxable * (Number(taxRate) || 0)) / 100);
  const total = round2(taxable + tax);
  const itemsCount = items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
  return { subtotal, discount: safeDiscount, taxable, tax, total, itemsCount };
}

/** Payment status from total/paid (cancelled is stored explicitly). */
export function paymentStatus(total, paid) {
  if (paid <= 0) return 'unpaid';
  if (paid + 0.009 >= total) return 'paid';
  return 'partial';
}
