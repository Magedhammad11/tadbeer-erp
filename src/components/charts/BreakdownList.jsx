import { cn } from '@/lib/utils';
import { formatMoney, formatPercent } from '@/lib/format';
import { withAlpha } from './palette';

/**
 * Part-of-whole as labelled meters (HTML, so it is RTL-native and never overflows).
 * items: [{ key, label, value, color, icon?, hint? }]
 */
export function BreakdownList({ items, valueFormatter = formatMoney, total, className }) {
  const sum = total ?? items.reduce((s, i) => s + (Number(i.value) || 0), 0);
  return (
    <ul className={cn('space-y-4', className)}>
      {items.map((item) => {
        const Icon = item.icon;
        const share = sum ? (Number(item.value) / sum) * 100 : 0;
        return (
          <li key={item.key} className="min-w-0">
            <div className="flex items-center gap-3">
              {Icon ? (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: withAlpha(item.color, 0.14), color: item.color }}>
                  <Icon size={17} />
                </span>
              ) : (
                <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: item.color }} />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-sm font-medium text-fg">{item.label}</span>
                  <span className="num shrink-0 text-sm font-semibold text-fg">{valueFormatter(item.value)}</span>
                </div>
                <div className="mt-1.5 flex items-center gap-3">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3">
                    <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.min(share, 100)}%`, backgroundColor: item.color }} />
                  </div>
                  <span className="w-11 shrink-0 text-end text-xs text-muted"><span className="num">{formatPercent(share)}</span></span>
                </div>
                {item.hint ? <div className="mt-1 text-xs text-muted">{item.hint}</div> : null}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
