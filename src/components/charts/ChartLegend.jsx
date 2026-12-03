import { cn } from '@/lib/utils';
import { formatPercent } from '@/lib/format';

/**
 * Inline legend: <ChartLegend items={[{ key, label, color, value? }]} />
 * Text stays in text colours; the swatch carries the identity.
 */
export function ChartLegend({ items, className }) {
  return (
    <ul className={cn('flex flex-wrap items-center gap-x-4 gap-y-1.5', className)}>
      {items.map((item) => (
        <li key={item.key} className="flex items-center gap-2 text-xs text-muted">
          {item.color ? <span className={cn('shrink-0', item.line ? 'h-0.5 w-3.5 rounded-full' : 'h-2.5 w-2.5 rounded-sm')} style={{ backgroundColor: item.color }} /> : null}
          <span>{item.label}</span>
          {item.value !== undefined && <span className="num font-semibold text-fg">{item.value}</span>}
        </li>
      ))}
    </ul>
  );
}

/**
 * Legend list for part-of-whole charts (donut): swatch, label, value and share.
 * items: [{ key, label, value, color }]
 */
export function LegendList({ items, total, valueFormatter, columns = 1, className }) {
  const sum = total ?? items.reduce((s, i) => s + (Number(i.value) || 0), 0);
  return (
    <ul className={cn('grid gap-x-6 gap-y-2', columns === 2 && 'sm:grid-cols-2', className)}>
      {items.map((item) => {
        const share = sum ? (item.value / sum) * 100 : 0;
        return (
          <li key={item.key} className="flex min-w-0 items-center gap-2.5 text-sm">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: item.color }} />
            <span className="min-w-0 flex-1 truncate text-muted" title={item.label}>
              {item.label}
            </span>
            <span className="num shrink-0 font-semibold text-fg">{valueFormatter ? valueFormatter(item.value) : item.value}</span>
            <span className="w-12 shrink-0 text-end text-xs text-subtle"><span className="num">{formatPercent(share, { decimals: share < 10 ? 1 : 0 })}</span></span>
          </li>
        );
      })}
    </ul>
  );
}
