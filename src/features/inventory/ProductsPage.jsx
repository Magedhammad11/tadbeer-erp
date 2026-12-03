import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Plus, Download, Eye, Pencil, Trash, Ellipsis, Package, SlidersHorizontal } from 'lucide-react';
import { PERMISSIONS as P } from '@/config/permissions';
import { useAuth } from '@/contexts/AuthContext';
import { productsService } from '@/api/services';
import { useListParams } from '@/hooks/useListParams';
import { useCategories, useWarehouses } from '@/hooks/useLookups';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import {
  Button,
  LinkButton,
  Card,
  DataTable,
  PageHeader,
  SearchInput,
  Select,
  Segmented,
  StatusBadge,
  Money,
  Badge,
  Dropdown,
  DropdownItem,
  DropdownSeparator,
  ConfirmDialog,
  EmptyState,
} from '@/components/ui';
import { ProductThumb } from '@/components/common/ProductThumb';
import { formatNumber } from '@/lib/format';
import { localizedName, downloadCsv } from '@/lib/utils';
import { productHooks } from './hooks';
import { AdjustStockModal } from './StockModals';

export default function ProductsPage() {
  const { t, i18n } = useTranslation('inventory');
  useDocumentTitle(t('products.title'));
  const navigate = useNavigate();
  const { can } = useAuth();
  const lang = i18n.language;

  const { params, setParams, toggleSort, resetParams, activeFilters } = useListParams({ pageSize: 10, sort: 'name', order: 'asc' });
  const { data, isLoading, isFetching, error, refetch } = productHooks.useList(params);
  const { options: categoryOptions } = useCategories();
  const { options: warehouseOptions } = useWarehouses();
  const remove = productHooks.useRemove({ onSuccess: () => toast.success(t('products.deleted')) });

  const [toDelete, setToDelete] = useState(null);
  const [toAdjust, setToAdjust] = useState(null);

  const exportCsv = async () => {
    const all = await productsService.list({ ...params, page: 1, pageSize: 'all' });
    downloadCsv('products', [
      { header: t('common:labels.sku'), value: (r) => r.sku },
      { header: t('common:labels.name'), value: (r) => localizedName(r, lang) },
      { header: t('common:labels.category'), value: (r) => localizedName(r.category, lang) },
      { header: t('common:labels.barcode'), value: (r) => r.barcode },
      { header: t('common:labels.cost'), value: (r) => r.cost },
      { header: t('common:labels.price'), value: (r) => r.price },
      { header: t('products.stock'), value: (r) => r.available },
      { header: t('products.minStock'), value: (r) => r.minStock },
      { header: t('common:labels.status'), value: (r) => t(`common:stockStatus.${r.stockStatus}`) },
    ], all.data);
  };

  const columns = [
    {
      key: 'name',
      sortKey: lang === 'en' ? 'nameEn' : 'name',
      header: t('common:labels.product'),
      sortable: true,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <ProductThumb color={r.category?.color} icon={r.category?.icon} />
          <div className="min-w-0">
            <div className="max-w-64 truncate font-medium text-fg">{localizedName(r, lang)}</div>
            <div className="text-xs text-muted num">{r.sku}</div>
          </div>
          {!r.active && <Badge tone="gray">{t('common:labels.inactive')}</Badge>}
        </div>
      ),
    },
    {
      key: 'category',
      header: t('common:labels.category'),
      cell: (r) => <span className="text-muted">{localizedName(r.category, lang)}</span>,
    },
    { key: 'price', header: t('common:labels.price'), sortable: true, align: 'end', cell: (r) => <Money value={r.price} className="font-medium" /> },
    { key: 'cost', header: t('common:labels.cost'), sortable: true, align: 'end', cell: (r) => <Money value={r.cost} className="text-muted" /> },
    {
      key: 'available',
      sortKey: 'totalStock',
      header: params.warehouseId ? t('products.available') : t('products.stock'),
      sortable: true,
      align: 'end',
      cell: (r) => (
        <span className={`num font-semibold ${r.stockStatus === 'out' ? 'text-red-600' : r.stockStatus === 'low' ? 'text-amber-600' : 'text-emerald-600'}`}>
          {formatNumber(r.available)} <span className="text-xs font-normal text-muted">{t(`common:units.${r.unit}`)}</span>
        </span>
      ),
    },
    { key: 'minStock', header: t('products.minStock'), align: 'end', cell: (r) => <span className="num text-muted">{formatNumber(r.minStock)}</span> },
    { key: 'stockStatus', header: t('common:labels.status'), cell: (r) => <StatusBadge type="stock" status={r.stockStatus} /> },
    {
      key: 'actions',
      header: '',
      align: 'end',
      cell: (r) => (
        <div onClick={(e) => e.stopPropagation()} className="flex justify-end">
          <Dropdown
            width="w-48"
            trigger={({ toggle }) => (
              <Button variant="ghost" size="icon-sm" onClick={toggle} aria-label={t('common:labels.actions')}>
                <Ellipsis size={18} />
              </Button>
            )}
          >
            {({ close }) => (
              <>
                <DropdownItem icon={Eye} onClick={() => navigate(`/inventory/products/${r.id}`)}>
                  {t('common:actions.view')}
                </DropdownItem>
                {can(P.PRODUCTS_UPDATE) && (
                  <DropdownItem icon={Pencil} onClick={() => navigate(`/inventory/products/${r.id}/edit`)}>
                    {t('common:actions.edit')}
                  </DropdownItem>
                )}
                {can(P.INVENTORY_ADJUST) && (
                  <DropdownItem
                    icon={SlidersHorizontal}
                    onClick={() => {
                      close();
                      setToAdjust(r);
                    }}
                  >
                    {t('movements.adjust')}
                  </DropdownItem>
                )}
                {can(P.PRODUCTS_DELETE) && (
                  <>
                    <DropdownSeparator />
                    <DropdownItem
                      icon={Trash}
                      danger
                      onClick={() => {
                        close();
                        setToDelete(r);
                      }}
                    >
                      {t('common:actions.delete')}
                    </DropdownItem>
                  </>
                )}
              </>
            )}
          </Dropdown>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={t('products.title')}
        subtitle={t('products.subtitle')}
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={exportCsv}>
              {t('common:actions.exportCsv')}
            </Button>
            {can(P.PRODUCTS_CREATE) && (
              <LinkButton to="/inventory/products/new" icon={Plus}>
                {t('products.add')}
              </LinkButton>
            )}
          </>
        }
      />

      <Card>
        <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <SearchInput value={params.search ?? ''} onChange={(search) => setParams({ search })} placeholder={t('products.search')} />
            <Select className="w-44" value={params.categoryId ?? ''} onChange={(e) => setParams({ categoryId: e.target.value })} placeholder={t('products.allCategories')} options={categoryOptions} />
            <Select className="w-48" value={params.warehouseId ?? ''} onChange={(e) => setParams({ warehouseId: e.target.value })} placeholder={t('products.allWarehouses')} options={warehouseOptions} />
            {activeFilters > 0 && (
              <Button variant="ghost" size="sm" onClick={resetParams}>
                {t('common:actions.clearFilters')}
              </Button>
            )}
          </div>
          <Segmented
            value={params.status ?? ''}
            onChange={(status) => setParams({ status })}
            options={['', 'in', 'low', 'out'].map((s) => ({ value: s, label: t(`products.statusFilter.${s || 'all'}`) }))}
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
          onRowClick={(r) => navigate(`/inventory/products/${r.id}`)}
          meta={data?.meta}
          onPageChange={(page) => setParams({ page })}
          onPageSizeChange={(pageSize) => setParams({ pageSize })}
          className={isFetching && !isLoading ? 'opacity-70 transition-opacity' : ''}
          emptyState={
            activeFilters === 0 ? (
              <EmptyState
                icon={Package}
                title={t('products.empty')}
                description={t('products.emptyHint')}
                action={can(P.PRODUCTS_CREATE) && <LinkButton to="/inventory/products/new" icon={Plus}>{t('products.add')}</LinkButton>}
              />
            ) : undefined
          }
        />
      </Card>

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        loading={remove.isPending}
        message={t('common:confirm.deleteMessage', { name: localizedName(toDelete, lang) })}
        onConfirm={() => remove.mutate(toDelete.id, { onSuccess: () => setToDelete(null) })}
      />
      <AdjustStockModal open={!!toAdjust} product={toAdjust} onClose={() => setToAdjust(null)} />
    </div>
  );
}
