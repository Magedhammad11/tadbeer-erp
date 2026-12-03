import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Building, UserRound, TriangleExclamationPoint, Gauge, Wallet } from 'lucide-react';
import { Badge, DataTable, EmptyState, Money, Skeleton } from '@/components/ui';
import { formatDate, formatPercent } from '@/lib/format';
import { cn, localizedName } from '@/lib/utils';
import { paymentHooks } from '@/features/finance/hooks';
import { InvoiceLink, PaymentAmount, PaymentMethod } from '@/features/finance/components';
import { PaymentVoucherModal } from '@/features/finance/PaymentVoucherModal';

/** Company / individual badge for customers. */
export function CustomerTypeBadge({ type }) {
  const { t } = useTranslation();
  const company = type === 'company';
  const Icon = company ? Building : UserRound;
  return (
    <Badge tone={company ? 'purple' : 'gray'}>
      <Icon size={12} />
      {t(`common:customerTypes.${company ? 'company' : 'individual'}`)}
    </Badge>
  );
}

/** Outstanding balance, highlighted when something is due (red when above the credit limit). */
export function BalanceAmount({ value, limit = 0, className }) {
  const { t } = useTranslation('partners');
  const amount = Number(value) || 0;
  if (amount <= 0) return <Money value={amount} className={cn(amount < 0 ? 'text-emerald-600' : 'text-subtle', className)} />;
  const over = limit > 0 && amount > limit;
  return (
    <span
      title={over ? t('customers.overLimit') : undefined}
      className={cn(
        'inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold',
        over ? 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
        className,
      )}
    >
      {over && <TriangleExclamationPoint size={13} className="shrink-0" />}
      <Money value={amount} />
    </span>
  );
}

/** Colored chips for category ids (suppliers). */
export function CategoryChips({ ids = [], categories = [], max = 2 }) {
  const { i18n } = useTranslation();
  const lang = i18n.language;
  const list = ids.map((id) => categories.find((c) => String(c.id) === String(id))).filter(Boolean);
  if (list.length === 0) return <span className="text-subtle">-</span>;
  const shown = max ? list.slice(0, max) : list;
  const rest = list.slice(shown.length);
  return (
    <div className="flex flex-wrap items-center gap-1">
      {shown.map((c) => (
        <span key={c.id} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-surface-3 px-2 py-0.5 text-xs text-fg">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: c.color }} />
          {localizedName(c, lang)}
        </span>
      ))}
      {rest.length > 0 && (
        <span className="rounded-md bg-surface-3 px-1.5 py-0.5 text-xs text-muted" title={rest.map((c) => localizedName(c, lang)).join(' / ')}>
          <span className="num">+{rest.length}</span>
        </span>
      )}
    </div>
  );
}

/** Icon + label + value line used in the contact card. */
export function ContactRow({ icon: Icon, label, value, href, ltr = false }) {
  const { t } = useTranslation();
  const content = ltr ? <span dir="ltr">{value}</span> : value;
  return (
    <li className="flex items-start gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-3 text-muted">
        <Icon size={16} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-xs text-muted">{label}</div>
        {value ? (
          href ? (
            <a href={href} className="block truncate text-sm font-medium text-fg hover:text-brand-600">
              {content}
            </a>
          ) : (
            <div className="break-words text-sm font-medium text-fg">{content}</div>
          )
        ) : (
          <div className="text-sm text-subtle">{t('common:labels.notSet')}</div>
        )}
      </div>
    </li>
  );
}

