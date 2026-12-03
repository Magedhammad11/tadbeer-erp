import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Printer, Pencil, PackageCheck, Wallet, CircleX, Send, Info, TriangleExclamationPoint, CircleExclamationPoint, ExternalLink, Clock } from 'lucide-react';
import { PERMISSIONS as P } from '@/config/permissions';
import { useAuth } from '@/contexts/AuthContext';
import { useSettings } from '@/hooks/useLookups';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { Button, Card, CardBody, CardHeader, DetailItem, EmptyState, LinkButton, PageHeader, StatusBadge } from '@/components/ui';
import { RecordPaymentModal } from '@/features/finance/RecordPaymentModal';
import NotFoundPage from '@/features/errors/NotFoundPage';
import { InvoiceDocument, DocumentPageSkeleton } from '@/features/sales/components/InvoiceDocument';
import { PaymentSummaryCard } from '@/features/sales/components/PaymentSummaryCard';
import { CancelReasonModal } from '@/features/sales/components/CancelReasonModal';
import { useAutoPrint } from '@/features/sales/hooks';
import { daysSince } from '@/features/sales/utils';
import { formatDate, formatMoney } from '@/lib/format';
import { localizedName } from '@/lib/utils';
import { isEditable, isLate, orderToBody, useCancelPurchaseOrder, usePurchaseOrder, useSavePurchaseOrder, useSupplierDetails } from './hooks';
import { ReceiveOrderModal } from './components/ReceiveOrderModal';
import { OrderProgressCard } from './components/OrderProgressCard';

