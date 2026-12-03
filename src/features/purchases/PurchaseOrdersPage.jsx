import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Plus, Download, Eye, Printer, Pencil, PackageCheck, Wallet, CircleX, Ellipsis, Truck, ClipboardList, Hourglass, TriangleExclamationPoint } from 'lucide-react';
import { PERMISSIONS as P } from '@/config/permissions';
import { useAuth } from '@/contexts/AuthContext';
import { purchaseOrdersService } from '@/api/services';
import { useListParams } from '@/hooks/useListParams';
import { useSuppliersLookup, useWarehouses } from '@/hooks/useLookups';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import {
  Badge,
  Button,
  Card,
  Combobox,
  DataTable,
  DateRangeFilter,
  Dropdown,
  DropdownItem,
  DropdownSeparator,
  EmptyState,
  LinkButton,
  Money,
  PageHeader,
  SearchInput,
  Segmented,
  Select,
  StatCard,
  StatusBadge,
} from '@/components/ui';
import { RecordPaymentModal } from '@/features/finance/RecordPaymentModal';
import { CancelReasonModal } from '@/features/sales/components/CancelReasonModal';
import { filterParams, toApiParams } from '@/features/sales/utils';
import { formatDate, formatNumber } from '@/lib/format';
import { cn, downloadCsv, localizedName } from '@/lib/utils';
import { isEditable, isLate, useCancelPurchaseOrder, usePurchaseOrders, usePurchasesSummary } from './hooks';
import { ReceiveOrderModal } from './components/ReceiveOrderModal';

const STATUSES = ['', 'draft', 'ordered', 'received', 'cancelled'];
const PAYMENT_STATUSES = ['not_due', 'unpaid', 'partial', 'paid', 'overdue'];

