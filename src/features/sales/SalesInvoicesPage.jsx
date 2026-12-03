import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Plus, Download, Eye, Printer, Wallet, CircleX, Ellipsis, ReceiptText, HandCoins, Hourglass, TriangleExclamationPoint, Monitor } from 'lucide-react';
import { PERMISSIONS as P } from '@/config/permissions';
import { useAuth } from '@/contexts/AuthContext';
import { salesInvoicesService } from '@/api/services';
import { useListParams } from '@/hooks/useListParams';
import { useCustomersLookup } from '@/hooks/useLookups';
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
import { formatDate, formatNumber } from '@/lib/format';
import { cn, downloadCsv, localizedName } from '@/lib/utils';
import { useCancelSalesInvoice, useSalesInvoices, useSalesSummary } from './hooks';
import { filterParams, toApiParams } from './utils';
import { SourceBadge } from './components/SourceBadge';
import { CancelReasonModal } from './components/CancelReasonModal';

const STATUSES = ['', 'paid', 'partial', 'unpaid', 'overdue', 'cancelled'];
const SOURCES = ['backoffice', 'pos'];

export default function SalesInvoicesPage() {
  const { t, i18n } = useTranslation('sales');
  const lang = i18n.language;
  useDocumentTitle(t('list.title'));
  const navigate = useNavigate();
  const { can } = useAuth();

  const { params, setParams, toggleSort, resetParams, activeFilters } = useListParams({ pageSize: 10, sort: 'date', order: 'desc' });
  const apiParams = toApiParams(params);
  const filters = filterParams(params);
  const { data, isLoading, isFetching, error, refetch } = useSalesInvoices(apiParams);
  const { data: summary, isLoading: loadingSummary } = useSalesSummary(filters);
  const canLookupCustomers = can([P.CUSTOMERS_VIEW, P.SALES_CREATE, P.PAYMENTS_VIEW, P.POS_ACCESS]);
  const { options: customerOptions, isLoading: loadingCustomers } = useCustomersLookup({ enabled: canLookupCustomers });
  const cancel = useCancelSalesInvoice();

  const [toPay, setToPay] = useState(null);
  const [toCancel, setToCancel] = useState(null);
  const [exporting, setExporting] = useState(false);

  // stable object: RecordPaymentModal resets its form whenever `invoice` changes identity
  const payInvoice = useMemo(
    () => (toPay ? { type: 'sale', id: toPay.id, number: toPay.number, remaining: toPay.remaining, partyName: localizedName(toPay.customer, lang) } : null),
    [toPay, lang],
  );

  const exportCsv = async () => {
    setExporting(true);
    try {
      const all = await salesInvoicesService.list({ ...apiParams, page: 1, pageSize: 'all' });
      downloadCsv(
        'sales-invoices',
        [
          { header: t('list.columns.number'), value: (r) => r.number },
          { header: t('common:labels.date'), value: (r) => formatDate(r.date) },
          { header: t('common:labels.dueDate'), value: (r) => formatDate(r.dueDate) },
          { header: t('common:labels.customer'), value: (r) => localizedName(r.customer, lang) },
          { header: t('list.columns.source'), value: (r) => t(`common:sources.${r.source}`) },
          { header: t('common:labels.itemsCount'), value: (r) => r.itemsCount },
          { header: t('common:labels.subtotal'), value: (r) => r.subtotal },
          { header: t('common:labels.discount'), value: (r) => r.discount },
          { header: t('common:labels.tax'), value: (r) => r.tax },
          { header: t('common:labels.total'), value: (r) => r.total },
          { header: t('common:labels.paid'), value: (r) => r.paid },
          { header: t('common:labels.remaining'), value: (r) => r.remaining },
          { header: t('common:labels.status'), value: (r) => t(`common:invoiceStatus.${r.status}`) },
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
          <div className="text-xs text-muted">{t('plural.units', { count: r.itemsCount, n: formatNumber(r.itemsCount) })}</div>
        </div>
      ),
    },
    {
      key: 'date',
      header: t('common:labels.date'),
      sortable: true,
      cell: (r) => (
        <div>
          <div className="text-fg">{formatDate(r.date)}</div>
          {r.status !== 'paid' && r.status !== 'cancelled' && r.source !== 'pos' && (
            <div className={cn('text-xs', r.status === 'overdue' ? 'text-red-600' : 'text-muted')}>
              {t('list.due', { date: formatDate(r.dueDate) })}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'customer',
      header: t('common:labels.customer'),
      cell: (r) => (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="max-w-56 truncate font-medium text-fg">{localizedName(r.customer, lang)}</span>
            {r.customer?.isWalkIn && <Badge tone="gray">{t('list.walkIn')}</Badge>}
          </div>
          {r.customer?.phone && (
            <div className="text-xs text-muted">
              <span className="num">{r.customer.phone}</span>
            </div>
          )}
        </div>
      ),
    },
    { key: 'source', header: t('list.columns.source'), cell: (r) => <SourceBadge source={r.source} /> },
    { key: 'total', header: t('common:labels.total'), sortable: true, align: 'end', cell: (r) => <Money value={r.total} className="font-semibold" /> },
    { key: 'paid', header: t('common:labels.paid'), sortable: true, align: 'end', cell: (r) => <Money value={r.paid} className={r.paid > 0 ? 'text-emerald-600' : 'text-subtle'} /> },
    {
      key: 'remaining',
      header: t('common:labels.remaining'),
      sortable: true,
      align: 'end',
      cell: (r) =>
        r.remaining > 0 ? <Money value={r.remaining} className={cn('font-medium', r.status === 'overdue' ? 'text-red-600' : 'text-amber-600')} /> : <span className="text-subtle">-</span>,
    },
    { key: 'status', header: t('common:labels.status'), cell: (r) => <StatusBadge type="invoice" status={r.status} /> },
    {
      key: 'actions',
      header: '',
      align: 'end',
      cell: (r) => {
        const canPay = r.status !== 'cancelled' && r.remaining > 0 && can(P.PAYMENTS_CREATE);
        const canCancel = r.status !== 'cancelled' && r.paid === 0 && can(P.SALES_CANCEL);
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
                  <DropdownItem icon={Eye} onClick={() => navigate(`/sales/invoices/${r.id}`)}>
                    {t('common:actions.view')}
                  </DropdownItem>
                  <DropdownItem icon={Printer} onClick={() => navigate(`/sales/invoices/${r.id}?print=1`)}>
                    {t('common:actions.print')}
                  </DropdownItem>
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
                  {canCancel && (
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
                        {t('actions.cancelInvoice')}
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
            {can(P.POS_ACCESS) && (
              <LinkButton to="/pos" variant="secondary" icon={Monitor}>
                {t('list.openPos')}
              </LinkButton>
            )}
            {can(P.SALES_CREATE) && (
              <LinkButton to="/sales/invoices/new" icon={Plus}>
                {t('list.new')}
              </LinkButton>
            )}
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t('summary.sales')}
          icon={ReceiptText}
          tone="brand"
          loading={loadingSummary}
          value={<Money value={summary?.total} decimals={0} />}
          hint={t('plural.invoices', { count: summary?.activeCount ?? 0, n: formatNumber(summary?.activeCount ?? 0) })}
        />
        <StatCard
          label={t('summary.collected')}
          icon={HandCoins}
          tone="success"
          loading={loadingSummary}
          value={<Money value={summary?.paid} decimals={0} />}
          hint={summary?.total > 0 ? t('summary.collectedRate', { rate: Math.round((summary.paid / summary.total) * 100) }) : undefined}
        />
        <StatCard
          label={t('summary.outstanding')}
          icon={Hourglass}
          tone="warning"
          loading={loadingSummary}
          value={<Money value={summary?.remaining} decimals={0} />}
          hint={t('summary.outstandingHint')}
        />
        <StatCard
          label={t('summary.overdue')}
          icon={TriangleExclamationPoint}
          tone="danger"
          loading={loadingSummary}
          value={<Money value={summary?.overdueAmount} decimals={0} />}
          hint={t('plural.invoices', { count: summary?.overdueCount ?? 0, n: formatNumber(summary?.overdueCount ?? 0) })}
          onClick={() => setParams({ status: params.status === 'overdue' ? '' : 'overdue' })}
          className={params.status === 'overdue' ? 'ring-2 ring-red-500/40' : undefined}
        />
      </div>

      <Card>
        <div className="flex flex-col gap-3 border-b border-line p-4">
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={params.search ?? ''} onChange={(search) => setParams({ search })} placeholder={t('list.search')} />
            {canLookupCustomers && (
              <Combobox
                className="w-full sm:w-60"
                value={params.customerId ?? ''}
                onChange={(customerId) => setParams({ customerId: customerId ?? '' })}
                options={customerOptions}
                loading={loadingCustomers}
                clearable
                placeholder={t('list.allCustomers')}
              />
            )}
            <Select
              className="w-full sm:w-44"
              value={params.source ?? ''}
              onChange={(e) => setParams({ source: e.target.value })}
              placeholder={t('list.allSources')}
              options={SOURCES.map((s) => ({ value: s, label: t(`common:sources.${s}`) }))}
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
              options={STATUSES.map((s) => ({ value: s, label: s ? t(`common:invoiceStatus.${s}`) : t('common:labels.all') }))}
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
          onRowClick={(r) => navigate(`/sales/invoices/${r.id}`)}
          meta={data?.meta}
          onPageChange={(page) => setParams({ page })}
          onPageSizeChange={(pageSize) => setParams({ pageSize })}
          className={isFetching && !isLoading ? 'opacity-70 transition-opacity' : ''}
          emptyState={
            activeFilters === 0 ? (
              <EmptyState
                icon={ReceiptText}
                title={t('list.empty')}
                description={t('list.emptyHint')}
                action={
                  can(P.SALES_CREATE) && (
                    <LinkButton to="/sales/invoices/new" icon={Plus}>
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
      <CancelReasonModal
        open={!!toCancel}
        onClose={() => setToCancel(null)}
        loading={cancel.isPending}
        title={t('cancel.invoiceTitle', { number: toCancel?.number ?? '' })}
        description={localizedName(toCancel?.customer, lang)}
        warning={t('cancel.invoiceWarning')}
        confirmLabel={t('actions.cancelInvoice')}
        onConfirm={(reason) =>
          cancel.mutate(
            { id: toCancel.id, reason },
            {
              onSuccess: (inv) => {
                toast.success(t('cancel.invoiceDone', { number: inv?.number ?? toCancel.number }));
                setToCancel(null);
              },
            },
          )
        }
      />
    </div>
  );
}
