import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Package, Boxes, Wallet, Tag, TriangleExclamationPoint, PackageX, ChartBar, Warehouse, ClipboardList } from 'lucide-react';
import { Card, CardHeader, DataTable, Money, SearchInput, Segmented, Select, StatCard, StatusBadge, EmptyState } from '@/components/ui';
import { BreakdownList, ChartCard, ChartSkeleton, HBarChart, TooltipRow, useChartColors } from '@/components/charts';
import { useCategories, useWarehouses } from '@/hooks/useLookups';
import { downloadCsv, localizedName } from '@/lib/utils';
import { formatMoney, formatNumber, formatPercent } from '@/lib/format';
import { ReportFrame, SummaryGrid, usePrintMode, useClientTable, useReport } from '../shared';

const STATUSES = ['', 'in', 'low', 'out'];
const STOCK_TEXT = { out: 'text-red-600 dark:text-red-400', low: 'text-amber-600 dark:text-amber-400', in: 'text-fg' };

export default function InventoryReportTab() {
  const { t, i18n } = useTranslation('reports');
  const lang = i18n.language;
  const colors = useChartColors();
  const { printing, print } = usePrintMode();
  const { options: warehouseOptions } = useWarehouses();
  const { options: categoryOptions } = useCategories();

  const [warehouseId, setWarehouseId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');

  const { data, isLoading, isFetching, error, refetch } = useReport('inventory', { warehouseId, categoryId });
  const loading = isLoading;
  const s = data?.summary;

  const items = data?.items;
  const counts = useMemo(() => {
    const c = { '': 0, in: 0, low: 0, out: 0 };
    for (const it of items ?? []) {
      c[''] += 1;
      c[it.stockStatus] += 1;
    }
    return c;
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (items ?? []).filter(
      (it) => (!status || it.stockStatus === status) && (!q || `${it.name} ${it.nameEn ?? ''} ${it.sku}`.toLowerCase().includes(q)),
    );
  }, [items, status, search]);

  const accessors = useMemo(() => ({ name: (r) => localizedName(r, lang), category: (r) => localizedName(r.category, lang) }), [lang]);
  const table = useClientTable(filtered, { pageSize: 10, sort: 'stockValue', order: 'desc', accessors, showAll: printing });

  const categoryRows = (data?.byCategory ?? []).map((c) => ({
    key: c.category?.id ?? 'none',
    label: c.category ? localizedName(c.category, lang) : t('common.uncategorized'),
    value: c.stockValue,
    qty: c.qty,
    products: c.products,
  }));
  const warehouseTotal = (data?.byWarehouse ?? []).reduce((sum, w) => sum + w.stockValue, 0);
  const warehouseRows = (data?.byWarehouse ?? []).map((w, i) => ({
    key: w.warehouse?.id ?? i,
    label: localizedName(w.warehouse, lang),
    value: w.stockValue,
    color: colors.slot((Number(w.warehouse?.id) || i + 1) - 1),
    icon: Warehouse,
    hint: t('inventory.warehouseQty', { qty: formatNumber(w.qty) }) + (warehouseId && String(w.warehouse?.id) === String(warehouseId) ? ` · ${t('inventory.selected')}` : ''),
  }));

  const exports = [
    {
      key: 'items',
      label: t('inventory.export.items'),
      run: () =>
        downloadCsv('inventory-items', [
          { header: t('common:labels.sku'), value: (r) => r.sku },
          { header: t('common:labels.product'), value: (r) => localizedName(r, lang) },
          { header: t('common:labels.category'), value: (r) => localizedName(r.category, lang) },
          { header: t('common:labels.quantity'), value: (r) => r.qty },
          { header: t('inventory.minStock'), value: (r) => r.minStock },
          { header: t('common:labels.cost'), value: (r) => r.cost },
          { header: t('common:labels.price'), value: (r) => r.price },
          { header: t('inventory.stockValue'), value: (r) => r.stockValue },
          { header: t('inventory.retailValue'), value: (r) => r.retailValue },
          { header: t('common:labels.status'), value: (r) => t(`common:stockStatus.${r.stockStatus}`) },
        ], table.allRows),
    },
    {
      key: 'categories',
      label: t('inventory.export.byCategory'),
      run: () =>
        downloadCsv('inventory-by-category', [
          { header: t('common:labels.category'), value: (r) => r.label },
          { header: t('common:labels.products'), value: (r) => r.products },
          { header: t('common:labels.quantity'), value: (r) => r.qty },
          { header: t('inventory.stockValue'), value: (r) => r.value },
        ], categoryRows),
    },
    {
      key: 'warehouses',
      label: t('inventory.export.byWarehouse'),
      run: () =>
        downloadCsv('inventory-by-warehouse', [
          { header: t('common:labels.warehouse'), value: (r) => localizedName(r.warehouse, lang) },
          { header: t('common:labels.quantity'), value: (r) => r.qty },
          { header: t('inventory.stockValue'), value: (r) => r.stockValue },
        ], data?.byWarehouse ?? []),
    },
  ];

  const selectedWarehouse = warehouseOptions.find((o) => String(o.value) === String(warehouseId))?.label;
  const selectedCategory = categoryOptions.find((o) => String(o.value) === String(categoryId))?.label;
  const scope = [selectedWarehouse ?? t('common.allWarehouses'), selectedCategory ?? t('common.allCategories')].join(' · ');

  const filters = (
    <>
      <Select className="w-52" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} placeholder={t('common.allWarehouses')} options={warehouseOptions} />
      <Select className="w-52" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} placeholder={t('common.allCategories')} options={categoryOptions} />
    </>
  );

  const columns = [
    {
      key: 'name',
      header: t('common:labels.product'),
      sortable: true,
      cell: (r) => (
        <div className="min-w-0">
          <div className="max-w-64 truncate font-medium text-fg">{localizedName(r, lang)}</div>
          <div className="text-xs text-muted"><span className="num">{r.sku}</span></div>
        </div>
      ),
    },
    { key: 'category', header: t('common:labels.category'), sortable: true, cell: (r) => <span className="text-muted">{localizedName(r.category, lang) || '-'}</span> },
    {
      key: 'qty',
      header: t('common:labels.quantity'),
      sortable: true,
      align: 'end',
      cell: (r) => (
        <span className={`num font-semibold ${STOCK_TEXT[r.stockStatus]}`}>
          {formatNumber(r.qty)} <span className="text-xs font-normal text-muted">{t(`common:units.${r.unit}`, { defaultValue: '' })}</span>
        </span>
      ),
    },
    { key: 'minStock', header: t('inventory.minStock'), sortable: true, align: 'end', cell: (r) => <span className="num text-muted">{formatNumber(r.minStock)}</span> },
    { key: 'cost', header: t('common:labels.cost'), sortable: true, align: 'end', cell: (r) => <Money value={r.cost} className="text-muted" /> },
    { key: 'stockValue', header: t('inventory.stockValue'), sortable: true, align: 'end', cell: (r) => <Money value={r.stockValue} className="font-semibold" /> },
    { key: 'retailValue', header: t('inventory.retailValue'), sortable: true, align: 'end', cell: (r) => <Money value={r.retailValue} className="text-muted" /> },
    { key: 'stockStatus', header: t('common:labels.status'), cell: (r) => <StatusBadge type="stock" status={r.stockStatus} /> },
  ];

  const potential = (s?.retailValue ?? 0) - (s?.stockValue ?? 0);

  return (
    <ReportFrame
      title={t('inventory.title')}
      subtitle={scope}
      filters={filters}
      exports={exports}
      onPrint={print}
      busy={loading}
      error={error && !data ? error : null}
      onRetry={refetch}
    >
      <div className={isFetching && !loading ? 'space-y-6 opacity-70 transition-opacity' : 'space-y-6'}>
        <SummaryGrid className="xl:grid-cols-3 2xl:grid-cols-6">
          <StatCard label={t('inventory.summary.products')} value={<span className="num">{formatNumber(s?.products)}</span>} icon={Package} tone="brand" loading={loading} />
          <StatCard label={t('inventory.summary.totalQty')} value={<span className="num">{formatNumber(s?.totalQty)}</span>} icon={Boxes} tone="purple" loading={loading} />
          <StatCard label={t('inventory.summary.stockValue')} value={<Money value={s?.stockValue} decimals={0} />} icon={Wallet} tone="teal" hint={t('inventory.summary.atCost')} loading={loading} />
          <StatCard
            label={t('inventory.summary.retailValue')}
            value={<Money value={s?.retailValue} decimals={0} />}
            icon={Tag}
            tone="info"
            hint={t('inventory.summary.potential', { value: formatMoney(potential, { decimals: 0 }) })}
            loading={loading}
          />
          <StatCard label={t('inventory.summary.lowStock')} value={<span className="num">{formatNumber(s?.lowStock)}</span>} icon={TriangleExclamationPoint} tone="warning" loading={loading} />
          <StatCard label={t('inventory.summary.outOfStock')} value={<span className="num">{formatNumber(s?.outOfStock)}</span>} icon={PackageX} tone="danger" loading={loading} />
        </SummaryGrid>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
          <ChartCard
            className="xl:col-span-3"
            title={t('inventory.byCategory')}
            subtitle={t('inventory.byCategorySubtitle')}
            icon={ChartBar}
            loading={loading}
            empty={!loading && categoryRows.every((c) => !c.value)}
            emptyTitle={t('common.noData')}
            skeleton="hbars"
            height={280}
          >
            <HBarChart
              data={categoryRows}
              color={colors.metric('revenue')}
              seriesLabel={t('inventory.stockValue')}
              labelWidth={140}
              maxLabelLength={22}
              tooltipFooter={(payload) => {
                const row = payload[0]?.payload;
                return (
                  <div className="space-y-1">
                    <TooltipRow label={t('common:labels.products')} value={formatNumber(row?.products)} />
                    <TooltipRow label={t('common:labels.quantity')} value={formatNumber(row?.qty)} />
                  </div>
                );
              }}
            />
          </ChartCard>

          <Card className="flex min-w-0 flex-col xl:col-span-2">
            <CardHeader title={t('inventory.byWarehouse')} subtitle={t('inventory.byWarehouseSubtitle')} icon={Warehouse} />
            <div className="flex-1 px-5 pb-5">
              {loading ? (
                <ChartSkeleton variant="hbars" height={220} />
              ) : warehouseTotal === 0 ? (
                <EmptyState icon={Warehouse} title={t('common.noData')} className="py-8" />
              ) : (
                <BreakdownList items={warehouseRows} total={warehouseTotal} valueFormatter={(v) => formatMoney(v, { decimals: 0 })} />
              )}
            </div>
            {!loading && warehouseTotal > 0 ? (
              <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3 text-sm">
                <span className="text-muted">{t('inventory.totalValue')}</span>
                <span className="num font-bold text-fg">{formatMoney(warehouseTotal)}</span>
              </div>
            ) : null}
          </Card>
        </div>

        <Card className="min-w-0">
          <CardHeader title={t('inventory.items')} subtitle={t('inventory.itemsSubtitle', { count: formatNumber(filtered.length) })} icon={ClipboardList} />
          <div className="no-print flex flex-col gap-3 px-5 pb-4 lg:flex-row lg:items-center lg:justify-between">
            <SearchInput
              value={search}
              onChange={(v) => {
                setSearch(v);
                table.resetPage();
              }}
              placeholder={t('common.searchProducts')}
            />
            <Segmented
              value={status}
              onChange={(v) => {
                setStatus(v);
                table.resetPage();
              }}
              options={STATUSES.map((v) => ({ value: v, label: v ? t(`common:stockStatus.${v}`) : t('common:labels.all'), count: formatNumber(counts[v]) }))}
              className="max-w-full overflow-x-auto"
            />
          </div>
          <DataTable
            dense
            columns={columns}
            rows={table.rows}
            loading={loading}
            sort={table.sort}
            onSortChange={table.onSortChange}
            meta={table.meta}
            onPageChange={table.onPageChange}
            onPageSizeChange={table.onPageSizeChange}
          />
          {!loading && filtered.length > 0 ? (
            <div className="flex flex-wrap items-center justify-end gap-x-6 gap-y-1 border-t border-line px-5 py-3 text-sm">
              <span className="text-muted">
                {t('inventory.filteredValue')} <Money value={filtered.reduce((sum, r) => sum + r.stockValue, 0)} className="ms-1 font-bold text-fg" />
              </span>
              <span className="text-muted">
                {t('common.share')}{' '}
                <span className="num ms-1 font-semibold text-fg">{formatPercent(s?.stockValue ? (filtered.reduce((sum, r) => sum + r.stockValue, 0) / s.stockValue) * 100 : 0)}</span>
              </span>
            </div>
          ) : null}
        </Card>
      </div>
    </ReportFrame>
  );
}