export default function PurchaseOrdersPage() {
  const { t, i18n } = useTranslation('purchases');
  const lang = i18n.language;
  useDocumentTitle(t('list.title'));
  const navigate = useNavigate();
  const { can } = useAuth();

  const { params, setParams, toggleSort, resetParams, activeFilters } = useListParams({ pageSize: 10, sort: 'date', order: 'desc' });
  const apiParams = toApiParams(params);
  const { data, isLoading, isFetching, error, refetch } = usePurchaseOrders(apiParams);
  const { data: summary, isLoading: loadingSummary } = usePurchasesSummary(filterParams(params));
  const canLookupSuppliers = can([P.SUPPLIERS_VIEW, P.PURCHASES_CREATE, P.PAYMENTS_VIEW]);
  const { options: supplierOptions, isLoading: loadingSuppliers } = useSuppliersLookup({ enabled: canLookupSuppliers });
  const { rows: warehouses } = useWarehouses();
  const cancel = useCancelPurchaseOrder();

  const [toPay, setToPay] = useState(null);
  const [toCancel, setToCancel] = useState(null);
  const [toReceive, setToReceive] = useState(null);
  const [exporting, setExporting] = useState(false);

  const warehouseName = (id) => localizedName(warehouses.find((w) => String(w.id) === String(id)), lang) || '-';
  const payInvoice = useMemo(
    () => (toPay ? { type: 'purchase', id: toPay.id, number: toPay.number, remaining: toPay.remaining, partyName: localizedName(toPay.supplier, lang) } : null),
    [toPay, lang],
  );

  const exportCsv = async () => {
    setExporting(true);
    try {
      const all = await purchaseOrdersService.list({ ...apiParams, page: 1, pageSize: 'all' });
      downloadCsv(
        'purchase-orders',
        [
          { header: t('list.columns.number'), value: (r) => r.number },
          { header: t('common:labels.date'), value: (r) => formatDate(r.date) },
          { header: t('common:labels.supplier'), value: (r) => localizedName(r.supplier, lang) },
          { header: t('common:labels.warehouse'), value: (r) => warehouseName(r.warehouseId) },
          { header: t('list.columns.expected'), value: (r) => formatDate(r.expectedDate) },
          { header: t('common:labels.itemsCount'), value: (r) => r.itemsCount },
          { header: t('common:labels.subtotal'), value: (r) => r.subtotal },
          { header: t('common:labels.discount'), value: (r) => r.discount },
          { header: t('common:labels.tax'), value: (r) => r.tax },
          { header: t('common:labels.total'), value: (r) => r.total },
          { header: t('common:labels.paid'), value: (r) => r.paid },
          { header: t('common:labels.remaining'), value: (r) => r.remaining },
          { header: t('common:labels.status'), value: (r) => t(`common:poStatus.${r.status}`) },
          { header: t('list.columns.paymentStatus'), value: (r) => t(`common:invoiceStatus.${r.paymentStatus}`) },
        ],
        all.data,
      );
    } finally {
      setExporting(false);
    }
  };

  const columns = [
    {
      key: 'number',
      header: t('list.columns.number'),
      sortable: true,
      cell: (r) => (
        <div>
          <div className="font-semibold text-fg">
            <span className="num">{r.number}</span>
          </div>
          <div className="text-xs text-muted">{t('sales:plural.units', { count: r.itemsCount, n: formatNumber(r.itemsCount) })}</div>
        </div>
      ),
    },
    { key: 'date', header: t('common:labels.date'), sortable: true, cell: (r) => <span className="text-fg">{formatDate(r.date)}</span> },
    {
      key: 'supplier',
      header: t('common:labels.supplier'),
      cell: (r) => (
        <div className="min-w-0">
          <div className="max-w-56 truncate font-medium text-fg">{localizedName(r.supplier, lang)}</div>
          {r.supplier?.phone && (
            <div className="text-xs text-muted">
              <span className="num">{r.supplier.phone}</span>
            </div>
          )}
        </div>
      ),
    },
    { key: 'warehouse', header: t('common:labels.warehouse'), cell: (r) => <span className="text-muted">{warehouseName(r.warehouseId)}</span> },
    {
      key: 'expectedDate',
      header: t('list.columns.expected'),
      sortable: true,
      cell: (r) =>
        r.status === 'received' ? (
          <div>
            <div className="text-muted">{formatDate(r.expectedDate)}</div>
            {r.receivedAt && <div className="text-xs text-emerald-600">{t('list.receivedOn', { date: formatDate(r.receivedAt) })}</div>}
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <span className={cn(isLate(r) ? 'font-medium text-red-600' : 'text-fg')}>{formatDate(r.expectedDate)}</span>
            {isLate(r) && <Badge tone="danger">{t('list.late')}</Badge>}
          </div>
        ),
    },
    { key: 'total', header: t('common:labels.total'), sortable: true, align: 'end', cell: (r) => <Money value={r.total} className="font-semibold" /> },
    { key: 'status', header: t('common:labels.status'), cell: (r) => <StatusBadge type="po" status={r.status} /> },
    {
      key: 'paymentStatus',
      header: t('list.columns.paymentStatus'),
      cell: (r) => (
        <div className="flex flex-col items-start gap-1">
          <StatusBadge type="invoice" status={r.paymentStatus} />
          {r.status === 'received' && r.remaining > 0 && <Money value={r.remaining} className="text-xs text-muted" />}
        </div>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'end',
      cell: (r) => {
        const editable = isEditable(r);
        const canEdit = editable && can(P.PURCHASES_CREATE);
        const canReceive = editable && can(P.PURCHASES_RECEIVE);
        const canPay = r.status === 'received' && r.remaining > 0 && can(P.PAYMENTS_CREATE);
        return (
          <div onClick={(e) => e.stopPropagation()} className="flex justify-end">
            <Dropdown
              width="w-52"
              trigger={({ toggle }) => (
                <Button variant="ghost" size="icon-sm" onClick={toggle} aria-label={t('common:labels.actions')}>
                  <Ellipsis size={18} />
                </Button>
              )}
            >
              {({ close }) => (
                <>
                  <DropdownItem icon={Eye} onClick={() => navigate(`/purchases/orders/${r.id}`)}>
                    {t('common:actions.view')}
                  </DropdownItem>
                  <DropdownItem icon={Printer} onClick={() => navigate(`/purchases/orders/${r.id}?print=1`)}>
                    {t('common:actions.print')}
                  </DropdownItem>
                  {canEdit && (
                    <DropdownItem icon={Pencil} onClick={() => navigate(`/purchases/orders/${r.id}/edit`)}>
                      {t('common:actions.edit')}
                    </DropdownItem>
                  )}
                  {canReceive && (
                    <DropdownItem
                      icon={PackageCheck}
                      onClick={() => {
                        close();
                        setToReceive(r);
                      }}
                    >
                      {t('actions.receive')}
                    </DropdownItem>
                  )}
                  {canPay && (
                    <DropdownItem
                      icon={Wallet}
                      onClick={() => {
                        close();
                        setToPay(r);
                      }}
                    >
                      {t('actions.recordPayment')}
                    </DropdownItem>
                  )}
                  {canEdit && (
                    <>
                      <DropdownSeparator />
                      <DropdownItem
                        icon={CircleX}
                        danger
                        onClick={() => {
                          close();
                          setToCancel(r);
                        }}
                      >
                        {t('actions.cancelOrder')}
                      </DropdownItem>
                    </>
                  )}
                </>
              )}
            </Dropdown>
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title={t('list.title')}
        subtitle={t('list.subtitle')}
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={exportCsv} loading={exporting}>
              {t('common:actions.exportCsv')}
            </Button>
            {can(P.PURCHASES_CREATE) && (
              <LinkButton to="/purchases/orders/new" icon={Plus}>
                {t('list.new')}
              </LinkButton>
            )}
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t('summary.purchases')}
          icon={Truck}
          tone="brand"
          loading={loadingSummary}
          value={<Money value={summary?.total} decimals={0} />}
          hint={t('plural.orders', { count: summary?.activeCount ?? 0, n: formatNumber(summary?.activeCount ?? 0) })}
        />
        <StatCard
          label={t('summary.open')}
          icon={ClipboardList}
          tone="info"
          loading={loadingSummary}
          value={<Money value={summary?.openAmount} decimals={0} />}
          hint={t('summary.openHint', { orders: t('plural.orders', { count: summary?.openCount ?? 0, n: formatNumber(summary?.openCount ?? 0) }) })}
        />
        <StatCard
          label={t('summary.payable')}
          icon={Hourglass}
          tone="warning"
          loading={loadingSummary}
          value={<Money value={summary?.payable} decimals={0} />}
          hint={t('plural.orders', { count: summary?.payableCount ?? 0, n: formatNumber(summary?.payableCount ?? 0) })}
        />
        <StatCard
          label={t('summary.overdue')}
          icon={TriangleExclamationPoint}
          tone="danger"
          loading={loadingSummary}
          value={<Money value={summary?.overdueAmount} decimals={0} />}
          hint={t('plural.orders', { count: summary?.overdueCount ?? 0, n: formatNumber(summary?.overdueCount ?? 0) })}
          onClick={() => setParams({ paymentStatus: params.paymentStatus === 'overdue' ? '' : 'overdue' })}
          className={params.paymentStatus === 'overdue' ? 'ring-2 ring-red-500/40' : undefined}
        />
      </div>

      <Card>
        <div className="flex flex-col gap-3 border-b border-line p-4">
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={params.search ?? ''} onChange={(search) => setParams({ search })} placeholder={t('list.search')} />
            {canLookupSuppliers && (
              <Combobox
                className="w-full sm:w-60"
                value={params.supplierId ?? ''}
                onChange={(supplierId) => setParams({ supplierId: supplierId ?? '' })}
                options={supplierOptions}
                loading={loadingSuppliers}
                clearable
                placeholder={t('list.allSuppliers')}
              />
            )}
            <Select
              className="w-full sm:w-48"
              value={params.paymentStatus ?? ''}
              onChange={(e) => setParams({ paymentStatus: e.target.value })}
              placeholder={t('list.allPaymentStatuses')}
              options={PAYMENT_STATUSES.map((s) => ({ value: s, label: t(`common:invoiceStatus.${s}`) }))}
            />
            <DateRangeFilter value={{ from: params.from, to: params.to, preset: params.preset }} onChange={({ from, to, preset }) => setParams({ from, to, preset })} />
            {activeFilters > 0 && (
              <Button variant="ghost" size="sm" onClick={resetParams}>
                {t('common:actions.clearFilters')}
              </Button>
            )}
          </div>
          <div className="-mx-1 overflow-x-auto px-1 pb-0.5 scrollbar-thin">
            <Segmented
              value={params.status ?? ''}
              onChange={(status) => setParams({ status })}
              options={STATUSES.map((s) => ({ value: s, label: s ? t(`common:poStatus.${s}`) : t('common:labels.all') }))}
            />
          </div>
        </div>

        <DataTable
          columns={columns}
          rows={data?.data}
          loading={isLoading}
          error={error}
          onRetry={refetch}
          sort={{ sort: params.sort, order: params.order }}
          onSortChange={toggleSort}
          onRowClick={(r) => navigate(`/purchases/orders/${r.id}`)}
          meta={data?.meta}
          onPageChange={(page) => setParams({ page })}
          onPageSizeChange={(pageSize) => setParams({ pageSize })}
          className={isFetching && !isLoading ? 'opacity-70 transition-opacity' : ''}
          emptyState={
            activeFilters === 0 ? (
              <EmptyState
                icon={Truck}
                title={t('list.empty')}
                description={t('list.emptyHint')}
                action={
                  can(P.PURCHASES_CREATE) && (
                    <LinkButton to="/purchases/orders/new" icon={Plus}>
                      {t('list.new')}
                    </LinkButton>
                  )
                }
              />
            ) : undefined
          }
        />
      </Card>

      <RecordPaymentModal open={!!toPay} onClose={() => setToPay(null)} invoice={payInvoice} />
      <ReceiveOrderModal open={!!toReceive} orderId={toReceive?.id} onClose={() => setToReceive(null)} />
      <CancelReasonModal
        open={!!toCancel}
        onClose={() => setToCancel(null)}
        loading={cancel.isPending}
        title={t('cancel.title', { number: toCancel?.number ?? '' })}
        description={localizedName(toCancel?.supplier, lang)}
        warning={t('cancel.warning')}
        confirmLabel={t('actions.cancelOrder')}
        onConfirm={(reason) =>
          cancel.mutate(
            { id: toCancel.id, reason },
            {
              onSuccess: () => {
                toast.success(t('cancel.done', { number: toCancel.number }));
                setToCancel(null);
              },
            },
          )
        }
      />
    </div>
  );
}
