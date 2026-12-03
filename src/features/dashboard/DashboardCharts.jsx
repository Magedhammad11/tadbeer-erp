import { useTranslation } from 'react-i18next';
import { ChartArea, ChartPie, ChartBar, Wallet, Banknote, CreditCard, Landmark, Smartphone, ScrollText } from 'lucide-react';
import {
  ChartCard,
  ChartLegend,
  AreaTrendChart,
  DonutChart,
  HBarChart,
  BreakdownList,
  TooltipRow,
  foldOther,
  useChartColors,
} from '@/components/charts';
import { formatCompact, formatMoney, formatNumber, formatPercent } from '@/lib/format';
import { localizedName } from '@/lib/utils';

const METHOD_ICONS = { cash: Banknote, card: CreditCard, bank_transfer: Landmark, wallet: Smartphone, cheque: ScrollText };

/** Revenue vs gross profit, 12 months. */
export function RevenueTrendCard({ data, loading, className }) {
  const { t } = useTranslation('dashboard');
  const colors = useChartColors();
  const rows = data?.revenueTrend ?? [];
  const totalRevenue = rows.reduce((s, r) => s + r.revenue, 0);
  const totalProfit = rows.reduce((s, r) => s + r.profit, 0);
  const series = [
    { key: 'revenue', label: t('charts.revenue'), color: colors.metric('revenue') },
    { key: 'profit', label: t('charts.profit'), color: colors.metric('profit') },
  ];

  return (
    <ChartCard
      className={className}
      title={t('charts.revenueTitle')}
      subtitle={t('charts.revenueSubtitle')}
      icon={ChartArea}
      loading={loading}
      empty={!loading && totalRevenue === 0}
      emptyTitle={t('charts.noSales')}
      skeleton="area"
      height={300}
      legend={
        <ChartLegend
          items={[
            { ...series[0], value: formatCompact(totalRevenue, { money: true }) },
            { ...series[1], value: formatCompact(totalProfit, { money: true }) },
            { key: 'margin', label: t('charts.margin'), value: formatPercent(totalRevenue ? (totalProfit / totalRevenue) * 100 : 0) },
          ]}
        />
      }
    >
      <AreaTrendChart
        data={rows}
        xKey="month"
        series={series}
        height={300}
        tooltipFooter={(payload) => {
          const row = payload[0]?.payload;
          if (!row) return null;
          return (
            <div className="space-y-1">
              <TooltipRow label={t('charts.orders')} value={formatNumber(row.orders)} />
              <TooltipRow label={t('charts.margin')} value={formatPercent(row.revenue ? (row.profit / row.revenue) * 100 : 0)} />
            </div>
          );
        }}
      />
    </ChartCard>
  );
}

/** Sales by category donut (last 30 days). */
export function CategoryDonutCard({ data, loading, className }) {
  const { t, i18n } = useTranslation('dashboard');
  const colors = useChartColors();
  const items = foldOther(
    (data?.salesByCategory ?? []).map((c) => ({
      key: String(c.categoryId ?? 'none'),
      label: c.categoryId ? localizedName(c, i18n.language) : t('charts.uncategorized'),
      value: c.value,
      color: c.categoryId ? colors.category(c.categoryId) : colors.neutral,
    })),
    { max: 8, label: t('charts.other'), color: colors.neutral },
  );
  const total = items.reduce((s, i) => s + i.value, 0);

  return (
    <ChartCard
      className={className}
      title={t('charts.categoryTitle')}
      subtitle={t('charts.categorySubtitle')}
      icon={ChartPie}
      loading={loading}
      empty={!loading && total === 0}
      emptyTitle={t('charts.noSales')}
      skeleton="donut"
      height={300}
    >
      <DonutChart data={items} centerLabel={t('charts.total')} size={190} />
    </ChartCard>
  );
}

/** Top 5 products by revenue (last 30 days). */
export function TopProductsCard({ data, loading, className }) {
  const { t, i18n } = useTranslation('dashboard');
  const colors = useChartColors();
  const rows = (data?.topProducts ?? []).map((p) => ({ key: p.productId, label: localizedName(p, i18n.language), value: p.revenue, qty: p.qty }));

  return (
    <ChartCard
      className={className}
      title={t('charts.topProductsTitle')}
      subtitle={t('charts.topProductsSubtitle')}
      icon={ChartBar}
      loading={loading}
      empty={!loading && rows.length === 0}
      emptyTitle={t('charts.noSales')}
      skeleton="hbars"
      height={236}
    >
      <HBarChart
        data={rows}
        color={colors.metric('revenue')}
        seriesLabel={t('charts.revenue')}
        height={236}
        tooltipFooter={(payload) => <TooltipRow label={t('charts.unitsSold')} value={formatNumber(payload[0]?.payload?.qty)} />}
      />
    </ChartCard>
  );
}

/** Receipts by payment method (last 30 days). */
export function PaymentMethodsCard({ data, loading, className }) {
  const { t } = useTranslation('dashboard');
  const colors = useChartColors();
  const rows = (data?.paymentMethods ?? []).map((m) => ({
    key: m.method,
    label: t(`common:paymentMethods.${m.method}`, { defaultValue: m.method }),
    value: m.amount,
    color: colors.method(m.method),
    icon: METHOD_ICONS[m.method] ?? Wallet,
  }));
  const total = rows.reduce((s, r) => s + r.value, 0);

  return (
    <ChartCard
      className={className}
      title={t('charts.paymentsTitle')}
      subtitle={t('charts.paymentsSubtitle')}
      icon={Wallet}
      loading={loading}
      empty={!loading && total === 0}
      skeleton="hbars"
      height={236}
      footer={
        !loading && total > 0 ? (
          <div className="mt-auto flex items-center justify-between gap-3 border-t border-line px-5 py-3 text-sm">
            <span className="text-muted">{t('charts.collected')}</span>
            <span className="num font-bold text-fg">{formatMoney(total)}</span>
          </div>
        ) : null
      }
    >
      <BreakdownList items={rows} total={total} valueFormatter={(v) => formatCompact(v, { money: true })} />
    </ChartCard>
  );
}
