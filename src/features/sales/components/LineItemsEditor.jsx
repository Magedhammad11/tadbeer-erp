import { useMemo } from 'react';
import { Controller, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { Plus, Trash, PackageSearch, TriangleExclamationPoint, CircleExclamationPoint } from 'lucide-react';
import { Button, Combobox, EmptyState, Input, Money } from '@/components/ui';
import { ProductThumb } from '@/components/common/ProductThumb';
import { formatMoney, formatNumber } from '@/lib/format';
import { lineNet } from '@/lib/invoice-math';
import { cn, localizedName } from '@/lib/utils';
import { qtyDecimals } from '../utils';

export const EMPTY_LINE = { productId: '', qty: 1, price: '', discount: '' };

/** zod schema of one line + the form-level rule "discount cannot exceed the line amount". */
export function lineItemSchema(t) {
  const required = t('common:validation.required');
  const number = t('common:validation.number');
  const min0 = t('common:validation.minValue', { min: 0 });
  return z
    .object({
      productId: z.coerce.number({ message: required }).min(1, required),
      qty: z.coerce.number({ message: number }).positive(t('common:validation.positive')),
      price: z.coerce.number({ message: number }).min(0, min0),
      discount: z.coerce.number({ message: number }).min(0, min0),
    })
    .superRefine((line, ctx) => {
      if (line.discount > line.qty * line.price + 0.0001) {
        ctx.addIssue({ code: 'custom', path: ['discount'], message: t('sales:editor.discountTooHigh') });
      }
    });
}

/** Payload lines sent to the API. */
export const toApiLines = (items) =>
  items.map((i) => ({ productId: Number(i.productId), qty: Number(i.qty), price: Number(i.price), discount: Number(i.discount) || 0 }));

const GRID = 'lg:grid-cols-[1.75rem_minmax(0,1fr)_6rem_8rem_7rem_8rem_2.25rem]';

/**
 * Editable invoice / purchase order lines (react-hook-form field array).
 *
 * <LineItemsEditor control register setValue errors fieldArray={useFieldArray({ control, name: 'items' })}
 *   products={rows from useProductsLookup({ warehouseId })} mode="sale|purchase" shortages={{ [productId]: { available, requested } }} />
 *
 * - sale: default price = product price, shows available stock, warns when qty > stock, out-of-stock items disabled.
 * - purchase: default price = product cost, shows current stock vs minimum.
 */
export function LineItemsEditor({
  control,
  register,
  setValue,
  errors,
  fieldArray,
  name = 'items',
  products = [],
  extraProducts = [],
  loading = false,
  mode = 'sale',
  shortages,
  noWarehouse = false,
}) {
  const { t, i18n } = useTranslation('sales');
  const lang = i18n.language;
  const { fields, append, remove } = fieldArray;
  const items = useWatch({ control, name });
  const lines = useMemo(() => items ?? [], [items]);
  const isSale = mode === 'sale';

  // Products from the lookup + snapshots of lines whose product is no longer listed (edit mode).
  const productMap = useMemo(() => {
    const map = new Map();
    extraProducts.forEach((p) => map.set(String(p.id), { ...p, missing: true }));
    products.forEach((p) => map.set(String(p.id), p));
    return map;
  }, [products, extraProducts]);

  const baseOptions = useMemo(
    () =>
      [...productMap.values()].map((p) => ({
        value: p.id,
        label: localizedName(p, lang),
        sublabel: p.sku,
        keywords: `${p.name ?? ''} ${p.nameEn ?? ''} ${p.barcode ?? ''}`,
        product: p,
      })),
    [productMap, lang],
  );

  const units = lines.reduce((s, l) => s + (Number(l?.qty) || 0), 0);
  const arrayError = errors?.[name]?.message ?? errors?.[name]?.root?.message;

  const renderOption = (o) => {
    const p = o.product;
    const available = Number(p.available ?? 0);
    const low = !p.missing && available <= Number(p.minStock ?? 0);
    return (
      <div className="flex items-center gap-2.5">
        <ProductThumb size="sm" color={p.category?.color} icon={p.category?.icon} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-fg">{o.label}</div>
          <div className="truncate text-xs text-muted">
            <span className="num">{p.sku}</span>
          </div>
        </div>
        {!p.missing && (
          <div className="shrink-0 text-end text-xs">
            <Money value={isSale ? p.price : p.cost} className="font-medium text-fg" />
            <div className={cn('mt-0.5', available <= 0 ? 'text-red-600' : low ? 'text-amber-600' : 'text-emerald-600')}>
              {available <= 0 ? t('editor.outOfStock') : <span className="num">{formatNumber(available)}</span>}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div>
      {/* column headers (desktop) */}
      <div className={cn('hidden gap-3 border-b border-line px-5 pb-2 text-xs font-semibold text-muted lg:grid', GRID)}>
        <span className="text-center">#</span>
        <span>{t('editor.product')}</span>
        <span>{t('editor.qty')}</span>
        <span>{isSale ? t('editor.unitPrice') : t('editor.unitCost')}</span>
        <span>{t('editor.discount')}</span>
        <span className="text-end">{t('editor.lineTotal')}</span>
        <span />
      </div>

      {fields.length === 0 ? (
        <EmptyState icon={PackageSearch} title={t('editor.empty')} description={t('editor.emptyHint')} />
      ) : (
        <div className="divide-y divide-line">
          {fields.map((field, index) => {
            const line = lines[index] ?? {};
            const product = productMap.get(String(line.productId));
            const usedElsewhere = new Set(lines.filter((_, i) => i !== index).map((l) => String(l?.productId)));
            const options = baseOptions.map((o) => ({
              ...o,
              disabled: usedElsewhere.has(String(o.value)) || (isSale && !o.product.missing && Number(o.product.available ?? 0) <= 0 && String(o.value) !== String(line.productId)),
            }));
            const lineErrors = errors?.[name]?.[index];
            const qty = Number(line.qty) || 0;
            const price = Number(line.price) || 0;
            const available = product && !product.missing ? Number(product.available ?? 0) : null;
            const shortage = product ? shortages?.[String(product.id)] : null;
            const showShortage = shortage && qty > Number(shortage.available);
            const exceeds = isSale && available !== null && qty > available && !showShortage;
            const priceWarning =
              product && !product.missing && price > 0
                ? isSale && price < Number(product.cost)
                  ? t('editor.belowCost', { cost: formatMoney(product.cost) })
                  : !isSale && Number(product.price) > 0 && price > Number(product.price)
                    ? t('editor.aboveSellingPrice', { price: formatMoney(product.price) })
                    : null
                : null;

            return (
              <div key={field.id} className={cn('grid gap-3 px-5 py-4 lg:items-start', GRID, (showShortage || exceeds) && 'bg-amber-500/[0.04]')}>
                {/* index + product (+ remove on mobile) */}
                <div className="flex items-start gap-2 lg:contents">
                  <span className="mt-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-3 text-xs font-semibold text-muted lg:mx-auto">
                    <span className="num">{index + 1}</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <Controller
                      control={control}
                      name={`${name}.${index}.productId`}
                      render={({ field: f }) => (
                        <Combobox
                          value={f.value}
                          onChange={(value, option) => {
                            f.onChange(value ?? '');
                            const p = option?.product;
                            if (p && !p.missing) {
                              setValue(`${name}.${index}.price`, isSale ? p.price : p.cost, { shouldDirty: true });
                              if (!(Number(line.qty) > 0)) setValue(`${name}.${index}.qty`, 1, { shouldDirty: true });
                            }
                          }}
                          options={options}
                          loading={loading}
                          renderOption={renderOption}
                          placeholder={t('editor.selectProduct')}
                          searchPlaceholder={t('editor.searchProduct')}
                          emptyText={noWarehouse ? t('editor.selectWarehouseFirst') : t('editor.noProducts')}
                          invalid={!!lineErrors?.productId}
                        />
                      )}
                    />
                    {lineErrors?.productId?.message && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{lineErrors.productId.message}</p>}
                    {product && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                        <span className="num">{product.sku}</span>
                        {product.unit && <span>· {t(`common:units.${product.unit}`)}</span>}
                        {product.missing ? (
                          <span className="text-amber-600">· {t('editor.unavailable')}</span>
                        ) : (
                          available !== null && (
                            <span className={cn(available <= 0 ? 'text-red-600' : available <= Number(product.minStock ?? 0) ? 'text-amber-600' : 'text-emerald-600')}>
                              · {isSale ? t('editor.available', { qty: formatNumber(available) }) : t('editor.inStock', { qty: formatNumber(available) })}
                            </span>
                          )
                        )}
                      </div>
                    )}
                    {exceeds && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-amber-600">
                        <TriangleExclamationPoint size={13} className="shrink-0" />
                        {t('editor.exceedsStock', { available: formatNumber(available) })}
                      </p>
                    )}
                    {showShortage && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                        <CircleExclamationPoint size={13} className="shrink-0" />
                        {t('editor.shortage', { requested: formatNumber(qty, { decimals: qtyDecimals(qty) }), available: formatNumber(shortage.available) })}
                      </p>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="mt-1 text-muted hover:text-red-600 lg:hidden"
                    onClick={() => remove(index)}
                    disabled={fields.length === 1}
                    aria-label={t('editor.removeItem')}
                  >
                    <Trash size={16} />
                  </Button>
                </div>

                {/* qty / price / discount */}
                <div className="grid grid-cols-3 gap-2 lg:contents">
                  <div className="flex min-w-0 flex-col gap-1">
                    <label htmlFor={`${field.id}-qty`} className="text-xs text-muted lg:sr-only">
                      {t('editor.qty')}
                    </label>
                    <Input
                      id={`${field.id}-qty`}
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="any"
                      invalid={!!lineErrors?.qty || exceeds || showShortage}
                      {...register(`${name}.${index}.qty`)}
                    />
                    {lineErrors?.qty?.message && <p className="text-xs text-red-600 dark:text-red-400">{lineErrors.qty.message}</p>}
                  </div>
                  <div className="flex min-w-0 flex-col gap-1">
                    <label htmlFor={`${field.id}-price`} className="text-xs text-muted lg:sr-only">
                      {isSale ? t('editor.unitPrice') : t('editor.unitCost')}
                    </label>
                    <Input id={`${field.id}-price`} type="number" inputMode="decimal" min="0" step="0.01" invalid={!!lineErrors?.price} {...register(`${name}.${index}.price`)} />
                    {lineErrors?.price?.message ? (
                      <p className="text-xs text-red-600 dark:text-red-400">{lineErrors.price.message}</p>
                    ) : (
                      priceWarning && <p className="text-[11px] leading-tight text-amber-600">{priceWarning}</p>
                    )}
                  </div>
                  <div className="flex min-w-0 flex-col gap-1">
                    <label htmlFor={`${field.id}-discount`} className="text-xs text-muted lg:sr-only">
                      {t('editor.discount')}
                    </label>
                    <Input id={`${field.id}-discount`} type="number" inputMode="decimal" min="0" step="0.01" placeholder="0" invalid={!!lineErrors?.discount} {...register(`${name}.${index}.discount`)} />
                    {lineErrors?.discount?.message && <p className="text-xs text-red-600 dark:text-red-400">{lineErrors.discount.message}</p>}
                  </div>
                </div>

                {/* line total */}
                <div className="flex items-center justify-between rounded-lg bg-surface-2 px-3 py-2 lg:block lg:bg-transparent lg:px-0 lg:pt-2.5 lg:text-end">
                  <span className="text-xs text-muted lg:hidden">{t('editor.lineTotal')}</span>
                  <Money value={lineNet(line)} className="text-sm font-semibold text-fg" />
                </div>

                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="mt-1 hidden text-muted hover:text-red-600 lg:flex"
                  onClick={() => remove(index)}
                  disabled={fields.length === 1}
                  aria-label={t('editor.removeItem')}
                >
                  <Trash size={16} />
                </Button>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3">
        <Button variant="soft" size="sm" icon={Plus} onClick={() => append({ ...EMPTY_LINE })}>
          {t('editor.addItem')}
        </Button>
        <span className="text-xs text-muted">
          {t('editor.summary', { lines: formatNumber(fields.length), units: formatNumber(units, { decimals: qtyDecimals(units) }) })}
        </span>
      </div>
      {arrayError && (
        <p className="flex items-center gap-1.5 px-5 pb-3 text-xs font-medium text-red-600 dark:text-red-400" role="alert">
          <CircleExclamationPoint size={13} />
          {arrayError}
        </p>
      )}
    </div>
  );
}
