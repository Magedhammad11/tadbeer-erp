import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Users, Wallet, HandCoins, Store, ChartBar, ChartPie, UserRound } from 'lucide-react';
import { PERMISSIONS as P } from '@/config/permissions';
import { useAuth } from '@/contexts/AuthContext';
import { Avatar, Badge, Card, CardHeader, DataTable, DateRangeFilter, Money, SearchInput, StatCard } from '@/components/ui';
import { ChartCard, DonutChart, HBarChart, TooltipRow, useChartColors } from '@/components/charts';
import { downloadCsv, localizedName } from '@/lib/utils';
import { formatDate, formatNumber, formatPercent } from '@/lib/format';
import { ReportFrame, ShareCell, SummaryGrid, csvDate, formatRange, rangeSuffix, useClientTable, usePrintMode, useRangeState, useReport } from '../shared';

export default function CustomersReportTab() {
  const { t, i18n } = useTranslation('reports');
  const lang = i18n.language;
  const colors = useChartColors();
  const { can } = useAuth();
  const canOpen = can(P.CUSTOMERS_VIEW);
  const { printing, print } = usePrintMode();

  const [range, setRange] = useRangeState('last12Months');
  const [search, setSearch] = useState('');

  const { data, isLoading, isFetching, error, refetch } = useReport('customers', { from: range.from, to: range.to });
  const loading = isLoading;
  const s = data?.summary;
  const period = formatRange(data?.range ?? range);
  const suffix = rangeSuffix(data?.range ?? range);
  const customers = data?.customers;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers ?? [];
    return (customers ?? []).filter((r) => `${r.customer?.name ?? ''} ${r.customer?.nameEn ?? ''}`.toLowerCase().includes(q));
  }, [customers, search]);

  const accessors = useMemo(() => ({ customer: (r) => localizedName(r.customer, lang) }), [lang]);
  const table = useClientTable(filtered, { pageSize: 10, sort: 'revenue', order: 'desc', accessors, showAll: printing });

  const topRows = (customers ?? [])
    .filter((r) => !r.customer?.isWalkIn)
    .slice(0, 10)
    .map((r) => ({ key: r.customer?.id, label: localizedName(r.customer, lang), value: r.revenue, invoices: r.invoices, balance: r.balance }));

  const walkIn = (customers ?? []).find((r) => r.customer?.isWalkIn)?.revenue ?? 0;
  const mix = [
    { key: 'accounts', label: t('customers.accountCustomers'), value: (s?.revenue ?? 0) - walkIn, color: colors.slot(0) },
    { key: 'walkIn', label: t('customers.walkIn'), value: walkIn, color: colors.slot(1) },
  ];

  const exports = [
    {
      key: 'customers',
      label: t('customers.export.customers'),
      run: () =>
        downloadCsv(`customers-report_${suffix}`, [
          { header: t('common:labels.customer'), value: (r) => localizedName(r.customer, lang) },
          { header: t('customers.invoices'), value: (r) => r.invoices },
          { header: t('customers.revenue'), value: (r) => r.revenue },
          { header: t('common:labels.paid'), value: (r) => r.paid },
          { header: t('common:labels.balance'), value: (r) => r.balance },
          { header: t('customers.lastInvoice'), value: (r) => csvDate(r.lastInvoiceAt) },
        ], table.allRows),
    },
  ];

  const columns = [
    {
      key: 'customer',
      header: t('common:labels.customer'),
      sortable: true,
      cell: (r) => {
        const name = localizedName(r.customer, lang) || '-';
        return (
          <div className="flex items-center gap-2.5">
            <Avatar name={name} size="sm" />
            <div className="min-w-0">
              {canOpen && r.customer?.id ? (
                <Link to={`/partners/customers/${r.customer.id}`} className="block max-w-56 truncate font-medium text-fg hover:text-brand-600 dark:hover:text-brand-300">
                  {name}
                </Link>
              ) : (
                <span className="block max-w-56 truncate font-medium text-fg">{name}</span>
              )}
            </div>
            {r.customer?.isWalkIn ? <Badge tone="info">{t('customers.walkInBadge')}</Badge> : null}
          </div>
        );
      },
    },
    { key: 'invoices', header: t('customers.invoices'), sortable: true, align: 'end', cell: (r) => <span className="num">{formatNumber(r.invoices)}</span> },
    { key: 'revenue', header: t('customers.revenue'), sortable: true, align: 'end', cell: (r) => <Money value={r.revenue} className="font-semibold" /> },
    { key: 'paid', header: t('common:labels.paid'), sortable: true, align: 'end', cell: (r) => <Money value={r.paid} className="text-muted" /> },
    {
      key: 'balance',
      header: t('common:labels.balance'),
      sortable: true,
      align: 'end',
      cell: (r) => <Money value={r.balance} className={r.balance > 0 ? 'font-semibold text-amber-600 dark:text-amber-400' : 'text-muted'} />,
    },
    { key: 'share', header: t('common.share'), align: 'end', cell: (r) => <ShareCell value={r.revenue} total={s?.revenue} color={colors.metric('revenue')} /> },
    {
      key: 'lastInvoiceAt',
      header: t('customers.lastInvoice'),
      sortable: true,
      cell: (r) => <span className="num whitespace-nowrap text-muted">{formatDate(r.lastInvoiceAt)}</span>,
    },
  ];

  return (
    <ReportFrame
      title={t('customers.title')}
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
          <StatCard label={t('customers.summary.active')} value={<span className="num">{formatNumber(s?.activeCustomers)}</span>} icon={Users} tone="brand" hint={t('customers.summary.activeHint')} loading={loading} />
          <StatCard label={t('customers.summary.revenue')} value={<Money value={s?.revenue} decimals={0} />} icon={Wallet} tone="success" hint={t('customers.summary.revenueHint')} loading={loading} />
          <StatCard label={t('customers.summary.balance')} value={<Money value={s?.balance} decimals={0} />} icon={HandCoins} tone="warning" hint={t('customers.summary.balanceHint')} loading={loading} />
          <StatCard label={t('customers.summary.walkInShare')} value={<span className="num">{formatPercent(s?.walkInShare)}</span>} icon={Store} tone="purple" hint={t('customers.summary.walkInHint')} loading={loading} />
        </SummaryGrid>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
          <ChartCard
            className="xl:col-span-3"
            title={t('customers.topChart')}
            subtitle={t('customers.topChartSubtitle')}
            icon={ChartBar}
            loading={loading}
            empty={!loading && topRows.length === 0}
            emptyTitle={t('common.noData')}
            skeleton="hbars"
            height={300}
          >
            <HBarChart
              data={topRows}
              color={colors.metric('revenue')}
              seriesLabel={t('customers.revenue')}
              labelWidth={140}
              maxLabelLength={22}
              tooltipFooter={(payload) => {
                const row = payload[0]?.payload;
                return (
                  <div className="space-y-1">
                    <TooltipRow label={t('customers.invoices')} value={formatNumber(row?.invoices)} />
                    <TooltipRow label={t('common:labels.balance')} value={<Money value={row?.balance} />} />
                  </div>
                );
              }}
            />
          </ChartCard>
          <ChartCard
            className="xl:col-span-2"
            title={t('customers.mix')}
            subtitle={t('customers.mixSubtitle')}
            icon={ChartPie}
            loading={loading}
            empty={!loading && !s?.revenue}
            emptyTitle={t('common.noData')}
            skeleton="donut"
            height={300}
          >
            <DonutChart data={mix} centerLabel={t('customers.revenue')} size={200} />
          </ChartCard>
        </div>

        <Card className="min-w-0">
          <CardHeader title={t('customers.table')} subtitle={t('customers.tableSubtitle', { count: formatNumber(filtered.length) })} icon={UserRound} />
          <div className="no-print px-5 pb-4">
            <SearchInput
              value={search}
              onChange={(v) => {
                setSearch(v);
                table.resetPage();
              }}
              placeholder={t('customers.search')}
            />
          </div>
          <DataTable
            dense
            columns={columns}
            rows={table.rows}
            rowKey={(r) => r.customer?.id ?? localizedName(r.customer, lang)}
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
