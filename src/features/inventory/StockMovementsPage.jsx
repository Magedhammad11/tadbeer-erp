import { useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { SlidersHorizontal, ArrowLeftRight, ArrowDown, ArrowUp } from 'lucide-react';
import { PERMISSIONS as P } from '@/config/permissions';
import { useAuth } from '@/contexts/AuthContext';
import { useListParams } from '@/hooks/useListParams';
import { useWarehouses } from '@/hooks/useLookups';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { Button, Card, DataTable, DateRangeFilter, PageHeader, SearchInput, Select, Badge } from '@/components/ui';
import { formatDate, formatNumber } from '@/lib/format';
import { localizedName, cn } from '@/lib/utils';
import { movementHooks } from './hooks';
import { AdjustStockModal, TransferStockModal } from './StockModals';

const TYPES = ['sale', 'purchase', 'adjustment', 'transfer_in', 'transfer_out', 'sale_cancel', 'opening'];

export function MovementQty({ qty }) {
  const Icon = qty >= 0 ? ArrowDown : ArrowUp;
  return (
    <span className={cn('inline-flex items-center gap-1 font-semibold num', qty >= 0 ? 'text-emerald-600' : 'text-red-600')}>
      <Icon size={13} />
      {qty > 0 ? '+' : ''}
      {formatNumber(qty)}
    </span>
  );
}

/** Links a movement to the document that caused it. */
export function movementReferenceLink(m) {
  const to =
    m.referenceType === 'sales_invoice' ? `/sales/invoices/${m.referenceId}` : m.referenceType === 'purchase_order' ? `/purchases/orders/${m.referenceId}` : null;
  return to ? (
    <Link to={to} className="font-medium text-brand-600 hover:underline num" onClick={(e) => e.stopPropagation()}>
      {m.reference}
    </Link>
  ) : (
    <span className="num text-muted">{m.reference}</span>
  );
}

const TYPE_TONES = { sale: 'brand', purchase: 'success', adjustment: 'warning', transfer_in: 'info', transfer_out: 'purple', sale_cancel: 'gray', opening: 'gray' };

export default function StockMovementsPage() {
  const { t, i18n } = useTranslation('inventory');
  const lang = i18n.language;
  useDocumentTitle(t('movements.title'));
  const { can } = useAuth();
  const { params, setParams, toggleSort } = useListParams({ pageSize: 15, sort: 'date', order: 'desc' });
  const { data, isLoading, error, refetch } = movementHooks.useList(params);
  const { options: warehouseOptions } = useWarehouses();
  const [modal, setModal] = useState(null);

  const columns = [
    { key: 'date', header: t('common:labels.date'), sortable: true, cell: (m) => <span className="num text-muted">{formatDate(m.date, { withTime: true })}</span> },
    {
      key: 'product',
      header: t('common:labels.product'),
      cell: (m) => (
        <Link to={`/inventory/products/${m.productId}`} className="block hover:text-brand-600">
          <div className="max-w-64 truncate font-medium">{localizedName(m.product, lang)}</div>
          <div className="text-xs text-muted num">{m.product?.sku}</div>
        </Link>
      ),
    },
    { key: 'type', header: t('common:labels.type'), cell: (m) => <Badge tone={TYPE_TONES[m.type]}>{t(`common:movementTypes.${m.type}`)}</Badge> },
    { key: 'warehouse', header: t('common:labels.warehouse'), cell: (m) => localizedName(m.warehouse, lang) },
    { key: 'reference', header: t('common:labels.reference'), cell: movementReferenceLink },
    { key: 'qty', header: t('movements.qtyChange'), align: 'end', sortable: true, cell: (m) => <MovementQty qty={m.qty} /> },
    { key: 'note', header: t('common:labels.notes'), cell: (m) => <span className="block max-w-48 truncate text-muted">{m.note || '-'}</span> },
    { key: 'user', header: t('common:labels.user'), cell: (m) => <span className="text-muted">{localizedName(m.user, lang)}</span> },
  ];

  return (
    <div>
      <PageHeader
        title={t('movements.title')}
        subtitle={t('movements.subtitle')}
        actions={
          can(P.INVENTORY_ADJUST) && (
            <>
              <Button variant="secondary" icon={ArrowLeftRight} onClick={() => setModal('transfer')}>
                {t('movements.transfer')}
              </Button>
              <Button icon={SlidersHorizontal} onClick={() => setModal('adjust')}>
                {t('movements.adjust')}
              </Button>
            </>
          )
        }
      />
      <Card>
        <div className="flex flex-wrap items-center gap-2 p-4">
          <SearchInput value={params.search ?? ''} onChange={(search) => setParams({ search })} />
          <Select className="w-44" value={params.type ?? ''} onChange={(e) => setParams({ type: e.target.value })} placeholder={t('movements.allTypes')} options={TYPES.map((x) => ({ value: x, label: t(`common:movementTypes.${x}`) }))} />
          <Select className="w-48" value={params.warehouseId ?? ''} onChange={(e) => setParams({ warehouseId: e.target.value })} placeholder={t('products.allWarehouses')} options={warehouseOptions} />
          <DateRangeFilter value={{ from: params.from, to: params.to, preset: params.preset }} onChange={({ from, to, preset }) => setParams({ from, to, preset })} />
          {params.productId && (
            <Button variant="ghost" size="sm" onClick={() => setParams({ productId: '' })}>
              {t('common:actions.clearFilters')}
            </Button>
          )}
        </div>
        <DataTable
          columns={columns}
          rows={data?.data}
          loading={isLoading}
          error={error}
          onRetry={refetch}
          sort={{ sort: params.sort, order: params.order }}
          onSortChange={toggleSort}
          meta={data?.meta}
          onPageChange={(page) => setParams({ page })}
          onPageSizeChange={(pageSize) => setParams({ pageSize })}
        />
      </Card>
      <AdjustStockModal open={modal === 'adjust'} onClose={() => setModal(null)} />
      <TransferStockModal open={modal === 'transfer'} onClose={() => setModal(null)} />
    </div>
  );
}
