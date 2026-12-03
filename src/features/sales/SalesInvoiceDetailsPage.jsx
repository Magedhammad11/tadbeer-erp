import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Printer, Wallet, CircleX, TriangleExclamationPoint, CircleExclamationPoint, Info, ExternalLink } from 'lucide-react';
import { PERMISSIONS as P } from '@/config/permissions';
import { useAuth } from '@/contexts/AuthContext';
import { useSettings } from '@/hooks/useLookups';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { Button, Card, CardBody, CardHeader, DetailItem, EmptyState, PageHeader, StatusBadge } from '@/components/ui';
import { RecordPaymentModal } from '@/features/finance/RecordPaymentModal';
import NotFoundPage from '@/features/errors/NotFoundPage';
import { formatDate, formatMoney } from '@/lib/format';
import { localizedName } from '@/lib/utils';
import { useAutoPrint, useCancelSalesInvoice, useCustomerDetails, useSalesInvoice } from './hooks';
import { daysSince } from './utils';
import { InvoiceDocument, DocumentPageSkeleton } from './components/InvoiceDocument';
import { PaymentSummaryCard } from './components/PaymentSummaryCard';
import { CancelReasonModal } from './components/CancelReasonModal';
import { SourceBadge } from './components/SourceBadge';

export default function SalesInvoiceDetailsPage() {
  const { id } = useParams();
  const { t, i18n } = useTranslation('sales');
  const lang = i18n.language;
  const { can } = useAuth();
  const { data: settings } = useSettings();
  const { data: invoice, isLoading, error, refetch } = useSalesInvoice(id);
  const isWalkIn = !!invoice?.customer?.isWalkIn;
  const canSeeCustomer = can([P.CUSTOMERS_VIEW, P.SALES_CREATE, P.PAYMENTS_VIEW, P.POS_ACCESS]);
  const { data: customer } = useCustomerDetails(invoice?.customerId, { enabled: canSeeCustomer && !!invoice && !isWalkIn });
  const cancel = useCancelSalesInvoice();
  const [payOpen, setPayOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  useDocumentTitle(invoice?.number ?? t('details.title'));
  useAutoPrint(!!invoice && !!settings);

  const partyName = localizedName(invoice?.customer, lang);
  // stable object: RecordPaymentModal resets its form whenever `invoice` changes identity
  const payInvoice = useMemo(
    () => (invoice ? { type: 'sale', id: invoice.id, number: invoice.number, remaining: invoice.remaining, partyName } : null),
    [invoice, partyName],
  );

  if (isLoading) return <DocumentPageSkeleton />;
  if (error?.status === 404 || (!error && !invoice)) return <NotFoundPage />;
  if (error) {
    return (
      <Card>
        <EmptyState
          icon={CircleExclamationPoint}
          title={t('errors:pages.loadFailed')}
          description={error.message}
          action={
            <Button variant="secondary" onClick={() => refetch()}>
              {t('common:actions.retry')}
            </Button>
          }
        />
      </Card>
    );
  }

  const cancelled = invoice.status === 'cancelled';
  const overdue = invoice.status === 'overdue';
  const canPay = !cancelled && invoice.remaining > 0 && can(P.PAYMENTS_CREATE);
  const canCancel = !cancelled && invoice.paid === 0 && can(P.SALES_CANCEL);
  const otherName = lang === 'en' ? invoice.customer?.name : invoice.customer?.nameEn;
  const address = customer ? [customer.address, customer.city ? t(`common:cities.${customer.city}`, { defaultValue: customer.city }) : null].filter(Boolean).join(lang === 'ar' ? '، ' : ', ') : '';
  const footer = lang === 'en' && settings?.receiptFooterEn ? settings.receiptFooterEn : settings?.receiptFooter;
  const showCustomerLink = can(P.CUSTOMERS_VIEW) && !isWalkIn && invoice.customerId;

  const doCancel = (reason) =>
    cancel.mutate(
      { id: invoice.id, reason },
      {
        onSuccess: () => {
          toast.success(t('cancel.invoiceDone', { number: invoice.number }));
          setCancelOpen(false);
        },
      },
    );

  return (
    <div>
      <PageHeader
        backTo="/sales/invoices"
        title={<span className="num">{invoice.number}</span>}
        subtitle={`${partyName} · ${formatDate(invoice.date, { withTime: true })}`}
        badge={
          <>
            <StatusBadge type="invoice" status={invoice.status} />
            <SourceBadge source={invoice.source} />
          </>
        }
        actions={
          <>
            <Button variant="secondary" icon={Printer} onClick={() => window.print()}>
              {t('common:actions.print')}
            </Button>
            {canCancel && (
              <Button variant="danger-soft" icon={CircleX} onClick={() => setCancelOpen(true)}>
                {t('actions.cancelInvoice')}
              </Button>
            )}
            {canPay && (
              <Button icon={Wallet} onClick={() => setPayOpen(true)}>
                {t('actions.recordPayment')}
              </Button>
            )}
          </>
        }
      />

      {cancelled && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
          <CircleX size={18} className="mt-0.5 shrink-0" />
          <div>
            <div className="font-semibold">{t('details.cancelledBanner', { date: formatDate(invoice.cancelledAt, { withTime: true }) })}</div>
            <div className="mt-0.5 text-xs opacity-90">
              {invoice.cancelReason ? `${t('document.reason')}: ${invoice.cancelReason}` : t('details.stockReturned')}
            </div>
          </div>
        </div>
      )}
      {overdue && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <TriangleExclamationPoint size={18} className="mt-0.5 shrink-0" />
          <div>
            <div className="font-semibold">{t('details.overdueBanner', { duration: t('plural.days', { count: daysSince(invoice.dueDate), n: daysSince(invoice.dueDate) }), amount: formatMoney(invoice.remaining) })}</div>
            <div className="mt-0.5 text-xs opacity-90">{t('details.overdueHint')}</div>
          </div>
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <InvoiceDocument
          docType={t('document.salesInvoice')}
          number={invoice.number}
          status={<StatusBadge type="invoice" status={invoice.status} />}
          partyTitle={t('document.billTo')}
          party={{
            name: partyName,
            secondaryName: otherName,
            code: customer?.code,
            phone: customer?.phone || invoice.customer?.phone,
            email: customer?.email,
            address,
            taxNumber: customer?.taxNumber,
          }}
          meta={[
            { label: t('form.invoiceDate'), value: formatDate(invoice.date) },
            { label: t('common:labels.dueDate'), value: formatDate(invoice.dueDate) },
            { label: t('common:labels.warehouse'), value: localizedName(invoice.warehouse, lang) || '-' },
            { label: t('list.columns.source'), value: t(`common:sources.${invoice.source}`) },
          ]}
          items={invoice.items}
          totals={{
            subtotal: invoice.subtotal,
            discount: invoice.discount,
            taxRate: invoice.taxRate,
            tax: invoice.tax,
            total: invoice.total,
            paid: invoice.paid,
            remaining: invoice.remaining,
          }}
          payments={invoice.payments ?? []}
          notes={invoice.notes}
          footer={footer}
          signatures={[t('document.preparedBy'), t('document.receivedBy')]}
          cancelled={cancelled ? { reason: invoice.cancelReason, date: invoice.cancelledAt } : null}
        />

        <div className="flex flex-col gap-6 no-print">
          <PaymentSummaryCard
            total={invoice.total}
            paid={invoice.paid}
            remaining={invoice.remaining}
            dueDate={invoice.paid + 0.009 >= invoice.total ? null : invoice.dueDate}
            overdue={overdue}
            cancelled={cancelled}
            action={
              canPay ? (
                <Button block icon={Wallet} onClick={() => setPayOpen(true)}>
                  {t('actions.recordPayment')}
                </Button>
              ) : null
            }
          />

          <Card>
            <CardHeader icon={Info} title={t('details.infoTitle')} />
            <CardBody>
              <dl className="grid grid-cols-2 gap-4">
                <DetailItem label={t('common:labels.customer')} className="col-span-2">
                  {showCustomerLink ? (
                    <Link to={`/partners/customers/${invoice.customerId}`} className="inline-flex items-center gap-1 text-brand-600 hover:underline">
                      {partyName}
                      <ExternalLink size={13} className="rtl:-scale-x-100" />
                    </Link>
                  ) : (
                    partyName
                  )}
                </DetailItem>
                {(customer?.phone || invoice.customer?.phone) && (
                  <DetailItem label={t('common:labels.phone')}>
                    <span className="num">{customer?.phone || invoice.customer?.phone}</span>
                  </DetailItem>
                )}
                {customer && !isWalkIn && (
                  <DetailItem label={t('details.customerBalance')}>
                    <span className={customer.balance > 0 ? 'text-amber-600' : undefined}>{formatMoney(customer.balance)}</span>
                  </DetailItem>
                )}
                <DetailItem label={t('common:labels.warehouse')}>{localizedName(invoice.warehouse, lang) || '-'}</DetailItem>
                <DetailItem label={t('list.columns.source')}>{t(`common:sources.${invoice.source}`)}</DetailItem>
                <DetailItem label={t('common:labels.createdBy')}>{localizedName(invoice.createdByUser, lang) || '-'}</DetailItem>
                <DetailItem label={t('common:labels.createdAt')}>{formatDate(invoice.createdAt ?? invoice.date, { withTime: true })}</DetailItem>
                <DetailItem label={t('common:labels.itemsCount')}>
                  <span className="num">{invoice.itemsCount}</span>
                </DetailItem>
                <DetailItem label={t('details.paymentsCount')}>
                  <span className="num">{invoice.payments?.length ?? 0}</span>
                </DetailItem>
              </dl>
            </CardBody>
          </Card>

          {!cancelled && invoice.paid > 0 && can(P.SALES_CANCEL) && (
            <p className="flex gap-2 px-1 text-xs text-muted">
              <Info size={14} className="mt-px shrink-0" />
              {t('details.cannotCancelPaid')}
            </p>
          )}
        </div>
      </div>

      <RecordPaymentModal open={payOpen} onClose={() => setPayOpen(false)} invoice={payInvoice} />
      <CancelReasonModal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={doCancel}
        loading={cancel.isPending}
        title={t('cancel.invoiceTitle', { number: invoice.number })}
        description={partyName}
        warning={t('cancel.invoiceWarning')}
        confirmLabel={t('actions.cancelInvoice')}
      />
    </div>
  );
}
