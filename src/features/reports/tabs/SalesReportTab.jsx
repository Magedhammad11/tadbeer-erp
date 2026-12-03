import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Wallet, TrendingUp, FileText, Receipt, Package, Store, Landmark, Tag, ChartArea, ChartBar, ChartPie, Trophy, Users } from 'lucide-react';
import { Avatar, Card, CardHeader, DataTable, DateRangeFilter, Money, Segmented, Select, StatCard } from '@/components/ui';
import { AreaTrendChart, BarSeriesChart, ChartCard, ChartLegend, DonutChart, HBarChart, TooltipRow, PAYMENT_METHOD_ORDER, useChartColors } from '@/components/charts';
import { useWarehouses } from '@/hooks/useLookups';
import { downloadCsv, localizedName } from '@/lib/utils';
import { formatCompact, formatMoney, formatNumber, formatPercent } from '@/lib/format';
import { ReportFrame, ShareCell, SummaryGrid, formatRange, rangeDays, rangeSuffix, useRangeState, usePrintMode, useReport } from '../shared';

const SOURCES = ['pos', 'backoffice'];
const pct = (part, whole) => (whole ? (part / whole) * 100 : 0);

export default function SalesReportTab() {
  const { t, i18n } = useTranslation('reports');
  const lang = i18n.language;
  const colors = useChartColors();
  const { print } = usePrintMode();
  const { options: warehouseOptions } = useWarehouses();

  const [range, setRange] = useRangeState('last30');
  const [groupBy, setGroupBy] = useState('day');
  const [warehouseId, setWarehouseId] = useState('');
  const [source, setSource] = useState('');
  const [metric, setMetric] = useState('money');

  const { data, isLoading, isFetching, error, refetch } = useReport('sales', { from: range.from, to: range.to, groupBy, warehouseId, source });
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

  // ---- derived rows
  const series = data?.series ?? [];
  const categoryRows = (data?.byCategory ?? []).map((c) => ({
    key: c.category?.id ?? 'none',
    label: c.category ? localizedName(c.category, lang) : t('common.uncategorized'),
    value: c.revenue,
    qty: c.qty,
  }));
  const methodRows = [...(data?.byPaymentMethod ?? [])]
    .sort((a, b) => PAYMENT_METHOD_ORDER.indexOf(a.method) - PAYMENT_METHOD_ORDER.indexOf(b.method))
    .map((m) => ({ key: m.method, label: t(`common:paymentMethods.${m.method}`, { defaultValue: m.method }), value: m.amount, color: colors.method(m.method) }));
  const productRows = (data?.topProducts ?? []).map((p, i) => ({ ...p, rank: i + 1 }));
  const userRows = data?.byUser ?? [];

  const moneySeries = [
    { key: 'revenue', label: t('sales.revenue'), color: colors.metric('revenue') },
    { key: 'profit', label: t('sales.profit'), color: colors.metric('profit') },
  ];
  const countSeries = [{ key: 'invoices', label: t('sales.invoices'), color: colors.metric('count') }];

  // ---- exports
  const exports = [
    {
      key: 'series',
      label: t('sales.export.series'),
      run: () =>
        downloadCsv(`sales-by-period_${suffix}`, [
          { header: t('common:labels.period'), value: (r) => r.period },
          { header: t('sales.revenue'), value: (r) => r.revenue },
          { header: t('sales.profit'), value: (r) => r.profit },
          { header: t('sales.invoices'), value: (r) => r.invoices },
        ], series),
    },
    {
      key: 'products',
      label: t('sales.export.topProducts'),
      run: () =>
        downloadCsv(`sales-top-products_${suffix}`, [
          { header: t('common:labels.sku'), value: (r) => r.sku },
          { header: t('common:labels.product'), value: (r) => localizedName(r, lang) },
          { header: t('common.units'), value: (r) => r.qty },
          { header: t('sales.revenue'), value: (r) => r.revenue },
          { header: t('sales.profit'), value: (r) => r.profit },
        ], productRows),
    },
    {
      key: 'categories',
      label: t('sales.export.byCategory'),
      run: () =>
        downloadCsv(`sales-by-category_${suffix}`, [
          { header: t('common:labels.category'), value: (r) => r.label },
          { header: t('common.units'), value: (r) => r.qty },
          { header: t('sales.revenue'), value: (r) => r.value },
        ], categoryRows),
    },
    {
      key: 'users',
      label: t('sales.export.byUser'),
      run: () =>
        downloadCsv(`sales-by-user_${suffix}`, [
          { header: t('common:labels.user'), value: (r) => localizedName(r.user, lang) },
          { header: t('sales.invoices'), value: (r) => r.invoices },
          { header: t('sales.revenue'), value: (r) => r.revenue },
        ], userRows),
    },
    {
      key: 'methods',
      label: t('sales.export.paymentMethods'),
      run: () =>
        downloadCsv(`sales-payment-methods_${suffix}`, [
          { header: t('common:labels.method'), value: (r) => r.label },
          { header: t('common:labels.amount'), value: (r) => r.value },
        ], methodRows),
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
      <Select className="w-48" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} placeholder={t('common.allWarehouses')} options={warehouseOptions} />
      <Select
        className="w-40"
        value={source}
        onChange={(e) => setSource(e.target.value)}
        placeholder={t('common.allChannels')}
        options={SOURCES.map((v) => ({ value: v, label: t(`common:sources.${v}`) }))}
      />
    </>
  );

  const productColumns = [
    { key: 'rank', header: '#', width: 48, cell: (r) => <span className="num text-xs font-semibold text-muted">{r.rank}</span> },
    {
      key: 'name',
      header: t('common:labels.product'),
      cell: (r) => (
        <div className="min-w-0">
          <div className="max-w-64 truncate font-medium text-fg">{localizedName(r, lang)}</div>
          <div className="text-xs text-muted"><span className="num">{r.sku}</span></div>
        </div>
      ),
    },
    { key: 'qty', header: t('common.units'), align: 'end', cell: (r) => <span className="num">{formatNumber(r.qty)}</span> },
    { key: 'revenue', header: t('sales.revenue'), align: 'end', cell: (r) => <Money value={r.revenue} className="font-semibold" /> },
    { key: 'profit', header: t('sales.profit'), align: 'end', cell: (r) => <Money value={r.profit} tone="auto" /> },
    { key: 'margin', header: t('common.margin'), align: 'end', cell: (r) => <span className="num text-muted">{formatPercent(pct(r.profit, r.revenue))}</span> },
  ];

  const userColumns = [
    {
      key: 'user',
      header: t('common:labels.user'),
      cell: (r) => {
        const name = localizedName(r.user, lang) || t('common.unknownUser');
        return (
          <div className="flex items-center gap-2.5">
            <Avatar name={name} size="sm" />
            <span className="max-w-40 truncate font-medium text-fg">{name}</span>
          </div>
        );
      },
    },
    { key: 'invoices', header: t('sales.invoices'), align: 'end', cell: (r) => <span className="num">{formatNumber(r.invoices)}</span> },
    { key: 'revenue', header: t('sales.revenue'), align: 'end', cell: (r) => <Money value={r.revenue} className="font-semibold" /> },
    { key: 'avg', header: t('sales.avgOrder'), align: 'end', cell: (r) => <Money value={r.invoices ? r.revenue / r.invoices : 0} className="text-muted" /> },
    { key: 'share', header: t('common.share'), align: 'end', cell: (r) => <ShareCell value={r.revenue} total={s?.revenue} color={colors.metric('revenue')} /> },
  ];

  const totals = series.reduce((acc, r) => ({ revenue: acc.revenue + r.revenue, profit: acc.profit + r.profit, invoices: acc.invoices + r.invoices }), { revenue: 0, profit: 0, invoices: 0 });
  const seriesEmpty = totals.revenue === 0 && totals.invoices === 0;
  const tooltipFooter = (payload) => {
    const row = payload[0]?.payload;
    if (!row) return null;
    return metric === 'money' ? (
      <div className="space-y-1">
        <TooltipRow label={t('sales.invoices')} value={formatNumber(row.invoices)} />
        <TooltipRow label={t('common.margin')} value={formatPercent(pct(row.profit, row.revenue))} />
      </div>
    ) : (
      <TooltipRow label={t('sales.revenue')} value={formatMoney(row.revenue)} />
    );
  };

  return (
    <ReportFrame
      title={t('sales.title')}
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
          <StatCard label={t('sales.summary.revenue')} value={<Money value={s?.revenue} decimals={0} />} icon={Wallet} tone="brand" hint={t('sales.summary.revenueHint')} loading={loading} />
          <StatCard
            label={t('sales.summary.grossProfit')}
            value={<Money value={s?.grossProfit} decimals={0} />}
            icon={TrendingUp}
            tone="success"
            hint={t('common.marginValue', { value: formatPercent(pct(s?.grossProfit, s?.revenue)) })}
            loading={loading}
          />
          <StatCard label={t('sales.summary.invoices')} value={<span className="num">{formatNumber(s?.invoices)}</span>} icon={FileText} tone="purple" loading={loading} />
          <StatCard label={t('sales.summary.avgOrderValue')} value={<Money value={s?.avgOrderValue} decimals={0} />} icon={Receipt} tone="info" loading={loading} />
          <StatCard label={t('sales.summary.itemsSold')} value={<span className="num">{formatNumber(s?.itemsSold)}</span>} icon={Package} tone="teal" loading={loading} />
          <StatCard
            label={t('sales.summary.posShare')}
            value={<span className="num">{formatPercent(s?.posShare)}</span>}
            icon={Store}
            tone="purple"
            hint={t('sales.summary.posShareHint')}
            loading={loading}
          />
          <StatCard label={t('sales.summary.tax')} value={<Money value={s?.tax} decimals={0} />} icon={Landmark} tone="warning" hint={t('sales.summary.taxHint')} loading={loading} />
          <StatCard label={t('sales.summary.discount')} value={<Money value={s?.discount} decimals={0} />} icon={Tag} tone="danger" loading={loading} />
        </SummaryGrid>

        <ChartCard
          title={t('sales.performance')}
          subtitle={period}
          icon={ChartArea}
          loading={loading}
          empty={!loading && seriesEmpty}
          emptyTitle={t('common.noData')}
          emptyDescription={t('common.noDataHint')}
          skeleton={metric === 'money' && groupBy === 'day' ? 'area' : 'bars'}
          height={320}
          actions={
            <Segmented
              size="sm"
              value={metric}
              onChange={setMetric}
              className="no-print"
              options={[
                { value: 'money', label: t('sales.metric.money') },
                { value: 'invoices', label: t('sales.metric.invoices') },
              ]}
            />
          }
          legend={
            <ChartLegend
              items={
                metric === 'money'
                  ? [
                      { ...moneySeries[0], value: formatCompact(totals.revenue, { money: true }) },
                      { ...moneySeries[1], value: formatCompact(totals.profit, { money: true }) },
                    ]
                  : [{ ...countSeries[0], value: formatNumber(totals.invoices) }]
              }
            />
          }
        >
          {metric === 'money' ? (
            groupBy === 'day' ? (
              <AreaTrendChart data={series} series={moneySeries} height={320} tooltipFooter={tooltipFooter} />
            ) : (
              <BarSeriesChart data={series} series={moneySeries} height={320} tooltipFooter={tooltipFooter} />
            )
          ) : (
            <BarSeriesChart
              data={series}
              series={countSeries}
              height={320}
              valueFormatter={(v) => formatNumber(v)}
              yTickFormatter={(v) => formatNumber(v)}
              tooltipFooter={tooltipFooter}
            />
          )}
        </ChartCard>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
          <ChartCard
            className="xl:col-span-3"
            title={t('sales.byCategory')}
            subtitle={t('sales.byCategorySubtitle')}
            icon={ChartBar}
            loading={loading}
            empty={!loading && categoryRows.length === 0}
            emptyTitle={t('common.noData')}
            skeleton="hbars"
            height={260}
          >
            <HBarChart
              data={categoryRows}
              color={colors.metric('revenue')}
              seriesLabel={t('sales.revenue')}
              labelWidth={140}
              maxLabelLength={22}
              tooltipFooter={(payload) => <TooltipRow label={t('common.units')} value={formatNumber(payload[0]?.payload?.qty)} />}
            />
          </ChartCard>
          <ChartCard
            className="xl:col-span-2"
            title={t('sales.paymentMethods')}
            subtitle={t('sales.paymentMethodsSubtitle')}
            icon={ChartPie}
            loading={loading}
            empty={!loading && methodRows.every((m) => !m.value)}
            emptyTitle={t('common.noData')}
            skeleton="donut"
            height={260}
          >
            <DonutChart data={methodRows} centerLabel={t('sales.collected')} size={190} />
          </ChartCard>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
          <Card className="min-w-0 xl:col-span-3">
            <CardHeader title={t('sales.topProducts')} subtitle={t('sales.topProductsSubtitle')} icon={Trophy} />
            <DataTable dense columns={productColumns} rows={productRows} rowKey={(r) => r.productId} loading={loading} skeletonRows={6} />
          </Card>
          <Card className="min-w-0 xl:col-span-2">
            <CardHeader title={t('sales.byUser')} subtitle={t('sales.byUserSubtitle')} icon={Users} />
            <DataTable dense columns={userColumns} rows={userRows} rowKey={(r) => r.user?.id ?? 'unknown'} loading={loading} skeletonRows={4} />
          </Card>
        </div>
      </div>
    </ReportFrame>
  );
}
