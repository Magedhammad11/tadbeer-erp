import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Printer, ScrollText, CircleExclamationPoint } from 'lucide-react';
import { PERMISSIONS as P } from '@/config/permissions';
import { useAuth } from '@/contexts/AuthContext';
import { useSettings } from '@/hooks/useLookups';
import { Button, DateRangeFilter, EmptyState, Money, Skeleton, StatusBadge } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { round2 } from '@/lib/invoice-math';
import { cn, localizedName } from '@/lib/utils';
import { PaymentMethod } from '@/features/finance/components';
import { PaymentVoucherModal } from '@/features/finance/PaymentVoucherModal';
import { usePartyStatement } from './hooks';

const startOfDay = (d) => new Date(`${d}T00:00:00`).getTime();
const endOfDay = (d) => new Date(`${d}T23:59:59.999`).getTime();

/**
 * Chronological statement for a period: the opening balance is the running balance
 * just before "from", the closing balance is the last running balance inside the period.
 */
function buildStatement(data, { from, to }) {
  if (!data) return null;
  const ascending = [...(data.entries ?? [])].reverse(); // API returns newest first
  const fromTime = from ? startOfDay(from) : null;
  const toTime = to ? endOfDay(to) : null;
  let opening = 0;
  const rows = [];
  for (const entry of ascending) {
    const time = new Date(entry.date).getTime();
    if (fromTime !== null && time < fromTime) {
      opening = entry.balance;
      continue;
    }
    if (toTime !== null && time > toTime) break;
    rows.push(entry);
  }
  return {
    rows,
    opening,
    debit: round2(rows.reduce((s, e) => s + e.debit, 0)),
    credit: round2(rows.reduce((s, e) => s + e.credit, 0)),
    closing: rows.length ? rows[rows.length - 1].balance : opening,
    hasOpening: fromTime !== null,
    total: ascending.length,
  };
}

function SummaryBox({ label, value, tone, emphasis }) {
  return (
    <div
      className={cn(
        'rounded-xl border px-4 py-3',
        emphasis ? 'border-brand-200 bg-brand-50/70 dark:border-brand-500/30 dark:bg-brand-500/10' : 'border-line bg-surface-2',
      )}
    >
      <div className="text-xs text-muted">{label}</div>
      <div
        className={cn(
          'mt-1 text-lg font-bold',
          tone === 'success' ? 'text-emerald-600 dark:text-emerald-400' : emphasis ? 'text-brand-700 dark:text-brand-300' : 'text-fg',
        )}
      >
        <Money value={value} />
      </div>
    </div>
  );
}

const th = 'whitespace-nowrap px-4 py-3 text-xs font-semibold text-muted';

/**
 * Account statement tab for a customer or supplier, with period filter and printing.
 * Invoices are debit (they increase what is due), payments are credit.
 */