export default function PurchaseOrderDetailsPage() {
  const { id } = useParams();
  const { t, i18n } = useTranslation('purchases');
  const lang = i18n.language;
  const { can } = useAuth();
  const { data: settings } = useSettings();
  const { data: order, isLoading, error, refetch } = usePurchaseOrder(id);
  const canSeeSupplier = can([P.SUPPLIERS_VIEW, P.PURCHASES_CREATE, P.PAYMENTS_VIEW]);
  const { data: supplier } = useSupplierDetails(order?.supplierId, { enabled: canSeeSupplier && !!order });
  const cancel = useCancelPurchaseOrder();
  const place = useSavePurchaseOrder();
  const [payOpen, setPayOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [receiveOpen, setReceiveOpen] = useState(false);
  useDocumentTitle(order?.number ?? t('details.title'));
  useAutoPrint(!!order && !!settings);

  const partyName = localizedName(order?.supplier, lang);
  // stable object: RecordPaymentModal resets its form whenever `invoice` changes identity
  const payInvoice = useMemo(
    () => (order ? { type: 'purchase', id: order.id, number: order.number, remaining: order.remaining, partyName } : null),
    [order, partyName],
  );

  if (isLoading) return <DocumentPageSkeleton />;
  if (error?.status === 404 || (!error && !order)) return <NotFoundPage />;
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

  const editable = isEditable(order);
  const cancelled = order.status === 'cancelled';
  const received = order.status === 'received';
  const late = isLate(order);
  const canEdit = editable && can(P.PURCHASES_CREATE);
  const canPlace = order.status === 'draft' && can(P.PURCHASES_CREATE);
  const canReceive = editable && can(P.PURCHASES_RECEIVE);
  const canPay = received && order.remaining > 0 && can(P.PAYMENTS_CREATE);
  const otherName = lang === 'en' ? order.supplier?.name : order.supplier?.nameEn;
  const address = supplier ? [supplier.address, supplier.city ? t(`common:cities.${supplier.city}`, { defaultValue: supplier.city }) : null].filter(Boolean).join(lang === 'ar' ? '، ' : ', ') : '';
  const showSupplierLink = can(P.SUPPLIERS_VIEW);

  const placeOrder = () =>
    place.mutate(
      { id: order.id, values: orderToBody(order, { status: 'ordered' }) },
      { onSuccess: () => toast.success(t('form.placed', { number: order.number })) },
    );

  const doCancel = (reason) =>
    cancel.mutate(
      { id: order.id, reason },
      {
        onSuccess: () => {
          toast.success(t('cancel.done', { number: order.number }));
          setCancelOpen(false);
        },
      },
    );

  return (
    <div>
      <PageHeader
        backTo="/purchases/orders"
        title={<span className="num">{order.number}</span>}
        subtitle={`${partyName} · ${formatDate(order.date)}`}
        badge={
          <>
            <StatusBadge type="po" status={order.status} />
            {received && <StatusBadge type="invoice" status={order.paymentStatus} />}
          </>
        }
        actions={
          <>
            <Button variant="secondary" icon={Printer} onClick={() => window.print()}>
              {t('common:actions.print')}
            </Button>
            {canEdit && (
              <LinkButton to={`/purchases/orders/${order.id}/edit`} variant="secondary" icon={Pencil}>
                {t('common:actions.edit')}
              </LinkButton>
            )}
            {canEdit && (
              <Button variant="danger-soft" icon={CircleX} onClick={() => setCancelOpen(true)}>
                {t('actions.cancelOrder')}
              </Button>
            )}
            {canPlace && (
              <Button variant="soft" icon={Send} onClick={placeOrder} loading={place.isPending}>
                {t('actions.placeOrder')}
              </Button>
            )}
            {canReceive && (
              <Button variant="success" icon={PackageCheck} onClick={() => setReceiveOpen(true)}>
                {t('actions.receive')}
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
            <div className="font-semibold">{t('details.cancelledBanner')}</div>
            {order.cancelReason && (
              <div className="mt-0.5 text-xs opacity-90">
                {t('sales:document.reason')}: {order.cancelReason}
              </div>
            )}
          </div>
        </div>
      )}
      {late && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <Clock size={18} className="mt-0.5 shrink-0" />
          <div>
            <div className="font-semibold">{t('details.lateBanner', { duration: t('sales:plural.days', { count: daysSince(order.expectedDate), n: daysSince(order.expectedDate) }) })}</div>
            <div className="mt-0.5 text-xs opacity-90">{t('details.lateHint')}</div>
          </div>
        </div>
      )}
      {received && order.paymentStatus === 'overdue' && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <TriangleExclamationPoint size={18} className="mt-0.5 shrink-0" />
          <div className="font-semibold">{t('details.overdueBanner', { amount: formatMoney(order.remaining), duration: t('sales:plural.days', { count: daysSince(order.dueDate), n: daysSince(order.dueDate) }) })}</div>
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <InvoiceDocument
          docType={t('document.title')}
          number={order.number}
          status={<StatusBadge type="po" status={order.status} />}
          partyTitle={t('document.supplier')}
          party={{
            name: partyName,
            secondaryName: otherName,
            code: supplier?.code,
            contact: supplier?.contactPerson ? `${t('form.contactPerson')}: ${supplier.contactPerson}` : null,
            phone: supplier?.phone || order.supplier?.phone,
            email: supplier?.email,
            address,
            taxNumber: supplier?.taxNumber,
          }}
          meta={[
            { label: t('form.orderDate'), value: formatDate(order.date) },
            { label: t('form.expectedDate'), value: formatDate(order.expectedDate) },
            { label: t('form.deliverTo'), value: localizedName(order.warehouse, lang) || '-' },
            received
              ? { label: t('document.paymentDue'), value: formatDate(order.dueDate) }
              : { label: t('form.paymentTerms'), value: supplier ? t('sales:plural.days', { count: supplier.paymentTermsDays ?? 30, n: supplier.paymentTermsDays ?? 30 }) : '-' },
          ]}
          items={order.items}
          priceLabel={t('form.unitCost')}
          totals={{
            subtotal: order.subtotal,
            discount: order.discount,
            taxRate: order.taxRate,
            tax: order.tax,
            total: order.total,
            ...(received ? { paid: order.paid, remaining: order.remaining } : {}),
          }}
          payments={received ? (order.payments ?? []) : undefined}
          notes={order.notes}
          signatures={[t('document.preparedBy'), t('document.approvedBy'), t('document.supplierSignature')]}
          cancelled={cancelled ? { reason: order.cancelReason, date: order.updatedAt ?? null } : null}
        />

        <div className="flex flex-col gap-6 no-print">
          <OrderProgressCard order={order} />

          {received ? (
            <PaymentSummaryCard
              title={t('details.paymentTitle')}
              total={order.total}
              paid={order.paid}
              remaining={order.remaining}
              dueDate={order.remaining > 0 ? order.dueDate : null}
              overdue={order.paymentStatus === 'overdue'}
              action={
                canPay ? (
                  <Button block icon={Wallet} onClick={() => setPayOpen(true)}>
                    {t('actions.recordPayment')}
                  </Button>
                ) : null
              }
            />
          ) : (
            !cancelled && (
              <div className="flex gap-2.5 rounded-xl border border-dashed border-line-strong bg-surface px-4 py-3 text-xs text-muted">
                <Info size={15} className="mt-px shrink-0" />
                {t('details.paymentAfterReceipt')}
              </div>
            )
          )}

          <Card>
            <CardHeader icon={Info} title={t('details.infoTitle')} />
            <CardBody>
              <dl className="grid grid-cols-2 gap-4">
                <DetailItem label={t('common:labels.supplier')} className="col-span-2">
                  {showSupplierLink ? (
                    <Link to={`/partners/suppliers/${order.supplierId}`} className="inline-flex items-center gap-1 text-brand-600 hover:underline">
                      {partyName}
                      <ExternalLink size={13} className="rtl:-scale-x-100" />
                    </Link>
                  ) : (
                    partyName
                  )}
                </DetailItem>
                {(supplier?.phone || order.supplier?.phone) && (
                  <DetailItem label={t('common:labels.phone')}>
                    <span className="num">{supplier?.phone || order.supplier?.phone}</span>
                  </DetailItem>
                )}
                {supplier && <DetailItem label={t('form.supplierBalance')}>{formatMoney(supplier.balance)}</DetailItem>}
                <DetailItem label={t('form.deliverTo')}>{localizedName(order.warehouse, lang) || '-'}</DetailItem>
                <DetailItem label={t('common:labels.itemsCount')}>
                  <span className="num">{order.itemsCount}</span>
                </DetailItem>
                <DetailItem label={t('common:labels.createdBy')}>{localizedName(order.createdByUser, lang) || '-'}</DetailItem>
                <DetailItem label={t('common:labels.createdAt')}>{formatDate(order.createdAt ?? order.date, { withTime: true })}</DetailItem>
              </dl>
            </CardBody>
          </Card>
        </div>
      </div>

      <RecordPaymentModal open={payOpen} onClose={() => setPayOpen(false)} invoice={payInvoice} />
      <ReceiveOrderModal open={receiveOpen} orderId={order.id} onClose={() => setReceiveOpen(false)} />
      <CancelReasonModal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={doCancel}
        loading={cancel.isPending}
        title={t('cancel.title', { number: order.number })}
        description={partyName}
        warning={t('cancel.warning')}
        confirmLabel={t('actions.cancelOrder')}
      />
    </div>
  );
}
