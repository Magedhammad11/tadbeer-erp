/**
 * Locale-aware formatting. Uses Latin digits in Arabic too (more readable in ERP tables).
 * The current language is read from <html lang>, which the PreferencesProvider keeps in sync.
 */
const currentLang = () => (document.documentElement.lang === 'en' ? 'en' : 'ar');
const localeOf = (lang = currentLang()) => (lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB');

let currency = 'EGP';
export function setCurrency(code) {
  if (code) currency = code;
}
export const getCurrency = () => currency;

const cache = new Map();
function nf(key, options) {
  const k = `${key}|${localeOf()}|${currency}`;
  if (!cache.has(k)) cache.set(k, new Intl.NumberFormat(localeOf(), options));
  return cache.get(k);
}

export function formatMoney(value, { decimals = 2, withCurrency = true } = {}) {
  const n = Number(value) || 0;
  if (!withCurrency) return formatNumber(n, { decimals });
  return nf(`money${decimals}`, {
    style: 'currency',
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);
}

/** Compact money for KPI cards / chart axes: 1.2M, 450K */
export function formatCompact(value, { money = false } = {}) {
  const n = Number(value) || 0;
  return nf(`compact${money}`, {
    notation: 'compact',
    maximumFractionDigits: 1,
    ...(money ? { style: 'currency', currency } : {}),
  }).format(n);
}

export function formatNumber(value, { decimals = 0 } = {}) {
  return nf(`num${decimals}`, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(Number(value) || 0);
}

export function formatPercent(value, { decimals = 1, signed = false } = {}) {
  const n = Number(value) || 0;
  const s = nf(`pct${decimals}`, { maximumFractionDigits: decimals }).format(Math.abs(n));
  const sign = signed ? (n > 0 ? '+' : n < 0 ? '-' : '') : n < 0 ? '-' : '';
  return `${sign}${s}%`;
}

export function formatDate(value, { withTime = false, month = 'short' } = {}) {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat(localeOf(), {
    year: 'numeric',
    month,
    day: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(d);
}

export function formatTime(value) {
  if (!value) return '-';
  return new Intl.DateTimeFormat(localeOf(), { hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}

/** "2026-03" -> "Mar 2026" / "مارس 2026"; "2026-03-14" -> "14 Mar" */
export function formatPeriod(period, { short = true } = {}) {
  if (!period) return '';
  const parts = period.split('-').map(Number);
  if (parts.length === 2) {
    return new Intl.DateTimeFormat(localeOf(), { month: short ? 'short' : 'long', ...(short ? {} : { year: 'numeric' }) }).format(
      new Date(parts[0], parts[1] - 1, 1),
    );
  }
  return new Intl.DateTimeFormat(localeOf(), { day: 'numeric', month: 'short' }).format(new Date(parts[0], parts[1] - 1, parts[2]));
}

export function formatRelative(value) {
  if (!value) return '';
  const diff = (new Date(value).getTime() - Date.now()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(currentLang() === 'ar' ? 'ar' : 'en', { numeric: 'auto' });
  const abs = Math.abs(diff);
  if (abs < 60) return rtf.format(Math.round(diff), 'second');
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), 'day');
  return formatDate(value);
}

/** yyyy-mm-dd for <input type="date"> */
export function toDateInput(value = new Date()) {
  const d = new Date(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
