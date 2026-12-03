import { toDateInput } from '@/lib/format';
import { round2 } from '@/lib/invoice-math';

/** Payment methods accepted by the API (same order as the finance module). */
export const PAYMENT_METHODS = ['cash', 'bank_transfer', 'card', 'wallet', 'cheque'];

const parts = (dateStr) => String(dateStr).split('-').map(Number);

/** "2026-11-19" + n days -> "2026-12-19" (local calendar, no timezone drift). */
export function addDays(dateStr, days) {
  const [y, m, d] = dateStr ? parts(dateStr) : parts(toDateInput());
  return toDateInput(new Date(y, m - 1, d + Number(days || 0)));
}

/** yyyy-mm-dd + the current local time -> ISO. Keeps today's documents ordered by their real time. */
export function withCurrentTime(dateStr) {
  if (!dateStr) return new Date().toISOString();
  const now = new Date();
  const [y, m, d] = parts(dateStr);
  return new Date(y, m - 1, d, now.getHours(), now.getMinutes(), now.getSeconds()).toISOString();
}

/** yyyy-mm-dd -> ISO at the end of that local day (due dates become overdue only after the day ends). */
export function endOfDayIso(dateStr) {
  if (!dateStr) return undefined;
  const [y, m, d] = parts(dateStr);
  return new Date(y, m - 1, d, 23, 59, 59).toISOString();
}

/** yyyy-mm-dd -> ISO at local midday (safe from timezone day shifts). */
export function middayIso(dateStr) {
  if (!dateStr) return undefined;
  const [y, m, d] = parts(dateStr);
  return new Date(y, m - 1, d, 12, 0, 0).toISOString();
}

/** Whole days between a past date and today (0 when not in the past). */
export function daysSince(value) {
  if (!value) return 0;
  const start = new Date(value);
  start.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.max(Math.round((today - start) / 86400000), 0);
}

/** Invoice-level discount entered as an amount or a percentage of the subtotal. */
export function resolveDiscount(type, value, subtotal) {
  const v = Number(value) || 0;
  if (type === 'percent') return round2((Number(subtotal) || 0) * (Math.min(Math.max(v, 0), 100) / 100));
  return round2(Math.max(v, 0));
}

/** Removes UI-only list params (date preset) before calling the API. */
export function toApiParams(params) {
  const { preset: _preset, ...rest } = params;
  return rest;
}

/** Only the filter part of the list params (no paging / sorting). */
export function filterParams(params) {
  const { page: _page, pageSize: _pageSize, sort: _sort, order: _order, ...rest } = toApiParams(params);
  return rest;
}

export const sumBy = (rows, key) => round2(rows.reduce((s, r) => s + (Number(r[key]) || 0), 0));

/** Quantity with decimals only when needed (kg, liter...). */
export const qtyDecimals = (qty) => (Number.isInteger(Number(qty)) ? 0 : 2);
