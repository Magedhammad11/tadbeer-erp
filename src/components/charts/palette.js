import { useMemo, useSyncExternalStore } from 'react';

/**
 * Categorical chart palette (8 slots, light + dark steps of the same hues).
 * Validated as a set: every adjacent pair clears the colour-blind separation and
 * normal-vision floors on both surfaces (--surface #ffffff / #111829), so the ORDER matters.
 * Three light steps (aqua, yellow, magenta) are below 3:1 on white: always pair a chart
 * with a legend that shows values, or a table.
 *
 * Rules: assign slots in order and keyed by the entity (never by rank), never cycle past 8
 * (fold the rest into "Other"), and keep text in text colours, not series colours.
 */
export const CHART_PALETTE = {
  light: ['#3b68f6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'],
  dark: ['#608dfa', '#d95926', '#199e70', '#c98500', '#d55181', '#0ca30c', '#9085e9', '#e66767'],
};

/** Grey used for the folded "Other" slice and empty tracks. */
export const CHART_NEUTRAL = { light: '#94a3b8', dark: '#64708a' };

/**
 * Fixed metric -> slot mapping so a measure keeps its colour on every screen.
 * revenue / gross profit / net profit were validated together (all pairs, both modes).
 */
export const METRIC_SLOTS = {
  revenue: 0,
  profit: 2,
  netProfit: 1,
  cost: 1,
  count: 0,
};

/** Payment methods in a fixed order -> slot. */
export const PAYMENT_METHOD_ORDER = ['cash', 'card', 'bank_transfer', 'wallet', 'cheque'];

function subscribe(callback) {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
}
const getSnapshot = () => document.documentElement.classList.contains('dark');
const getServerSnapshot = () => false;

/** true while the "dark" class is on <html> (follows the theme toggle and the OS setting). */
export function useIsDark() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

const NARROW_QUERY = '(max-width: 639px)';
function subscribeNarrow(callback) {
  const mq = window.matchMedia(NARROW_QUERY);
  mq.addEventListener('change', callback);
  return () => mq.removeEventListener('change', callback);
}
const getNarrow = () => window.matchMedia(NARROW_QUERY).matches;

/** true on phone-sized screens (below the sm breakpoint): charts shorten labels. */
export function useIsNarrow() {
  return useSyncExternalStore(subscribeNarrow, getNarrow, getServerSnapshot);
}

/**
 * Colours for the current theme.
 * const c = useChartColors(); c.series[0]; c.metric('revenue'); c.category(id); c.method('cash')
 */
export function useChartColors() {
  const dark = useIsDark();
  return useMemo(() => {
    const series = dark ? CHART_PALETTE.dark : CHART_PALETTE.light;
    const slot = (i) => series[Math.max(0, i) % series.length];
    return {
      dark,
      series,
      neutral: dark ? CHART_NEUTRAL.dark : CHART_NEUTRAL.light,
      slot,
      metric: (name) => slot(METRIC_SLOTS[name] ?? 0),
      /** Stable colour per category id (ids are 1-based). */
      category: (id) => slot((Number(id) || 1) - 1),
      method: (method) => {
        const i = PAYMENT_METHOD_ORDER.indexOf(method);
        return i === -1 ? (dark ? CHART_NEUTRAL.dark : CHART_NEUTRAL.light) : slot(i);
      },
    };
  }, [dark]);
}

/**
 * Keeps the `max` largest items and folds the rest into one "Other" item.
 * items: [{ key, label, value, color }]
 */
export function foldOther(items, { max = 8, label = 'Other', color = CHART_NEUTRAL.light } = {}) {
  if (items.length <= max) return items;
  const sorted = [...items].sort((a, b) => b.value - a.value);
  const kept = sorted.slice(0, max - 1);
  const rest = sorted.slice(max - 1);
  return [...kept, { key: '__other', label, color, value: rest.reduce((s, i) => s + (Number(i.value) || 0), 0) }];
}

/** Hex colour + alpha (0-1) -> #rrggbbaa, for tinted icon tiles and tracks. */
export function withAlpha(hex, alpha) {
  if (!hex || hex[0] !== '#' || hex.length !== 7) return hex;
  const a = Math.round(Math.min(Math.max(alpha, 0), 1) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${hex}${a}`;
}
