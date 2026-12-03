import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  FileText,
  PackageX,
  PackageCheck,
  TriangleExclamationPoint,
  Activity,
  Plus,
  Pencil,
  Trash,
  CircleX,
  Store,
  LogIn,
  SlidersHorizontal,
  ArrowLeftRight,
  Wallet,
  ChevronRight,
  PackageSearch,
} from 'lucide-react';
import { PERMISSIONS as P } from '@/config/permissions';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardHeader, DataTable, EmptyState, Money, Skeleton, StatusBadge } from '@/components/ui';
import { cn, localizedName } from '@/lib/utils';
import { formatDate, formatNumber, formatRelative } from '@/lib/format';

function ViewAllLink({ to, children }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-brand-600 transition-colors hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-500/10">
      {children}
      <ChevronRight size={14} className="rtl:rotate-180" />
    </Link>
  );
}

/** Latest invoices with status pills. */
export function RecentInvoicesCard({ data, loading, className }) {
  const { t, i18n } = useTranslation('dashboard');
  const { can } = useAuth();
  const canView = can(P.SALES_VIEW);
  const lang = i18n.language;

  const columns = [
    {
      key: 'number',
      header: t('common:labels.invoice'),
      cell: (r) =>
        canView ? (
          <Link to={`/sales/invoices/${r.id}`} className="num font-semibold text-brand-600 hover:underline dark:text-brand-300">
            {r.number}
          </Link>
        ) : (
          <span className="num font-semibold text-fg">{r.number}</span>
        ),
    },
    {
      key: 'customer',
      header: t('common:labels.customer'),
      cell: (r) => (
        <div className="min-w-0">
          <div className="max-w-48 truncate font-medium text-fg">{localizedName(r.customer, lang) || '-'}</div>
          <div className="text-xs text-muted">{t(`common:sources.${r.source}`, { defaultValue: r.source })}</div>
        </div>
      ),
    },
    { key: 'date', header: t('common:labels.date'), cell: (r) => <span className="num whitespace-nowrap text-muted">{formatDate(r.date)}</span> },
    { key: 'total', header: t('common:labels.total'), align: 'end', cell: (r) => <Money value={r.total} className="font-semibold" /> },
    { key: 'status', header: t('common:labels.status'), cell: (r) => <StatusBadge type="invoice" status={r.status} /> },
  ];

  return (
    <Card className={cn('flex min-w-0 flex-col', className)}>
      <CardHeader
        title={t('invoices.title')}
        subtitle={t('invoices.subtitle')}
        icon={FileText}
        actions={canView ? <ViewAllLink to="/sales/invoices">{t('common:actions.viewAll')}</ViewAllLink> : null}
      />
      <DataTable
        dense
        columns={columns}
        rows={data?.recentInvoices ?? []}
        loading={loading}
        skeletonRows={6}
        emptyState={<EmptyState icon={FileText} title={t('invoices.empty')} />}
      />
    </Card>
  );
}

