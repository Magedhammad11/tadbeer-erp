import { usePreferences } from '@/contexts/PreferencesContext';
import { formatMoney } from '@/lib/format';

/**
 * Themed tooltip body for Recharts. Pass it as an element so Recharts injects
 * active / payload / label:
 *
 * <Tooltip content={<ChartTooltip labelFormatter={periodLabel} valueFormatter={(v, item) => …} />} />
 *
 * - valueFormatter(value, item): defaults to full money.
 * - labelFormatter(label, payload): heading text (hidden with hideLabel).
 * - footer(payload): extra rows (e.g. "Orders: 12") rendered under the series.
 */
export function ChartTooltip({ active, payload, label, labelFormatter, valueFormatter = formatMoney, hideLabel = false, footer }) {
  const { isRtl } = usePreferences();
  if (!active || !payload?.length) return null;
  const heading = hideLabel ? null : labelFormatter ? labelFormatter(label, payload) : label;

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="min-w-44 max-w-72 rounded-xl border border-line bg-surface px-3 py-2.5 text-xs shadow-pop">
      {heading ? <div className="mb-2 font-semibold text-fg">{heading}</div> : null}
      <div className="space-y-1.5">
        {payload.map((item, i) => {
          const color = item.payload?.fill ?? item.color ?? item.stroke;
          return (
            <div key={`${item.dataKey ?? item.name}-${i}`} className="flex items-center justify-between gap-4">
              <span className="flex min-w-0 items-center gap-2 text-muted">
                <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: color }} />
                <span className="truncate">{item.name}</span>
              </span>
              <span className="num whitespace-nowrap font-semibold text-fg">{valueFormatter(item.value, item)}</span>
            </div>
          );
        })}
      </div>
      {footer ? <div className="mt-2 border-t border-line pt-2">{footer(payload)}</div> : null}
    </div>
  );
}

/** A label/value row for the tooltip footer. */
export function TooltipRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-4 text-muted">
      <span>{label}</span>
      <span className="num font-semibold text-fg">{value}</span>
    </div>
  );
}

/** Default props for every <Tooltip>: no focus outline, above the chart, no lag. */
export const TOOLTIP_PROPS = {
  wrapperStyle: { outline: 'none', zIndex: 20 },
  isAnimationActive: false,
};
