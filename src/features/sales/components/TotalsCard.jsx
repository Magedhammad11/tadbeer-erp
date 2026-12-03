import { Controller } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Calculator } from 'lucide-react';
import { Card, CardBody, CardHeader, Input, Money, Segmented } from '@/components/ui';
import { formatNumber, getCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';
import { qtyDecimals } from '../utils';

/** One label / amount row of a totals panel. */
export function TotalRow({ label, value, hint, className, valueClassName }) {
  return (
    <div className={cn('flex items-center justify-between gap-3 text-sm', className)}>
      <span className="text-muted">
        {label}
        {hint && <span className="ms-1 text-xs text-subtle">{hint}</span>}
      </span>
      <Money value={value} className={cn('font-medium text-fg', valueClassName)} />
    </div>
  );
}

/**
 * Live totals of an invoice / purchase order form, with the invoice-level discount
 * entered as an amount or a percentage (fields: discountType, discountValue).
 * `totals` comes from computeTotals(items, { discount, taxRate }).
 */
export function TotalsCard({ totals, taxRate, control, register, errors, children, title }) {
  const { t } = useTranslation('sales');
  return (
    <Card>
      <CardHeader icon={Calculator} title={title ?? t('totals.title')} subtitle={t('plural.units', { count: totals.itemsCount, n: formatNumber(totals.itemsCount, { decimals: qtyDecimals(totals.itemsCount) }) })} />
      <CardBody className="flex flex-col gap-3">
        <TotalRow label={t('common:labels.subtotal')} value={totals.subtotal} />

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="invoice-discount" className="text-sm text-muted">
              {t('totals.invoiceDiscount')}
            </label>
            <div className="flex items-center gap-2">
              <Controller
                control={control}
                name="discountType"
                render={({ field }) => (
                  <Segmented
                    size="sm"
                    value={field.value}
                    onChange={field.onChange}
                    options={[
                      { value: 'amount', label: getCurrency() },
                      { value: 'percent', label: '%' },
                    ]}
                  />
                )}
              />
              <Input id="invoice-discount" size="sm" type="number" inputMode="decimal" min="0" step="0.01" placeholder="0" className="w-24" invalid={!!errors.discountValue} {...register('discountValue')} />
            </div>
          </div>
          {errors.discountValue?.message ? (
            <p className="text-xs text-red-600 dark:text-red-400">{errors.discountValue.message}</p>
          ) : (
            totals.discount > 0 && (
              <div className="flex justify-end">
                <Money value={-totals.discount} className="text-xs font-medium text-red-600" />
              </div>
            )
          )}
        </div>

        <TotalRow label={t('totals.tax', { rate: formatNumber(taxRate, { decimals: Number.isInteger(Number(taxRate)) ? 0 : 2 }) })} value={totals.tax} />

        <div className="mt-1 flex items-end justify-between gap-3 border-t border-dashed border-line-strong pt-4">
          <span className="text-sm font-semibold text-fg">{t('common:labels.grandTotal')}</span>
          <Money value={totals.total} className="text-2xl font-bold tracking-tight text-brand-600 dark:text-brand-300" />
        </div>
        {children}
      </CardBody>
    </Card>
  );
}
