import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Truck, ClipboardList, Wallet, HandCoins, ChartColumn, Building } from 'lucide-react';
import { Card, CardHeader, DataTable, DateRangeFilter, Money, Segmented, StatCard } from '@/components/ui';
import { BarSeriesChart, ChartCard, ChartLegend, TooltipRow, useChartColors } from '@/components/charts';
import { downloadCsv, localizedName } from '@/lib/utils';
import { formatCompact, formatNumber } from '@/lib/format';
import { ReportFrame, ShareCell, SummaryGrid, formatRange, rangeDays, rangeSuffix, useClientTable, usePrintMode, useRangeState, useReport } from '../shared';

export default function PurchasesReportTab() {
  const { t, i18n } = useTranslation('reports');
  const lang = i18n.language;
  const colors = useChartColors();
  const { printing, print } = usePrintMode();

  const [range, setRange] = useRangeState('last12Months');
  const [groupBy, setGroupBy] = useState('month');

  const { data, isLoading, isFetching, error, refetch } = useReport('purchases', { from: range.from, to: range.to, groupBy });
  const loading = isLoading;
  const s = data?.summary;
  const period = formatRange(data?.range ?? range);
  const suffix = rangeSuffix(data?.range ?? range);

  const onRangeChange = (next) => {
    setRange(next);
    const days = rangeDays(next.from, next.to);
    if (days > 92) setGroupBy('month');
    else if (days && days <= 31) setGroupBy('day');
  };

  const series = data?.series ?? [];
  const totals = series.reduce((acc, r) => ({ total: acc.total + r.total, orders: acc.orders + r.orders }), { total: 0, orders: 0 });
  const chartSeries = [{ key: 'total', label: t('purchases.total'), color: colors.metric('cost') }];

  const accessors = useMemo(() => ({ supplier: (r) => localizedName(r.supplier, lang) }), [lang]);
  const table = useClientTable(data?.bySupplier, { pageSize: 10, sort: 'total', order: 'desc', accessors, showAll: printing });

  const exports = [
    {
      key: 'series',
      label: t('purchases.export.series'),
      run: () =>
        downloadCsv(`purchases-by-period_${suffix}`, [
          { header: t('common:labels.period'), value: (r) => r.period },
          { header: t('purchases.total'), value: (r) => r.total },
          { header: t('purchases.orders'), value: (r) => r.orders },
        ], series),
    },
    {
      key: 'suppliers',
      label: t('purchases.export.suppliers'),
      run: () =>
        downloadCsv(`purchases-by-supplier_${suffix}`, [
          { header: t('common:labels.supplier'), value: (r) => localizedName(r.supplier, lang) },
          { header: t('purchases.orders'), value: (r) => r.orders },
          { header: t('purchases.total'), value: (r) => r.total },
          { header: t('common:labels.paid'), value: (r) => r.paid },
          { header: t('common:labels.balance'), value: (r) => r.balance },
        ], table.allRows),
    },
  ];

  const filters = (
    <>
      <DateRangeFilter value={range} onChange={onRangeChange} allowEmpty={false} />
      <Segmented
        value={groupBy}
        onChange={setGroupBy}
        options={[
          { value: 'day', label: t('common.groupBy.day') },
          { value: 'month', label: t('common.groupBy.month') },
        ]}
      />
    </>
  );

  const columns = [
    {
      key: 'supplier',
      header: t('common:labels.supplier'),
      sortable: true,
      cell: (r) => <span className="block max-w-64 truncate font-medium text-fg">{localizedName(r.supplier, lang) || '-'}</span>,
    },
    { key: 'orders', header: t('purchases.orders'), sortable: true, align: 'end', cell: (r) => <span className="num">{formatNumber(r.orders)}</span> },
    { key: 'total', header: t('purchases.total'), sortable: true, align: 'end', cell: (r) => <Money value={r.total} className="font-semibold" /> },
    { key: 'paid', header: t('common:labels.paid'), sortable: true, align: 'end', cell: (r) => <Money value={r.paid} className="text-muted" /> },
    {
      key: 'balance',
      header: t('common:labels.balance'),
      sortable: true,
      align: 'end',
      cell: (r) => <Money value={r.balance} className={r.balance > 0 ? 'font-semibold text-amber-600 dark:text-amber-400' : 'text-muted'} />,
    },
    { key: 'share', header: t('common.share'), align: 'end', cell: (r) => <ShareCell value={r.total} total={s?.total} color={colors.metric('cost')} /> },
  ];

  return (
    <ReportFrame
      title={t('purchases.title')}
      subtitle={t('common.period', { period })}
      filters={filters}
      exports={exports}
      onPrint={print}
      busy={loading}
      error={error && !data ? error : null}
      onRetry={refetch}
    >
      <div className={isFetching && !loading ? 'space-y-6 opacity-70 transition-opacity' : 'space-y-6'}>
        <SummaryGrid>
          <StatCard label={t('purchases.summary.total')} value={<Money value={s?.total} decimals={0} />} icon={Truck} tone="brand" loading={loading} />
          <StatCard
            label={t('purchases.summary.orders')}
            value={<span className="num">{formatNumber(s?.orders)}</span>}
            icon={ClipboardList}
            tone="purple"
            hint={t('purchases.summary.ordersHint', { received: formatNumber(s?.received), pending: formatNumber(s?.pending) })}
            loading={loading}
          />
          <StatCard label={t('purchases.summary.paid')} value={<Money value={s?.paid} decimals={0} />} icon={Wallet} tone="success" hint={t('purchases.summary.paidHint')} loading={loading} />
          <StatCard
            label={t('purchases.summary.outstanding')}
            value={<Money value={s?.outstanding} decimals={0} />}
            icon={HandCoins}
            tone={s?.overdue ? 'danger' : 'warning'}
            hint={s?.overdue ? t('purchases.summary.overdue', { count: formatNumber(s.overdue) }) : t('purchases.summary.noOverdue')}
            loading={loading}
          />
        </SummaryGrid>

        <ChartCard
          title={t('purchases.chart')}
          subtitle={period}
          icon={ChartColumn}
          loading={loading}
          empty={!loading && totals.total === 0}
          emptyTitle={t('common.noData')}
          emptyDescription={t('common.noDataHint')}
          height={300}
          legend={
            <ChartLegend
              items={[
                { ...chartSeries[0], value: formatCompact(totals.total, { money: true }) },
                { key: 'orders', label: t('purchases.orders'), value: formatNumber(totals.orders) },
              ]}
            />
          }
        >
          <BarSeriesChart
            data={series}
            series={chartSeries}
            height={300}
            maxBarSize={36}
            tooltipFooter={(payload) => <TooltipRow label={t('purchases.orders')} value={formatNumber(payload[0]?.payload?.orders)} />}
          />
        </ChartCard>

        <Card className="min-w-0">
          <CardHeader title={t('purchases.bySupplier')} subtitle={t('purchases.bySupplierSubtitle')} icon={Building} />
          <DataTable
            dense
            columns={columns}
            rows={table.rows}
            rowKey={(r) => r.supplier?.id ?? localizedName(r.supplier, lang)}
            loading={loading}
            sort={table.sort}
            onSortChange={table.onSortChange}
            meta={table.meta}
            onPageChange={table.onPageChange}
            onPageSizeChange={table.onPageSizeChange}
          />
        </Card>
      </div>
    </ReportFrame>
  );
}
