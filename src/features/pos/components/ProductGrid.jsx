import { useTranslation } from 'react-i18next';
import { PackageSearch } from 'lucide-react';
import { ProductThumb, CATEGORY_ICONS } from '@/components/common/ProductThumb';
import { Skeleton } from '@/components/ui';
import { formatMoney, formatNumber } from '@/lib/format';
import { localizedName, cn } from '@/lib/utils';

export function CategoryChips({ categories, value, onChange, counts }) {
  const { t, i18n } = useTranslation('pos');
  const chip = (active) =>
    cn(
      'inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition-all',
      active ? 'border-brand-600 bg-brand-600 text-white shadow-md shadow-brand-600/25' : 'border-line bg-surface text-muted hover:border-line-strong hover:text-fg',
    );
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
      <button type="button" className={chip(!value)} onClick={() => onChange('')}>
        {t('allCategories')}
        <span className={cn('rounded-md px-1.5 text-xs num', !value ? 'bg-white/20' : 'bg-surface-3')}>{counts.all ?? 0}</span>
      </button>
      {categories.map((c) => {
        const Icon = CATEGORY_ICONS[c.icon];
        const active = String(value) === String(c.id);
        return (
          <button key={c.id} type="button" className={chip(active)} onClick={() => onChange(String(c.id))}>
            {Icon && <Icon size={16} style={active ? undefined : { color: c.color }} />}
            {localizedName(c, i18n.language)}
            <span className={cn('rounded-md px-1.5 text-xs num', active ? 'bg-white/20' : 'bg-surface-3')}>{counts[c.id] ?? 0}</span>
          </button>
        );
      })}
    </div>
  );
}

export function ProductCard({ product, inCart, onAdd }) {
  const { t, i18n } = useTranslation('pos');
  const out = product.available <= 0;
  const low = !out && product.available <= product.minStock;
  return (
    <button
      type="button"
      disabled={out}
      onClick={() => onAdd(product)}
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-2xl border bg-surface p-3 text-start transition-all',
        out ? 'cursor-not-allowed border-line opacity-55' : 'border-line hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-pop active:translate-y-0',
        inCart > 0 && 'border-brand-500 ring-2 ring-brand-500/20',
      )}
    >
      <div className="relative mb-3 flex h-24 items-center justify-center rounded-xl" style={{ backgroundColor: `${product.category?.color ?? '#2549eb'}14` }}>
        <ProductThumb color={product.category?.color} icon={product.category?.icon} size="lg" className="bg-transparent! transition-transform group-hover:scale-110" />
        {inCart > 0 && (
          <span className="absolute top-2 end-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-brand-600 px-1.5 text-xs font-bold text-white num shadow">
            {formatNumber(inCart)}
          </span>
        )}
        <span
          className={cn(
            'absolute bottom-2 start-2 rounded-md px-1.5 py-0.5 text-[11px] font-semibold',
            out ? 'bg-red-600 text-white' : low ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200' : 'bg-surface/90 text-muted',
          )}
        >
          {out ? t('outOfStock') : t('inStock', { count: formatNumber(product.available) })}
        </span>
      </div>
      <div className="line-clamp-2 min-h-10 text-sm font-semibold leading-5 text-fg">{localizedName(product, i18n.language)}</div>
      <div className="mt-1 text-[11px] text-subtle num">{product.sku}</div>
      <div className="mt-2 text-base font-bold text-brand-700 dark:text-brand-300 num">{formatMoney(product.price)}</div>
    </button>
  );
}

export function ProductGrid({ products, loading, cartQty, onAdd }) {
  const { t } = useTranslation('pos');
  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        {Array.from({ length: 15 }).map((_, i) => (
          <Skeleton key={i} className="h-52 rounded-2xl" />
        ))}
      </div>
    );
  }
  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <span className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-3 text-subtle">
          <PackageSearch size={30} />
        </span>
        <p className="font-semibold text-fg">{t('noProducts')}</p>
        <p className="text-sm text-muted">{t('noProductsHint')}</p>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} inCart={cartQty[p.id] ?? 0} onAdd={onAdd} />
      ))}
    </div>
  );
}
