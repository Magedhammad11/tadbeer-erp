import { useTranslation } from 'react-i18next';
import { Wallet, TrendingUp, PiggyBank, Landmark, Scale, ChartColumn, CalendarDays } from 'lucide-react';
import { Badge, Card, CardHeader, DateRangeFilter, Money, Skeleton, StatCard, EmptyState } from '@/components/ui';
import { BarSeriesChart, ChartCard, ChartLegend, TooltipRow, useChartColors } from '@/components/charts';
import { cn, downloadCsv } from '@/lib/utils';
import { formatCompact, formatMoney, formatPercent, formatPeriod } from '@/lib/format';
import { ReportFrame, SummaryGrid, formatRange, rangeSuffix, usePrintMode, useRangeState, useReport } from '../shared';

const pct = (part, whole) => (whole ? (part / whole) * 100 : 0);

/** Column template shared by the statement header and rows: label | % of revenue | amount. */
const STATEMENT_GRID = 'grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 sm:grid-cols-[minmax(0,1fr)_3.5rem_11rem]';

/** One line of the income statement. variant: line | subtotal | total */
function StatementRow({ label, hint, value, share, variant = 'line', badge }) {
  return (
    <div
      className={cn(
        STATEMENT_GRID,
        'items-start py-3',
        variant === 'subtotal' && 'border-t border-line-strong',
        variant === 'total' && '-mx-3 mt-1 rounded-xl bg-surface-2 px-3',
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn('text-sm text-fg', variant !== 'line' && 'font-semibold', variant === 'total' && 'text-base')}>{label}</span>
          {badge}
        </div>
        {hint ? <div className="mt-0.5 text-xs text-muted">{hint}</div> : null}
      </div>
      <span className="hidden pt-0.5 text-end text-xs text-subtle sm:block">{share !== undefined ? <span className="num">{formatPercent(share)}</span> : null}</span>
      <Money
        value={value}
        tone={variant === 'line' ? undefined : 'auto'}
        className={cn('text-end', variant === 'line' ? 'text-sm text-fg' : 'font-bold', variant === 'total' ? 'text-lg' : 'text-sm')}
      />
    </div>
  );
}

/** Margin pill for phones, where the "% of revenue" column is hidden. */
function MarginBadge({ value, label }) {
  return (
    <Badge tone={value >= 0 ? 'success' : 'danger'} className="num sm:hidden">
      {label} {formatPercent(value)}
    </Badge>
  );
}

export default function ProfitLossTab() {
  const { t } = useTranslation('reports');
  const colors = useChartColors();
  const { print } = usePrintMode();
  const [range, setRange] = useRangeState('last12Months');

  const { data, isLoading, isFetching, error, refetch } = useReport('profitLoss', { from: range.from, to: range.to });
  const loading = isLoading;
  const s = data?.summary;
  const monthly = data?.monthly ?? [];
  const period = formatRange(data?.range ?? range);
  const suffix = rangeSuffix(data?.range ?? range);

  const series = [
    { key: 'revenue', label: t('profitLoss.revenue'), color: colors.metric('revenue') },
    { key: 'grossProfit', label: t('profitLoss.grossProfit'), color: colors.metric('profit') },
    { key: 'netProfit', label: t('profitLoss.netProfit'), color: colors.metric('netProfit') },
  ];

  const statementRows = s
    ? [
        { label: t('profitLoss.revenue'), value: s.revenue },
        { label: t('profitLoss.cogs'), value: -s.cogs },
        { label: t('profitLoss.grossProfit'), value: s.grossProfit },
        { label: t('profitLoss.grossMargin'), value: `${s.grossMargin}%` },
        { label: t('profitLoss.expenses'), value: -s.expenses },
        { label: t('profitLoss.netProfit'), value: s.netProfit },
        { label: t('profitLoss.netMargin'), value: `${s.netMargin}%` },
        { label: t('profitLoss.taxCollected'), value: s.taxCollected },
      ]
    : [];

  const exports = [
    {
      key: 'statement',
      label: t('profitLoss.export.statement'),
      run: () =>
        downloadCsv(`profit-loss-statement_${suffix}`, [
          { header: t('profitLoss.item'), value: (r) => r.label },
          { header: t('common:labels.amount'), value: (r) => r.value },
        ], statementRows),
    },
    {
      key: 'monthly',
      label: t('profitLoss.export.monthly'),
      run: () =>
        downloadCsv(`profit-loss-monthly_${suffix}`, [
          { header: t('common:labels.period'), value: (r) => r.period },
          { header: t('profitLoss.revenue'), value: (r) => r.revenue },
          { header: t('profitLoss.cogs'), value: (r) => r.cogs },
          { header: t('profitLoss.grossProfit'), value: (r) => r.grossProfit },
          { header: t('profitLoss.expenses'), value: (r) => r.expenses },
          { header: t('profitLoss.netProfit'), value: (r) => r.netProfit },
          { header: t('profitLoss.netMargin'), value: (r) => Math.round(pct(r.netProfit, r.revenue) * 100) / 100 },
        ], monthly),
    },
  ];

  const totals = monthly.reduce(
    (acc, r) => ({
      revenue: acc.revenue + r.revenue,
      cogs: acc.cogs + r.cogs,
      grossProfit: acc.grossProfit + r.grossProfit,
      expenses: acc.expenses + r.expenses,
      netProfit: acc.netProfit + r.netProfit,
    }),
    { revenue: 0, cogs: 0, grossProfit: 0, expenses: 0, netProfit: 0 },
  );

  return (
    <ReportFrame
      title={t('profitLoss.title')}
      subtitle={t('common.period', { period })}
      filters={<DateRangeFilter value={range} onChange={setRange} allowEmpty={false} />}
      exports={exports}
      onPrint={print}
      busy={loading}
      error={error && !data ? error : null}
      onRetry={refetch}
    >
      <div className={isFetching && !loading ? 'space-y-6 opacity-70 transition-opacity' : 'space-y-6'}>
        <SummaryGrid>
          <StatCard label={t('profitLoss.revenue')} value={<Money value={s?.revenue} decimals={0} />} icon={Wallet} tone="brand" hint={t('profitLoss.revenueHint')} loading={loading} />
          <StatCard
            label={t('profitLoss.grossProfit')}
            value={<Money value={s?.grossProfit} decimals={0} />}
            icon={TrendingUp}
            tone="success"
            hint={t('common.marginValue', { value: formatPercent(s?.grossMargin) })}
            loading={loading}
          />
          <StatCard
            label={t('profitLoss.netProfit')}
            value={<Money value={s?.netProfit} decimals={0} tone="auto" />}
            icon={PiggyBank}
            tone={(s?.netProfit ?? 0) >= 0 ? 'success' : 'danger'}
            hint={t('common.marginValue', { value: formatPercent(s?.netMargin) })}
            loading={loading}
          />
          <StatCard label={t('profitLoss.taxCollected')} value={<Money value={s?.taxCollected} decimals={0} />} icon={Landmark} tone="warning" hint={t('profitLoss.taxHint')} loading={loading} />
        </SummaryGrid>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
          <Card className="flex min-w-0 flex-col xl:col-span-2">
            <CardHeader title={t('profitLoss.statement')} subtitle={period} icon={Scale} />
            <div className="px-5 pb-5">
              {loading || !s ? (
                <div className="space-y-4 py-2">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="flex items-center justify-between">
                      <Skeleton className="h-4 w-40" />
                      <Skeleton className="h-4 w-24" />
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  <div className={cn(STATEMENT_GRID, 'border-b border-line pb-2 text-[11px] font-semibold text-subtle')}>
                    <span>{t('profitLoss.item')}</span>
                    <span className="hidden text-end sm:block">{t('profitLoss.ofRevenue')}</span>
                    <span className="text-end">{t('common:labels.amount')}</span>
                  </div>
                  <StatementRow label={t('profitLoss.revenue')} hint={t('profitLoss.revenueHint')} value={s.revenue} share={100} />
                  <StatementRow label={t('profitLoss.cogs')} hint={t('profitLoss.cogsHint')} value={-s.cogs} share={pct(s.cogs, s.revenue)} />
                  <StatementRow
                    variant="subtotal"
                    label={t('profitLoss.grossProfit')}
                    value={s.grossProfit}
                    share={pct(s.grossProfit, s.revenue)}
                    badge={<MarginBadge value={s.grossMargin} label={t('profitLoss.marginShort')} />}
                  />
                  <StatementRow
                    label={t('profitLoss.expenses')}
                    hint={t('profitLoss.expensesHint', { amount: formatMoney(s.payrollMonthly, { decimals: 0 }), months: monthly.length })}
                    value={-s.expenses}
                    share={pct(s.expenses, s.revenue)}
                  />
                  <StatementRow
                    variant="total"
                    label={t('profitLoss.netProfit')}
                    value={s.netProfit}
                    share={pct(s.netProfit, s.revenue)}
                    badge={<MarginBadge value={s.netMargin} label={t('profitLoss.marginShort')} />}
                  />
                  <div className="mt-4 flex items-start justify-between gap-4 rounded-xl border border-dashed border-line-strong p-3">
                    <div>
                      <div className="text-sm font-medium text-fg">{t('profitLoss.taxCollected')}</div>
                      <div className="mt-0.5 text-xs text-muted">{t('profitLoss.taxMemo')}</div>
                    </div>
                    <Money value={s.taxCollected} className="text-sm font-semibold text-fg" />
                  </div>
                </>
              )}
            </div>
          </Card>

          <ChartCard
            className="xl:col-span-3"
            title={t('profitLoss.chart')}
            subtitle={t('profitLoss.chartSubtitle')}
            icon={ChartColumn}
            loading={loading}
            empty={!loading && monthly.every((m) => !m.revenue && !m.expenses)}
            emptyTitle={t('common.noData')}
            height={340}
            legend={<ChartLegend items={series.map((x) => ({ ...x, value: formatCompact(totals[x.key], { money: true }) }))} />}
          >
            <BarSeriesChart
              data={monthly}
              series={series}
              height={340}
              maxBarSize={18}
              tooltipFooter={(payload) => {
                const row = payload[0]?.payload;
                return row ? (
                  <div className="space-y-1">
                    <TooltipRow label={t('profitLoss.cogs')} value={formatMoney(row.cogs)} />
                    <TooltipRow label={t('profitLoss.expenses')} value={formatMoney(row.expenses)} />
                    <TooltipRow label={t('profitLoss.netMargin')} value={formatPercent(pct(row.netProfit, row.revenue))} />
                  </div>
                ) : null;
              }}
            />
          </ChartCard>
        </div>

        <Card className="min-w-0">
          <CardHeader title={t('profitLoss.monthly')} subtitle={t('profitLoss.monthlySubtitle')} icon={CalendarDays} />
          {loading ? (
            <div className="space-y-3 px-5 pb-5">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-5 w-full" />
              ))}
            </div>
          ) : monthly.length === 0 ? (
            <EmptyState title={t('common.noData')} />
          ) : (
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full min-w-max text-sm">
                <thead>
                  <tr className="border-y border-line bg-surface-2 text-xs font-semibold text-muted">
                    <th scope="col" className="px-4 py-3 text-start">{t('common:labels.period')}</th>
                    <th scope="col" className="px-4 py-3 text-end">{t('profitLoss.revenue')}</th>
                    <th scope="col" className="px-4 py-3 text-end">{t('profitLoss.cogs')}</th>
                    <th scope="col" className="px-4 py-3 text-end">{t('profitLoss.grossProfit')}</th>
                    <th scope="col" className="px-4 py-3 text-end">{t('profitLoss.expenses')}</th>
                    <th scope="col" className="px-4 py-3 text-end">{t('profitLoss.netProfit')}</th>
                    <th scope="col" className="px-4 py-3 text-end">{t('profitLoss.netMargin')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {monthly.map((r) => (
                    <tr key={r.period} className="transition-colors hover:bg-surface-2">
                      <td className="whitespace-nowrap px-4 py-2.5 font-medium text-fg">{formatPeriod(r.period, { short: false })}</td>
                      <td className="px-4 py-2.5 text-end"><Money value={r.revenue} className="text-fg" /></td>
                      <td className="px-4 py-2.5 text-end"><Money value={r.cogs} className="text-muted" /></td>
                      <td className="px-4 py-2.5 text-end"><Money value={r.grossProfit} className="text-fg" /></td>
                      <td className="px-4 py-2.5 text-end"><Money value={r.expenses} className="text-muted" /></td>
                      <td className="px-4 py-2.5 text-end"><Money value={r.netProfit} tone="auto" className="font-semibold" /></td>
                      <td className="px-4 py-2.5 text-end text-xs text-muted"><span className="num">{formatPercent(pct(r.netProfit, r.revenue))}</span></td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-line-strong bg-surface-2 font-semibold">
                    <td className="px-4 py-3 text-fg">{t('common:labels.total')}</td>
                    <td className="px-4 py-3 text-end"><Money value={totals.revenue} className="text-fg" /></td>
                    <td className="px-4 py-3 text-end"><Money value={totals.cogs} className="text-fg" /></td>
                    <td className="px-4 py-3 text-end"><Money value={totals.grossProfit} className="text-fg" /></td>
                    <td className="px-4 py-3 text-end"><Money value={totals.expenses} className="text-fg" /></td>
                    <td className="px-4 py-3 text-end"><Money value={totals.netProfit} tone="auto" /></td>
                    <td className="px-4 py-3 text-end text-xs text-fg"><span className="num">{formatPercent(pct(totals.netProfit, totals.revenue))}</span></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </Card>
      </div>
    </ReportFrame>
  );
}
