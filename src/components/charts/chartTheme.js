import { usePreferences } from '@/contexts/PreferencesContext';
import { formatCompact, formatDate, formatPeriod } from '@/lib/format';

/** Axis tick text: muted ink, small size (CSS variables follow light/dark automatically). */
export const AXIS_TICK = { fill: 'var(--fg-muted)', fontSize: 11 };

/** Recessive horizontal hairlines only. */
export const GRID_PROPS = { stroke: 'var(--line)', strokeDasharray: '3 3', vertical: false };

/** Shared axis chrome: no tick marks, no axis line. */
export const AXIS_BASE = { tickLine: false, axisLine: false, tick: AXIS_TICK, tickMargin: 8 };

/** Hover cursors. */
export const LINE_CURSOR = { stroke: 'var(--line-strong)', strokeWidth: 1, strokeDasharray: '4 4' };
export const BAR_CURSOR = { fill: 'var(--surface-3)', fillOpacity: 0.7 };

/** Compact tick for money / numbers on axes: 12K, 1.2M (no currency to keep the axis narrow). */
export const compactTick = (value) => formatCompact(value);

/** Truncates long category labels (product names...) for axis ticks. */
export const truncateLabel =
  (max = 18) =>
  (value) => {
    const s = String(value ?? '');
    return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
  };

/** "2026-03-14" -> local Date (avoids the UTC shift of new Date("yyyy-mm-dd")). */
export function periodToDate(period) {
  const [y, m = 1, d = 1] = String(period).split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Short axis label for a "yyyy-mm" or "yyyy-mm-dd" period. */
export const periodTick = (period) => formatPeriod(period);

/** Long tooltip label: "March 2026" or "14 Mar 2026". */
export function periodLabel(period) {
  if (!period) return '';
  return String(period).split('-').length === 2 ? formatPeriod(period, { short: false }) : formatDate(periodToDate(period));
}

/**
 * RTL-aware axis props. Recharts draws in an LTR <svg>, so in Arabic the time axis is reversed
 * (time flows right-to-left) and the value axis moves to the right side.
 *
 * const ax = useChartAxes();
 * <XAxis dataKey="period" {...ax.x} />  <YAxis {...ax.y} />                 // vertical bars / areas
 * <XAxis {...ax.valueX} />              <YAxis dataKey="name" {...ax.categoryY} />  // horizontal bars
 */
export function useChartAxes() {
  const { isRtl } = usePreferences();
  return {
    isRtl,
    dir: isRtl ? 'rtl' : 'ltr',
    x: { ...AXIS_BASE, reversed: isRtl, minTickGap: 12 },
    y: { ...AXIS_BASE, orientation: isRtl ? 'right' : 'left', width: 'auto', tickFormatter: compactTick },
    valueX: { ...AXIS_BASE, type: 'number', reversed: isRtl, tickFormatter: compactTick },
    categoryY: { ...AXIS_BASE, type: 'category', orientation: isRtl ? 'right' : 'left' },
  };
}
