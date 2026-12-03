import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Wallet, TrendingUp, ShoppingCart, Receipt, HandCoins, Boxes, PackageX, CalendarCheck, ArrowUpRight } from 'lucide-react';
import { PERMISSIONS as P } from '@/config/permissions';
import { useAuth } from '@/contexts/AuthContext';
import { Skeleton, Trend } from '@/components/ui';
import { Sparkline, useChartColors } from '@/components/charts';
import { cn } from '@/lib/utils';
import { formatMoney, formatNumber, formatPercent } from '@/lib/format';

const TONES = {
  brand: 'bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300',
  success: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300',
  warning: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300',
  danger: 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300',
  purple: 'bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300',
  info: 'bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300',
  teal: 'bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-300',
};

const HINT_TONES = {
  danger: 'font-medium text-red-600 dark:text-red-400',
  warning: 'font-medium text-amber-600 dark:text-amber-400',
  success: 'text-emerald-600 dark:text-emerald-400',
};

/** KPI card: tinted icon tile, big value, trend pill + hint, optional sparkline strip. */
function KpiCard({ label, value, icon: Icon, tone = 'brand', trend, hint, hintTone, spark, sparkColor, sparkLabel, to, loading }) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3 p-5 pb-0">
        <div className="flex min-w-0 items-center gap-3">
          <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', TONES[tone])}>
            <Icon size={21} />
          </span>
          <p className="text-sm font-medium leading-snug text-muted">{label}</p>
        </div>
        {to ? <ArrowUpRight size={16} className="mt-1 shrink-0 text-subtle transition-colors group-hover:text-brand-600 rtl:-scale-x-100" /> : null}
      </div>
      <div className={cn('px-5 pt-3', spark ? 'pb-2' : 'pb-5')}>
        {loading ? (
          <>
            <Skeleton className="h-8 w-36" />
            <Skeleton className="mt-2.5 h-4 w-28" />
          </>
        ) : (
          <>
            <div className="break-words text-2xl font-bold tracking-tight text-fg"><span className="num">{value}</span></div>
            <div className="mt-2 flex min-h-5 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
              {trend !== undefined && trend !== null ? <Trend value={trend} /> : null}
              {hint ? <span className={HINT_TONES[hintTone]}>{hint}</span> : null}
            </div>
          </>
        )}
      </div>
      {spark ? (
        <div className="mt-auto h-12 overflow-hidden rounded-b-card" title={sparkLabel}>
          {loading ? <div className="h-full animate-pulse bg-surface-2" /> : <Sparkline data={spark} color={sparkColor} height={48} />}
        </div>
      ) : null}
    </>
  );

  const cls = 'card flex min-w-0 flex-col';
  return to ? (
    <Link to={to} className={cn(cls, 'group transition-shadow hover:shadow-pop focus-visible:shadow-pop')}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

const money = (v) => formatMoney(v, { decimals: 0 });

export function KpiGrid({ data, loading }) {
  const { t } = useTranslation('dashboard');
  const { can } = useAuth();
  const colors = useChartColors();
  const k = data?.kpis;
  const trend = data?.revenueTrend ?? [];

  const spark = (fn) => trend.map((r) => ({ value: fn(r) }));
  const vs = (change) => (change === null || change === undefined ? t('kpis.noComparison') : t('kpis.vsPrevious'));
  const margin = k?.revenue.value ? (k.grossProfit.value / k.revenue.value) * 100 : null;

  const primary = [
    {
      key: 'revenue',
      label: t('kpis.revenue'),
      icon: Wallet,
      tone: 'brand',
      value: money(k?.revenue.value),
      trend: k?.revenue.change,
      hint: vs(k?.revenue.change),
      spark: spark((r) => r.revenue),
      sparkColor: colors.metric('revenue'),
      to: can(P.REPORTS_VIEW) ? '/reports?tab=sales' : null,
    },
    {
      key: 'grossProfit',
      label: t('kpis.grossProfit'),
      icon: TrendingUp,
      tone: 'success',
      value: money(k?.grossProfit.value),
      trend: k?.grossProfit.change,
      hint: margin === null ? vs(k?.grossProfit.change) : t('kpis.margin', { value: formatPercent(margin) }),
      spark: spark((r) => r.profit),
      sparkColor: colors.metric('profit'),
      to: can(P.REPORTS_VIEW) ? '/reports?tab=profitLoss' : null,
    },
    {
      key: 'orders',
      label: t('kpis.orders'),
      icon: ShoppingCart,
      tone: 'purple',
      value: formatNumber(k?.orders.value),
      trend: k?.orders.change,
      hint: vs(k?.orders.change),
      spark: spark((r) => r.orders),
      sparkColor: colors.metric('revenue'),
      to: can(P.SALES_VIEW) ? '/sales/invoices' : null,
    },
    {
      key: 'avgOrderValue',
      label: t('kpis.avgOrderValue'),
      icon: Receipt,
      tone: 'info',
      value: money(k?.avgOrderValue.value),
      trend: k?.avgOrderValue.change,
      hint: vs(k?.avgOrderValue.change),
      spark: spark((r) => (r.orders ? r.revenue / r.orders : 0)),
      sparkColor: colors.metric('revenue'),
      to: null,
    },
  ];

  const overdue = k?.receivables.overdueCount ?? 0;
  const outOfStock = k?.lowStock.outOfStock ?? 0;
  const secondary = [
    {
      key: 'receivables',
      label: t('kpis.receivables'),
      icon: HandCoins,
      tone: 'warning',
      value: money(k?.receivables.value),
      hint: overdue ? t('kpis.overdue', { count: formatNumber(overdue) }) : t('kpis.noOverdue'),
      hintTone: overdue ? 'danger' : 'success',
      to: can(P.PAYMENTS_VIEW) ? '/finance/invoices' : null,
    },
    {
      key: 'inventoryValue',
      label: t('kpis.inventoryValue'),
      icon: Boxes,
      tone: 'teal',
      value: money(k?.inventoryValue.value),
      hint: t('kpis.productsCount', { count: formatNumber(k?.inventoryValue.productsCount) }),
      to: can(P.REPORTS_VIEW) ? '/reports?tab=inventory' : null,
    },
    {
      key: 'lowStock',
      label: t('kpis.lowStock'),
      icon: PackageX,
      tone: 'danger',
      value: formatNumber(k?.lowStock.value),
      hint: k?.lowStock.value ? t('kpis.outOfStock', { count: formatNumber(outOfStock) }) : t('kpis.allStocked'),
      hintTone: outOfStock ? 'danger' : k?.lowStock.value ? 'warning' : 'success',
      to: can(P.PRODUCTS_VIEW) ? '/inventory/products?status=low' : null,
    },
    {
      key: 'todaySales',
      label: t('kpis.todaySales'),
      icon: CalendarCheck,
      tone: 'brand',
      value: money(k?.todaySales.value),
      hint: t('kpis.todayInvoices', { count: formatNumber(k?.todaySales.count) }),
      to: can(P.SALES_VIEW) ? '/sales/invoices' : null,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {primary.map(({ key, ...kpi }) => (
          <KpiCard key={key} {...kpi} loading={loading} sparkLabel={t('kpis.sparkHint')} />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {secondary.map(({ key, ...kpi }) => (
          <KpiCard key={key} {...kpi} loading={loading} />
        ))}
      </div>
    </div>
  );
}
