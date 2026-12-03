import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Download, Wallet, ArrowDownLeft, ArrowUpRight, AlarmClock, Scale, FileText } from 'lucide-react';
import { PERMISSIONS as P } from '@/config/permissions';
import { useAuth } from '@/contexts/AuthContext';
import { invoicesService } from '@/api/services';
import { useListParams } from '@/hooks/useListParams';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { Button, Card, DataTable, DateRangeFilter, EmptyState, Money, PageHeader, SearchInput, Segmented, Select, StatCard, StatusBadge } from '@/components/ui';
import { formatDate, formatNumber } from '@/lib/format';
import { cn, downloadCsv, localizedName } from '@/lib/utils';
import { invoiceHooks, INVOICE_STATUSES } from './hooks';
import { InvoiceLink, InvoiceTypeBadge, PartyLink, invoicePath, useCanOpenInvoice } from './components';
import { RecordPaymentModal } from './RecordPaymentModal';

export default function InvoicesPage() {
  const { t, i18n } = useTranslation('finance');
  const lang = i18n.language;
  useDocumentTitle(t('invoices.title'));
  const navigate = useNavigate();
  const { can } = useAuth();
  const canPay = can(P.PAYMENTS_CREATE);
  const canOpen = useCanOpenInvoice();

  const { params, setParams, toggleSort, resetParams, activeFilters } = useListParams({ pageSize: 15, sort: 'date', order: 'desc' });
  const { data, isLoading, isFetching, error, refetch } = invoiceHooks.useList(params);
  const summary = data?.meta?.summary;
  const [paying, setPaying] = useState(null); // null | invoice row | {} (pick an invoice)

  const exportCsv = async () => {
    const res = await invoicesService.list({ ...params, page: 1, pageSize: 'all' });
    downloadCsv('invoices', [
      { header: t('common:labels.number'), value: (r) => r.number },
      { header: t('common:labels.type'), value: (r) => t(`invoices.typeBadge.${r.type}`) },
      { header: t('invoices.party'), value: (r) => localizedName(r.party, lang) },
      { header: t('common:labels.date'), value: (r) => formatDate(r.date) },
      { header: t('common:labels.dueDate'), value: (r) => (r.dueDate ? formatDate(r.dueDate) : '') },
      { header: t('common:labels.total'), value: (r) => r.total },
      { header: t('common:labels.paid'), value: (r) => r.paid },
      { header: t('common:labels.remaining'), value: (r) => r.remaining },
      { header: t('common:labels.status'), value: (r) => t(`common:invoiceStatus.${r.status}`) },
    ], res.data);
  };

  const columns = [
    {
      key: 'number',
      header: t('common:labels.number'),
      sortable: true,
      cell: (r) => <InvoiceLink type={r.type} id={r.id} number={r.number} />,
    },
    { key: 'type', header: t('common:labels.type'), cell: (r) => <InvoiceTypeBadge type={r.type} /> },
    {
      key: 'party',
      header: t('invoices.party'),
      cell: (r) => (
        <div className="min-w-0">
          <PartyLink partyType={r.partyType} party={r.party} className="block max-w-56 truncate" />
          <div className="text-xs text-muted">{t(`common:partyTypes.${r.partyType}`)}</div>
        </div>
      ),
    },
    { key: 'date', header: t('common:labels.date'), sortable: true, cell: (r) => <span className="whitespace-nowrap text-muted">{formatDate(r.date)}</span> },
    {
      key: 'dueDate',
      header: t('common:labels.dueDate'),
      sortable: true,
      cell: (r) => (
        <span className={cn('whitespace-nowrap', r.status === 'overdue' ? 'font-medium text-red-600 dark:text-red-400' : 'text-muted')}>{r.dueDate ? formatDate(r.dueDate) : '-'}</span>
      ),
    },
    { key: 'total', header: t('common:labels.total'), sortable: true, align: 'end', cell: (r) => <Money value={r.total} className="font-medium" /> },
    { key: 'paid', header: t('common:labels.paid'), sortable: true, align: 'end', cell: (r) => <Money value={r.paid} className="text-muted" /> },
    {
      key: 'remaining',
      header: t('common:labels.remaining'),
      sortable: true,
      align: 'end',
      cell: (r) => (
        <Money
          value={r.remaining}
          className={r.remaining > 0 ? (r.status === 'overdue' ? 'font-semibold text-red-600 dark:text-red-400' : 'font-semibold text-fg') : 'text-subtle'}
        />
      ),
    },
    { key: 'status', header: t('common:labels.status'), cell: (r) => <StatusBadge type="invoice" status={r.status} /> },
    canPay && {
      key: 'actions',
      header: '',
      align: 'end',
      cell: (r) =>
        r.remaining > 0 && r.status !== 'cancelled' ? (
          <Button
            size="xs"
            variant="soft"
            icon={Wallet}
            onClick={(e) => {
              e.stopPropagation();
              setPaying(r);
            }}
          >
            {t('invoices.recordPayment')}
          </Button>
        ) : null,
    },
  ].filter(Boolean);

  const type = params.type ?? '';
  const payingInvoice = paying?.id
    ? { type: paying.type, id: paying.id, number: paying.number, remaining: paying.remaining, partyName: localizedName(paying.party, lang) }
    : undefined;

  return (
    <div>
      <PageHeader
        title={t('invoices.title')}
        subtitle={t('invoices.subtitle')}
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={exportCsv}>
              {t('common:actions.exportCsv')}
            </Button>
            {canPay && (
              <Button icon={Wallet} onClick={() => setPaying({})}>
                {t('invoices.recordPayment')}
              </Button>
            )}
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t('invoices.summary.receivable')}
          icon={ArrowDownLeft}
          tone="success"
          loading={isLoading}
          value={<Money value={summary?.receivable} decimals={0} />}
          hint={t('invoices.summary.receivableHint')}
          onClick={() => setParams({ type: 'sale', status: '' })}
        />
        <StatCard
          label={t('invoices.summary.payable')}
          icon={ArrowUpRight}
          tone="danger"
          loading={isLoading}
          value={<Money value={summary?.payable} decimals={0} />}
          hint={t('invoices.summary.payableHint')}
          onClick={() => setParams({ type: 'purchase', status: '' })}
        />
        <StatCard
          label={t('invoices.summary.net')}
          icon={Scale}
          tone="purple"
          loading={isLoading}
          value={<Money value={(summary?.receivable ?? 0) - (summary?.payable ?? 0)} decimals={0} tone="auto" />}
          hint={t('invoices.summary.netHint')}
        />
        <StatCard
          label={t('invoices.summary.overdue')}
          icon={AlarmClock}
          tone={summary?.overdueCount ? 'warning' : 'teal'}
          loading={isLoading}
          value={<span className="num">{formatNumber(summary?.overdueCount ?? 0)}</span>}
          hint={t('invoices.summary.overdueHint')}
          onClick={() => setParams({ status: 'overdue' })}
        />
      </div>

      <Card>
        <div className="flex flex-col gap-3 p-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <SearchInput value={params.search ?? ''} onChange={(search) => setParams({ search })} placeholder={t('invoices.search')} />
            <Select
              className="w-44"
              value={params.status ?? ''}
              onChange={(e) => setParams({ status: e.target.value })}
              placeholder={t('invoices.allStatuses')}
              options={INVOICE_STATUSES.map((s) => ({ value: s, label: t(`common:invoiceStatus.${s}`) }))}
            />
            <DateRangeFilter value={{ from: params.from, to: params.to, preset: params.preset }} onChange={({ from, to, preset }) => setParams({ from, to, preset })} />
            {activeFilters > 0 && (
              <Button variant="ghost" size="sm" onClick={resetParams}>
                {t('common:actions.clearFilters')}
              </Button>
            )}
          </div>
          <Segmented
            value={type}
            onChange={(value) => setParams({ type: value })}
            options={[
              { value: '', label: t('invoices.type.all') },
              { value: 'sale', label: t('invoices.type.sale') },
              { value: 'purchase', label: t('invoices.type.purchase') },
            ]}
          />
        </div>
        <DataTable
          columns={columns}
          rows={data?.data}
          rowKey={(r) => r.key ?? `${r.type}-${r.id}`}
          loading={isLoading}
          error={error}
          onRetry={refetch}
          sort={{ sort: params.sort, order: params.order }}
          onSortChange={toggleSort}
          onRowClick={(r) => canOpen(r.type) && navigate(invoicePath(r.type, r.id))}
          meta={data?.meta}
          onPageChange={(page) => setParams({ page })}
          onPageSizeChange={(pageSize) => setParams({ pageSize })}
          className={isFetching && !isLoading ? 'opacity-70 transition-opacity' : ''}
          emptyState={activeFilters === 0 ? <EmptyState icon={FileText} title={t('invoices.empty')} description={t('invoices.emptyHint')} /> : undefined}
        />
      </Card>

      <RecordPaymentModal
        open={!!paying}
        onClose={() => setPaying(null)}
        invoice={payingInvoice}
        defaultType={type === 'purchase' ? 'purchase' : 'sale'}
      />
    </div>
  );
}
