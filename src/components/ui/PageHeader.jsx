import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { Skeleton, Trend } from './Misc';

/**
 * Page title row: <PageHeader title subtitle backTo="/x" actions={<Button/>} />
 */
export function PageHeader({ title, subtitle, actions, backTo, className, badge }) {
  const { t } = useTranslation();
  return (
    <div className={cn('mb-6 flex flex-wrap items-end justify-between gap-4', className)}>
      <div className="flex min-w-0 items-start gap-3">
        {backTo && (
          <Link
            to={backTo}
            className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-muted hover:text-fg"
            aria-label={t('actions.back')}
          >
            <ArrowRight size={18} className="ltr:rotate-180" />
          </Link>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-2xl font-bold tracking-tight text-fg">{title}</h1>
            {badge}
          </div>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const TONES = {
  brand: 'bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300',
  success: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300',
  warning: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300',
  danger: 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300',
  purple: 'bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300',
  info: 'bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300',
  teal: 'bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-300',
};

/**
 * KPI card: <StatCard label="Revenue" value={<Money value={x} />} icon={Wallet} tone="success" trend={12.5} hint="vs last month" />
 */
export function StatCard({ label, value, icon: Icon, tone = 'brand', trend, trendInvert, hint, loading, className, onClick }) {
  return (
    <div
      onClick={onClick}
      className={cn('card flex flex-col gap-3 p-5', onClick && 'cursor-pointer transition-shadow hover:shadow-pop', className)}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted">{label}</p>
        {Icon && (
          <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', TONES[tone])}>
            <Icon size={20} />
          </span>
        )}
      </div>
      {loading ? (
        <Skeleton className="h-8 w-32" />
      ) : (
        <div className="text-2xl font-bold tracking-tight text-fg">{value}</div>
      )}
      {(trend !== undefined || hint) && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          {!loading && <Trend value={trend} invert={trendInvert} />}
          {hint && <span>{hint}</span>}
        </div>
      )}
    </div>
  );
}
