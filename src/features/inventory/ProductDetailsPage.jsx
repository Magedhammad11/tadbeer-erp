import { useState } from 'react';
import { useParams, Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Pencil, SlidersHorizontal, Boxes, Wallet, Tag, TriangleExclamationPoint } from 'lucide-react';
import { PERMISSIONS as P } from '@/config/permissions';
import { useAuth } from '@/contexts/AuthContext';
import { useWarehouses } from '@/hooks/useLookups';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { Badge, Button, Card, CardBody, CardHeader, DataTable, DetailItem, EmptyState, FullPageLoader, LinkButton, Money, PageHeader, StatCard, StatusBadge } from '@/components/ui';
import { ProductThumb } from '@/components/common/ProductThumb';
import { formatDate, formatNumber, formatPercent } from '@/lib/format';
import { localizedName, cn } from '@/lib/utils';
import NotFoundPage from '@/features/errors/NotFoundPage';
import { productHooks, movementHooks } from './hooks';
import { AdjustStockModal } from './StockModals';
import { MovementQty, movementReferenceLink } from './StockMovementsPage';

export default function ProductDetailsPage() {
  const { id } = useParams();
  const { t, i18n } = useTranslation('inventory');
  const lang = i18n.language;
  const { can } = useAuth();
  const { data: product, isLoading, error } = productHooks.useOne(id);
  const { rows: warehouses } = useWarehouses();
  const { data: movements, isLoading: loadingMoves } = movementHooks.useList({ productId: id, pageSize: 8, sort: 'date', order: 'desc' });
  const [adjustOpen, setAdjustOpen] = useState(false);
  useDocumentTitle(localizedName(product, lang) || t('products.title'));

  if (isLoading) return <FullPageLoader />;
  if (error?.status === 404 || !product) return <NotFoundPage />;

  const margin = product.price > 0 ? ((product.price - product.cost) / product.price) * 100 : 0;
  const maxStock = Math.max(...warehouses.map((w) => Number(product.stock?.[w.id] ?? 0)), 1);

  return (
    <div>
      <PageHeader
        backTo="/inventory/products"
        title={localizedName(product, lang)}
        subtitle={<span className="num">{product.sku}</span>}
        badge={
          <>
            <StatusBadge type="stock" status={product.stockStatus} />
            {!product.active && <Badge tone="gray">{t('common:labels.inactive')}</Badge>}
          </>
        }
        actions={
          <>
            {can(P.INVENTORY_ADJUST) && (
              <Button variant="secondary" icon={SlidersHorizontal} onClick={() => setAdjustOpen(true)}>
                {t('movements.adjust')}
              </Button>
            )}
            {can(P.PRODUCTS_UPDATE) && (
              <LinkButton to={`/inventory/products/${id}/edit`} icon={Pencil}>
                {t('common:actions.edit')}
              </LinkButton>
            )}
          </>
        }
      />

      {product.stockStatus !== 'in' && (
        <div className="mb-6 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <TriangleExclamationPoint size={18} />
          {t('notifications:messages.low_stock', { product: localizedName(product, lang), qty: formatNumber(product.totalStock), min: formatNumber(product.minStock) })}
        </div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={t('products.details.totalStock')} icon={Boxes} tone="brand" value={<span className="num">{formatNumber(product.totalStock)} <span className="text-sm font-medium text-muted">{t(`common:units.${product.unit}`)}</span></span>} hint={`${t('products.minStock')}: ${formatNumber(product.minStock)}`} />
        <StatCard label={t('products.stockValue')} icon={Wallet} tone="purple" value={<Money value={product.stockValue} decimals={0} />} hint={t('common:labels.cost')} />
        <StatCard label={t('products.details.retailValue')} icon={Tag} tone="success" value={<Money value={product.totalStock * product.price} decimals={0} />} hint={t('common:labels.price')} />
        <StatCard label={t('products.margin')} icon={Wallet} tone={margin < 0 ? 'danger' : 'teal'} value={<span className="num">{formatPercent(margin)}</span>} hint={<Money value={product.price - product.cost} />} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader title={t('products.details.info')} />
          <CardBody>
            <div className="mb-5 flex items-center gap-4">
              <ProductThumb color={product.category?.color} icon={product.category?.icon} size="xl" />
              <div className="min-w-0">
                <div className="font-semibold text-fg">{product.name}</div>
                {product.nameEn && (
                  <div className="text-sm text-muted" dir="ltr">
                    {product.nameEn}
                  </div>
                )}
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-4">
              <DetailItem label={t('common:labels.category')}>{localizedName(product.category, lang)}</DetailItem>
              <DetailItem label={t('common:labels.unit')}>{t(`common:units.${product.unit}`)}</DetailItem>
              <DetailItem label={t('common:labels.price')}>
                <Money value={product.price} />
              </DetailItem>
              <DetailItem label={t('common:labels.cost')}>
                <Money value={product.cost} />
              </DetailItem>
              <DetailItem label={t('common:labels.barcode')}>
                <span className="num">{product.barcode || '-'}</span>
              </DetailItem>
              <DetailItem label={t('common:labels.createdAt')}>{formatDate(product.createdAt)}</DetailItem>
              {product.description && (
                <DetailItem label={t('products.fields.description')} className="col-span-2">
                  {product.description}
                </DetailItem>
              )}
            </dl>
          </CardBody>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader title={t('products.details.stockByWarehouse')} />
          <CardBody className="flex flex-col gap-4">
            {warehouses.map((w) => {
              const qty = Number(product.stock?.[w.id] ?? 0);
              return (
                <div key={w.id}>
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <span className="font-medium text-fg">{localizedName(w, lang)}</span>
                    <span className="num font-semibold text-fg">
                      {formatNumber(qty)} <span className="text-xs font-normal text-muted">{t(`common:units.${product.unit}`)}</span>
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-surface-3">
                    <div className={cn('h-full rounded-full', qty === 0 ? 'bg-red-400' : 'bg-brand-500')} style={{ width: `${Math.max((qty / maxStock) * 100, qty > 0 ? 3 : 0)}%` }} />
                  </div>
                </div>
              );
            })}
          </CardBody>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader
          title={t('products.details.recentMovements')}
          actions={
            <Link to={`/inventory/movements?productId=${id}`} className="text-sm font-medium text-brand-600 hover:underline">
              {t('common:actions.viewAll')}
            </Link>
          }
        />
        <DataTable
          dense
          loading={loadingMoves}
          rows={movements?.data}
          skeletonRows={4}
          emptyState={<EmptyState title={t('products.details.noMovements')} />}
          columns={[
            { key: 'date', header: t('common:labels.date'), cell: (m) => <span className="num text-muted">{formatDate(m.date, { withTime: true })}</span> },
            { key: 'type', header: t('common:labels.type'), cell: (m) => t(`common:movementTypes.${m.type}`) },
            { key: 'warehouse', header: t('common:labels.warehouse'), cell: (m) => localizedName(m.warehouse, lang) },
            { key: 'reference', header: t('common:labels.reference'), cell: (m) => movementReferenceLink(m) },
            { key: 'qty', header: t('movements.qtyChange'), align: 'end', cell: (m) => <MovementQty qty={m.qty} /> },
            { key: 'user', header: t('common:labels.user'), cell: (m) => <span className="text-muted">{localizedName(m.user, lang)}</span> },
          ]}
        />
      </Card>

      <AdjustStockModal open={adjustOpen} product={product} onClose={() => setAdjustOpen(false)} />
    </div>
  );
}
