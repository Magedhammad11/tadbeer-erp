import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Plus, ArrowDownLeft, ArrowUpRight, Scale, Hash, Wallet } from 'lucide-react';
import { PERMISSIONS as P } from '@/config/permissions';
import { useAuth } from '@/contexts/AuthContext';
import { paymentsService } from '@/api/services';
import { useListParams } from '@/hooks/useListParams';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { Button, Card, DataTable, DateRangeFilter, EmptyState, Money, PageHeader, SearchInput, Segmented, Select, StatCard } from '@/components/ui';
import { formatDate, formatNumber } from '@/lib/format';
import { downloadCsv, localizedName } from '@/lib/utils';
import { round2 } from '@/lib/invoice-math';
import { useQuickCreateParam } from '@/features/partners/hooks';
import { paymentHooks, PAYMENT_METHODS } from './hooks';
import { InvoiceLink, PartyLink, PaymentAmount, PaymentMethod, PaymentTypeBadge } from './components';
import { RecordPaymentModal } from './RecordPaymentModal';
import { PaymentVoucherModal } from './PaymentVoucherModal';

export default function PaymentsPage() {
  const { t, i18n } = useTranslation('finance');
  const lang = i18n.language;
  useDocumentTitle(t('payments.title'));
  const { can } = useAuth();
  const canCreate = can(P.PAYMENTS_CREATE);

  const { params, setParams, toggleSort, resetParams, activeFilters } = useListParams({ pageSize: 15, sort: 'date', order: 'desc' });
  const { new: _new, ...listParams } = params;
  const { data, isLoading, isFetching, error, refetch } = paymentHooks.useList(listParams);
  const summary = data?.meta?.summary;
  const net = round2((summary?.received ?? 0) - (summary?.paid ?? 0));

  const [recordOpen, setRecordOpen] = useState(false);
  const [voucher, setVoucher] = useState(null);

  useQuickCreateParam(() => {
    if (canCreate) setRecordOpen(true);
  });

  const exportCsv = async () => {
    const res = await paymentsService.list({ ...listParams, page: 1, pageSize: 'all' });
    downloadCsv('payments', [
      { header: t('common:labels.number'), value: (r) => r.number },
      { header: t('common:labels.date'), value: (r) => formatDate(r.date) },
      { header: t('common:labels.type'), value: (r) => t(`common:paymentTypes.${r.type}`) },
      { header: t('payments.party'), value: (r) => localizedName(r.party, lang) },
      { header: t('common:labels.invoice'), value: (r) => r.invoiceNumber },
      { header: t('common:labels.method'), value: (r) => t(`common:paymentMethods.${r.method}`) },
      { header: t('common:labels.reference'), value: (r) => r.reference },
      { header: t('common:labels.amount'), value: (r) => (r.type === 'receipt' ? r.amount : -r.amount) },
      { header: t('common:labels.createdBy'), value: (r) => localizedName(r.createdByUser, lang) },
    ], res.data);
  };

  const columns = [
    { key: 'number', header: t('common:labels.number'), sortable: true, cell: (r) => <span className="num font-medium text-fg">{r.number}</span> },
    { key: 'date', header: t('common:labels.date'), sortable: true, cell: (r) => <span className="whitespace-nowrap text-muted">{formatDate(r.date)}</span> },
    { key: 'type', header: t('common:labels.type'), cell: (r) => <PaymentTypeBadge type={r.type} /> },
    {
      key: 'party',
      header: t('payments.party'),
      cell: (r) => (
        <div className="min-w-0">
          <PartyLink partyType={r.partyType} party={r.party} className="block max-w-56 truncate" />
          <div className="text-xs text-muted">{t(`common:partyTypes.${r.partyType}`)}</div>
        </div>
      ),
    },
    { key: 'invoiceNumber', header: t('common:labels.invoice'), sortable: true, cell: (r) => <InvoiceLink type={r.invoiceType} id={r.invoiceId} number={r.invoiceNumber} /> },
    { key: 'method', header: t('common:labels.method'), cell: (r) => <PaymentMethod method={r.method} className="text-muted" /> },
    {
      key: 'reference',
      header: t('common:labels.reference'),
      cell: (r) => (r.reference ? <span className="num text-muted">{r.reference}</span> : <span className="text-subtle">-</span>),
    },
    { key: 'amount', header: t('common:labels.amount'), sortable: true, align: 'end', cell: (r) => <PaymentAmount type={r.type} value={r.amount} /> },
    { key: 'createdBy', header: t('common:labels.createdBy'), cell: (r) => <span className="whitespace-nowrap text-muted">{localizedName(r.createdByUser, lang) || '-'}</span> },
  ];

  const type = params.type ?? '';

  return (
    <div>
      <PageHeader
        title={t('payments.title')}
        subtitle={t('payments.subtitle')}
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={exportCsv}>
              {t('common:actions.exportCsv')}
            </Button>
            {canCreate && (
              <Button icon={Plus} onClick={() => setRecordOpen(true)}>
                {t('payments.add')}
              </Button>
            )}
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t('payments.summary.received')}
          icon={ArrowDownLeft}
          tone="success"
          loading={isLoading}
          value={<Money value={summary?.received} decimals={0} />}
          hint={t('payments.summary.receivedHint')}
          onClick={() => setParams({ type: 'receipt' })}
        />
        <StatCard
          label={t('payments.summary.paid')}
          icon={ArrowUpRight}
          tone="danger"
          loading={isLoading}
          value={<Money value={summary?.paid} decimals={0} />}
          hint={t('payments.summary.paidHint')}
          onClick={() => setParams({ type: 'disbursement' })}
        />
        <StatCard
          label={t('payments.summary.net')}
          icon={Scale}
          tone={net < 0 ? 'warning' : 'brand'}
          loading={isLoading}
          value={<Money value={net} decimals={0} tone="auto" />}
          hint={t('payments.summary.netHint')}
        />
        <StatCard
          label={t('payments.summary.count')}
          icon={Hash}
          tone="purple"
          loading={isLoading}
          value={<span className="num">{formatNumber(data?.meta?.total ?? 0)}</span>}
          hint={activeFilters > 0 ? t('payments.summary.countFiltered') : t('payments.summary.countHint')}
        />
      </div>

      <Card>
        <div className="flex flex-col gap-3 p-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <SearchInput value={params.search ?? ''} onChange={(search) => setParams({ search })} placeholder={t('payments.search')} />
            <Select
              className="w-44"
              value={params.method ?? ''}
              onChange={(e) => setParams({ method: e.target.value })}
              placeholder={t('payments.allMethods')}
              options={PAYMENT_METHODS.map((m) => ({ value: m, label: t(`common:paymentMethods.${m}`) }))}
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
              { value: '', label: t('payments.type.all') },
              { value: 'receipt', label: t('payments.type.receipt'), icon: ArrowDownLeft },
              { value: 'disbursement', label: t('payments.type.disbursement'), icon: ArrowUpRight },
            ]}
          />
        </div>
        <DataTable
          columns={columns}
          rows={data?.data}
          loading={isLoading}
          error={error}
          onRetry={refetch}
          sort={{ sort: params.sort, order: params.order }}
          onSortChange={toggleSort}
          onRowClick={setVoucher}
          meta={data?.meta}
          onPageChange={(page) => setParams({ page })}
          onPageSizeChange={(pageSize) => setParams({ pageSize })}
          className={isFetching && !isLoading ? 'opacity-70 transition-opacity' : ''}
          emptyState={
            activeFilters === 0 ? (
              <EmptyState
                icon={Wallet}
                title={t('payments.empty')}
                description={t('payments.emptyHint')}
                action={
                  canCreate && (
                    <Button icon={Plus} onClick={() => setRecordOpen(true)}>
                      {t('payments.add')}
                    </Button>
                  )
                }
              />
            ) : undefined
          }
        />
      </Card>

      <RecordPaymentModal
        open={recordOpen}
        onClose={() => setRecordOpen(false)}
        defaultType={type === 'disbursement' ? 'purchase' : 'sale'}
        onSuccess={(payment) => setVoucher(payment)}
      />
      <PaymentVoucherModal open={!!voucher} payment={voucher} onClose={() => setVoucher(null)} />
    </div>
  );
}