export function AccountStatement({ kind, party }) {
  const { t, i18n } = useTranslation('partners');
  const lang = i18n.language;
  const { can } = useAuth();
  const { data: settings } = useSettings();
  const { data, isLoading, error, refetch } = usePartyStatement(kind, party.id);
  const [range, setRange] = useState({ from: '', to: '', preset: '' });
  const [voucherId, setVoucherId] = useState(null);
  const view = useMemo(() => buildStatement(data, range), [data, range]);

  const isCustomer = kind === 'customer';
  const canOpenInvoice = can(isCustomer ? P.SALES_VIEW : P.PURCHASES_VIEW);
  const canOpenPayment = can(P.PAYMENTS_VIEW);
  const invoiceTo = (id) => (isCustomer ? `/sales/invoices/${id}` : `/purchases/orders/${id}`);
  const company = settings?.company;
  const fmtDay = (d) => formatDate(`${d}T00:00:00`);
  const periodLabel =
    range.from || range.to ? `${range.from ? fmtDay(range.from) : '…'} - ${range.to ? fmtDay(range.to) : formatDate(new Date())}` : t('statement.allTime');

  if (isLoading) {
    return (
      <div className="space-y-4 p-5">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
          ))}
        </div>
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className={cn('h-4', i % 2 ? 'w-3/4' : 'w-full')} />
        ))}
      </div>
    );
  }

  if (error || !view) {
    return (
      <EmptyState
        icon={CircleExclamationPoint}
        title={t('errors:pages.loadFailed')}
        description={error?.message}
        action={
          <Button variant="secondary" size="sm" onClick={() => refetch()}>
            {t('common:actions.retry')}
          </Button>
        }
      />
    );
  }

  if (view.total === 0) {
    return <EmptyState icon={ScrollText} title={t('statement.empty')} description={t(`statement.${kind}.emptyHint`)} />;
  }

  return (
    <div className={cn(!voucherId && 'print-area')}>
      {/* Toolbar (screen only) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted">{t('statement.period')}</span>
          <DateRangeFilter value={range} onChange={setRange} />
        </div>
        <Button variant="secondary" icon={Printer} onClick={() => window.print()}>
          {t('statement.print')}
        </Button>
      </div>

      {/* Header (print only) */}
      <div className="hidden px-5 pb-4 print:block">
        <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
          <div>
            <div className="text-lg font-bold">{localizedName(company, lang) || t('common:app.fullName')}</div>
            {company?.taxNumber && (
              <div className="text-xs">
                {t('common:labels.taxNumber')}: <span className="num">{company.taxNumber}</span>
              </div>
            )}
          </div>
          <div className="text-end">
            <div className="text-xl font-bold">{t('statement.title')}</div>
            <div className="text-xs">{t('statement.printedAt', { date: formatDate(new Date(), { withTime: true }) })}</div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm">
          <div>
            {t(isCustomer ? 'common:labels.customer' : 'common:labels.supplier')}: <strong>{localizedName(party, lang)}</strong> (<span className="num">{party.code}</span>)
          </div>
          <div>
            {t('statement.period')}: {periodLabel}
          </div>
        </div>
      </div>

      {/* Period summary */}
      <div className="grid grid-cols-2 gap-3 px-5 pb-4 lg:grid-cols-4">
        <SummaryBox label={t('statement.opening')} value={view.opening} />
        <SummaryBox label={t(`statement.${kind}.totalDebit`)} value={view.debit} />
        <SummaryBox label={t(`statement.${kind}.totalCredit`)} value={view.credit} tone="success" />
        <SummaryBox label={t('statement.closing')} value={view.closing} emphasis />
      </div>

      {/* Ledger */}
      <div className="max-h-[560px] overflow-auto border-t border-line scrollbar-thin print:max-h-none print:overflow-visible">
        <table className="w-full min-w-max text-sm">
          <thead className="sticky top-0 z-10 bg-surface-2 shadow-[inset_0_-1px_0_var(--line)]">
            <tr>
              <th scope="col" className={cn(th, 'text-start')}>
                {t('common:labels.date')}
              </th>
              <th scope="col" className={cn(th, 'text-start')}>
                {t('statement.document')}
              </th>
              <th scope="col" className={cn(th, 'text-start')}>
                {t('statement.details')}
              </th>
              <th scope="col" className={cn(th, 'text-end')}>
                {t(`statement.${kind}.debit`)}
              </th>
              <th scope="col" className={cn(th, 'text-end')}>
                {t(`statement.${kind}.credit`)}
              </th>
              <th scope="col" className={cn(th, 'text-end')}>
                {t('statement.balance')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {view.hasOpening && (
              <tr className="bg-surface-2/60">
                <td className="whitespace-nowrap px-4 py-3 text-muted">{fmtDay(range.from)}</td>
                <td colSpan={4} className="px-4 py-3 font-medium text-fg">
                  {t('statement.openingRow')}
                </td>
                <td className="px-4 py-3 text-end font-semibold text-fg">
                  <Money value={view.opening} />
                </td>
              </tr>
            )}
            {view.rows.map((e) => {
              const isInvoice = e.kind === 'invoice';
              return (
                <tr key={`${e.kind}-${e.refId}`} className="transition-colors hover:bg-surface-2">
                  <td className="whitespace-nowrap px-4 py-3 text-muted">{formatDate(e.date)}</td>
                  <td className="px-4 py-3">
                    {isInvoice ? (
                      canOpenInvoice ? (
                        <Link to={invoiceTo(e.refId)} className="num font-medium text-brand-600 hover:underline dark:text-brand-400">
                          {e.reference}
                        </Link>
                      ) : (
                        <span className="num font-medium text-fg">{e.reference}</span>
                      )
                    ) : canOpenPayment ? (
                      <button type="button" onClick={() => setVoucherId(e.refId)} className="num font-medium text-brand-600 hover:underline dark:text-brand-400">
                        {e.reference}
                      </button>
                    ) : (
                      <span className="num font-medium text-fg">{e.reference}</span>
                    )}
                    <div className="text-xs text-muted">{t(`statement.${kind}.${e.kind}`)}</div>
                  </td>
                  <td className="px-4 py-3">
                    {isInvoice ? (
                      e.status ? <StatusBadge type="invoice" status={e.status} /> : <span className="text-subtle">-</span>
                    ) : (
                      <div className="flex flex-col gap-0.5 text-xs text-muted">
                        <PaymentMethod method={e.method} />
                        {e.invoiceNumber && (
                          <span>
                            {t('statement.forInvoice')} <span className="num">{e.invoiceNumber}</span>
                          </span>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-end">{e.debit ? <Money value={e.debit} className="text-fg" /> : <span className="text-subtle">-</span>}</td>
                  <td className="px-4 py-3 text-end">
                    {e.credit ? <Money value={e.credit} className="text-emerald-600 dark:text-emerald-400" /> : <span className="text-subtle">-</span>}
                  </td>
                  <td className="px-4 py-3 text-end">
                    <Money value={e.balance} className={cn('font-semibold', e.balance > 0 ? 'text-fg' : 'text-muted')} />
                  </td>
                </tr>
              );
            })}
            {view.rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm text-muted">
                  {t('statement.emptyPeriod')}
                </td>
              </tr>
            )}
          </tbody>
          <tfoot className="sticky bottom-0 bg-surface-2 shadow-[inset_0_1px_0_var(--line)]">
            <tr className="font-semibold text-fg">
              <td colSpan={3} className="px-4 py-3">
                {t('statement.totals')}
              </td>
              <td className="px-4 py-3 text-end">
                <Money value={view.debit} />
              </td>
              <td className="px-4 py-3 text-end text-emerald-600 dark:text-emerald-400">
                <Money value={view.credit} />
              </td>
              <td className="px-4 py-3 text-end text-brand-700 dark:text-brand-300">
                <Money value={view.closing} />
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <PaymentVoucherModal open={!!voucherId} paymentId={voucherId} onClose={() => setVoucherId(null)} />
    </div>
  );
}