/** KPI card with a progress bar: how much of the customer's credit limit is used. */
export function CreditUsageCard({ balance = 0, limit = 0 }) {
  const { t } = useTranslation('partners');
  const pct = limit > 0 ? (Math.max(balance, 0) / limit) * 100 : null;
  const tone = pct === null ? 'muted' : pct >= 100 ? 'danger' : pct >= 75 ? 'warning' : 'success';
  const bar = { danger: 'bg-red-500', warning: 'bg-amber-500', success: 'bg-emerald-500', muted: 'bg-line-strong' }[tone];
  const iconTone = {
    danger: 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300',
    warning: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300',
    success: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300',
    muted: 'bg-surface-3 text-muted',
  }[tone];

  return (
    <div className="card flex flex-col gap-3 p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted">{t('customers.details.creditUsage')}</p>
        <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', iconTone)}>
          <Gauge size={20} />
        </span>
      </div>
      {pct === null ? (
        <>
          <div className="text-2xl font-bold tracking-tight text-subtle">-</div>
          <p className="text-xs text-muted">{t('customers.details.noCreditLimit')}</p>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <div className="text-2xl font-bold tracking-tight text-fg">
              <span className="num">{formatPercent(pct)}</span>
            </div>
            <span className="text-xs text-muted">
              {t('customers.details.ofLimit')} <Money value={limit} decimals={0} />
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
            <div className={cn('h-full rounded-full transition-all', bar)} style={{ width: `${Math.min(pct, 100)}%` }} />
          </div>
          <p className={cn('text-xs', pct >= 100 ? 'font-medium text-red-600 dark:text-red-400' : 'text-muted')}>
            {pct >= 100 ? (
              <>
                {t('customers.details.exceededBy')} <Money value={balance - limit} />
              </>
            ) : (
              <>
                {t('customers.details.available')} <Money value={limit - Math.max(balance, 0)} />
              </>
            )}
          </p>
        </>
      )}
    </div>
  );
}

/** Loading placeholder shaped like a partner details page. */
export function DetailsSkeleton() {
  return (
    <div>
      <div className="mb-6 flex items-center gap-3">
        <Skeleton className="h-9 w-9 rounded-lg" />
        <div className="space-y-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-32" />
        </div>
      </div>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="card space-y-3 p-5">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-36" />
            <Skeleton className="h-3 w-28" />
          </div>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="card space-y-4 p-5">
          <Skeleton className="h-5 w-32" />
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="h-9 w-9 rounded-lg" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-4 w-40" />
              </div>
            </div>
          ))}
        </div>
        <div className="card space-y-4 p-5 xl:col-span-2">
          <Skeleton className="h-8 w-72" />
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton key={i} className="h-5 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Payments of one customer / supplier; a row opens its printable voucher. */
export function PartyPayments({ partyType, partyId }) {
  const { t, i18n } = useTranslation('partners');
  const lang = i18n.language;
  const [page, setPage] = useState(1);
  const [voucher, setVoucher] = useState(null);
  const params = { partyType, partyId, page, pageSize: 10, sort: 'date', order: 'desc' };
  const { data, isLoading, isFetching, error, refetch } = paymentHooks.useList(params);

  const columns = [
    { key: 'number', header: t('common:labels.number'), cell: (p) => <span className="num font-medium text-fg">{p.number}</span> },
    { key: 'date', header: t('common:labels.date'), cell: (p) => <span className="whitespace-nowrap text-muted">{formatDate(p.date)}</span> },
    { key: 'invoice', header: t('common:labels.invoice'), cell: (p) => <InvoiceLink type={p.invoiceType} id={p.invoiceId} number={p.invoiceNumber} /> },
    { key: 'method', header: t('common:labels.method'), cell: (p) => <PaymentMethod method={p.method} className="text-muted" /> },
    { key: 'reference', header: t('common:labels.reference'), cell: (p) => (p.reference ? <span className="num text-muted">{p.reference}</span> : <span className="text-subtle">-</span>) },
    { key: 'amount', header: t('common:labels.amount'), align: 'end', cell: (p) => <PaymentAmount type={p.type} value={p.amount} /> },
    { key: 'createdBy', header: t('common:labels.createdBy'), cell: (p) => <span className="text-muted">{localizedName(p.createdByUser, lang) || '-'}</span> },
  ];

  return (
    <>
      <DataTable
        dense
        columns={columns}
        rows={data?.data}
        loading={isLoading}
        error={error}
        onRetry={refetch}
        skeletonRows={5}
        meta={data?.meta}
        onPageChange={setPage}
        onRowClick={setVoucher}
        className={isFetching && !isLoading ? 'opacity-70 transition-opacity' : ''}
        emptyState={<EmptyState icon={Wallet} title={t('details.noPayments')} description={t('details.noPaymentsHint')} />}
      />
      <PaymentVoucherModal open={!!voucher} payment={voucher} onClose={() => setVoucher(null)} />
    </>
  );
}