/** Products at or below their minimum stock. */
export function LowStockCard({ data, loading, className }) {
  const { t, i18n } = useTranslation('dashboard');
  const { can } = useAuth();
  const canView = can(P.PRODUCTS_VIEW);
  const rows = data?.lowStock ?? [];

  return (
    <Card className={cn('flex min-w-0 flex-col', className)}>
      <CardHeader
        title={t('lowStock.title')}
        subtitle={t('lowStock.subtitle')}
        icon={PackageSearch}
        actions={canView ? <ViewAllLink to="/inventory/products?status=low">{t('common:actions.viewAll')}</ViewAllLink> : null}
      />
      <div className="flex-1 pb-2">
        {loading ? (
          <div className="space-y-4 px-5 py-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-9 w-9 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-2/3" />
                  <Skeleton className="h-1.5 w-full" />
                </div>
                <Skeleton className="h-5 w-14" />
              </div>
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState icon={PackageCheck} title={t('lowStock.empty')} description={t('lowStock.emptyHint')} className="py-8" />
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((p) => {
              const out = p.stockStatus === 'out';
              const ratio = p.minStock ? Math.min(Math.max(p.totalStock / p.minStock, 0), 1) : 0;
              const Icon = out ? PackageX : TriangleExclamationPoint;
              const inner = (
                <>
                  <span
                    className={cn(
                      'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                      out ? 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300' : 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300',
                    )}
                  >
                    <Icon size={17} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-sm font-medium text-fg">{localizedName(p, i18n.language)}</span>
                      <span className="num shrink-0 text-sm font-semibold text-fg">
                        {formatNumber(p.totalStock)}
                        <span className="text-xs font-normal text-muted"> / {formatNumber(p.minStock)}</span>
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-3">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3">
                        <div className={cn('h-full rounded-full', out ? 'bg-red-500' : 'bg-amber-500')} style={{ width: `${Math.max(ratio * 100, out ? 0 : 4)}%` }} />
                      </div>
                      <StatusBadge type="stock" status={p.stockStatus} className="shrink-0 px-2 text-[11px]" />
                    </div>
                    <div className="mt-1 text-[11px] text-muted">
                      <span className="num">{p.sku}</span>
                      <span className="mx-1.5 text-subtle">·</span>
                      {t('lowStock.min', { value: formatNumber(p.minStock) })} {t(`common:units.${p.unit}`, { defaultValue: '' })}
                    </div>
                  </div>
                </>
              );
              return (
                <li key={p.id}>
                  {canView ? (
                    <Link to={`/inventory/products/${p.id}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-surface-2">
                      {inner}
                    </Link>
                  ) : (
                    <div className="flex items-center gap-3 px-5 py-3">{inner}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Card>
  );
}

const ACTION_META = {
  created: { icon: Plus, cls: 'bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300' },
  updated: { icon: Pencil, cls: 'bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300' },
  deleted: { icon: Trash, cls: 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300' },
  cancelled: { icon: CircleX, cls: 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300' },
  received: { icon: PackageCheck, cls: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300' },
  pos_sale: { icon: Store, cls: 'bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300' },
  login: { icon: LogIn, cls: 'bg-slate-100 text-slate-600 dark:bg-slate-500/10 dark:text-slate-300' },
  adjusted: { icon: SlidersHorizontal, cls: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300' },
  transferred: { icon: ArrowLeftRight, cls: 'bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-300' },
};
const PAYMENT_META = { icon: Wallet, cls: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300' };

/** Where an activity's label links to, and who may follow it. */
const ENTITY_LINKS = {
  sales_invoice: { to: (id) => `/sales/invoices/${id}`, permission: P.SALES_VIEW },
  purchase_order: { to: (id) => `/purchases/orders/${id}`, permission: P.PURCHASES_VIEW },
  product: { to: (id) => `/inventory/products/${id}`, permission: P.PRODUCTS_VIEW },
  customer: { to: (id) => `/partners/customers/${id}`, permission: P.CUSTOMERS_VIEW },
  supplier: { to: (id) => `/partners/suppliers/${id}`, permission: P.SUPPLIERS_VIEW },
  payment: { to: () => '/finance/payments', permission: P.PAYMENTS_VIEW },
};

/** Timeline of the latest actions: "{user} {action} {entity} {label}". */
export function ActivityFeedCard({ data, loading, className }) {
  const { t, i18n } = useTranslation('dashboard');
  const { can } = useAuth();
  const rows = data?.recentActivities ?? [];

  return (
    <Card className={cn('flex min-w-0 flex-col', className)}>
      <CardHeader title={t('activity.title')} subtitle={t('activity.subtitle')} icon={Activity} />
      <div className="flex-1 px-5 pb-5 pt-1">
        {loading ? (
          <div className="space-y-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex gap-3">
                <Skeleton className="h-9 w-9 rounded-full" />
                <div className="flex-1 space-y-2 pt-1">
                  <Skeleton className="h-3.5 w-5/6" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState icon={Activity} title={t('activity.empty')} className="py-8" />
        ) : (
          <ol>
            {rows.map((a, i) => {
              const meta = a.entity === 'payment' ? PAYMENT_META : ACTION_META[a.action] ?? ACTION_META.created;
              const Icon = meta.icon;
              const link = ENTITY_LINKS[a.entity];
              const canFollow = link && a.entityId && a.action !== 'deleted' && can(link.permission);
              const label = a.label ? (
                canFollow ? (
                  <Link to={link.to(a.entityId)} className="num font-semibold text-brand-600 hover:underline dark:text-brand-300">
                    {a.label}
                  </Link>
                ) : (
                  <span className="num font-semibold text-fg">{a.label}</span>
                )
              ) : null;
              return (
                <li key={a.id} className="relative flex gap-3 pb-5 last:pb-0">
                  {i < rows.length - 1 ? <span className="absolute bottom-0 start-[17.5px] top-10 w-px bg-line" aria-hidden="true" /> : null}
                  <span className={cn('relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-4 ring-surface', meta.cls)}>
                    <Icon size={16} />
                  </span>
                  <div className="min-w-0 flex-1 pt-0.5">
                    <p className="text-sm leading-relaxed text-muted">
                      <span className="font-semibold text-fg">{a.user ? localizedName(a.user, i18n.language) : t('activity.system')}</span>{' '}
                      {t(`common:activity.actions.${a.action}`, { defaultValue: a.action })} {t(`common:activity.entities.${a.entity}`, { defaultValue: a.entity })}{' '}
                      {label}
                    </p>
                    <time dateTime={a.createdAt} title={formatDate(a.createdAt, { withTime: true })} className="mt-0.5 block text-xs text-subtle">
                      {formatRelative(a.createdAt)}
                    </time>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </Card>
  );
}
