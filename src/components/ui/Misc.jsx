import { LoaderCircle, Inbox, TrendingUp, TrendingDown } from 'lucide-react';
import { cn, initials } from '@/lib/utils';
import { formatMoney, formatPercent } from '@/lib/format';

export function Spinner({ size = 20, className }) {
  return <LoaderCircle size={size} className={cn('animate-spin text-brand-600', className)} />;
}

export function Skeleton({ className, style }) {
  return <div className={cn('animate-pulse rounded-md bg-surface-3', className)} style={style} />;
}

export function FullPageLoader({ label }) {
  return (
    <div className="flex h-full min-h-[50vh] w-full flex-col items-center justify-center gap-3 text-muted">
      <Spinner size={28} />
      {label && <span className="text-sm">{label}</span>}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, description, action, className }) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-2 px-6 py-12 text-center', className)}>
      <span className="mb-1 flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-3 text-subtle">
        <Icon size={26} />
      </span>
      {title && <p className="text-sm font-semibold text-fg">{title}</p>}
      {description && <p className="max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

const AVATAR_COLORS = [
  'bg-brand-100 text-brand-700',
  'bg-emerald-100 text-emerald-700',
  'bg-amber-100 text-amber-700',
  'bg-rose-100 text-rose-700',
  'bg-violet-100 text-violet-700',
  'bg-sky-100 text-sky-700',
  'bg-teal-100 text-teal-700',
];

export function Avatar({ name = '', size = 'md', className }) {
  const hash = [...name].reduce((h, c) => h + c.charCodeAt(0), 0);
  const sizes = { xs: 'h-6 w-6 text-[10px]', sm: 'h-8 w-8 text-xs', md: 'h-10 w-10 text-sm', lg: 'h-14 w-14 text-lg' };
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold uppercase',
        AVATAR_COLORS[hash % AVATAR_COLORS.length],
        sizes[size],
        className,
      )}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

/** Formatted money with tabular digits. */
export function Money({ value, className, decimals = 2, tone }) {
  const toneCls = tone === 'auto' ? (value < 0 ? 'text-red-600' : value > 0 ? 'text-emerald-600' : '') : '';
  return <span className={cn('num whitespace-nowrap', toneCls, className)}>{formatMoney(value, { decimals })}</span>;
}

/** +12.5% / -3.1% pill used in KPI cards. */
export function Trend({ value, className, invert = false }) {
  if (value === null || value === undefined) return null;
  const positive = invert ? value < 0 : value >= 0;
  const Icon = value >= 0 ? TrendingUp : TrendingDown;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold num',
        positive ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' : 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300',
        className,
      )}
    >
      <Icon size={13} />
      {formatPercent(value, { signed: true })}
    </span>
  );
}

/**
 * Segmented control: <Segmented value={v} onChange={setV} options={[{ value, label, icon }]} />
 */
export function Segmented({ value, onChange, options, size = 'md', className }) {
  return (
    <div className={cn('inline-flex rounded-lg border border-line bg-surface-2 p-0.5', className)} role="tablist">
      {options.map((o) => {
        const Icon = o.icon;
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md font-medium transition-colors',
              size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm',
              active ? 'bg-surface text-fg shadow-sm' : 'text-muted hover:text-fg',
            )}
          >
            {Icon && <Icon size={15} />}
            {o.label}
            {o.count !== undefined && (
              <span className={cn('rounded-full px-1.5 text-[11px]', active ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300' : 'bg-surface-3')}>
                {o.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Underline tabs: <Tabs value={tab} onChange={setTab} tabs={[{ value, label, icon }]} />
 */
export function Tabs({ value, onChange, tabs, className }) {
  return (
    <div className={cn('flex gap-1 overflow-x-auto border-b border-line scrollbar-thin', className)} role="tablist">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            className={cn(
              '-mb-px inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors',
              active ? 'border-brand-600 text-brand-700 dark:text-brand-300' : 'border-transparent text-muted hover:text-fg',
            )}
          >
            {Icon && <Icon size={16} />}
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
