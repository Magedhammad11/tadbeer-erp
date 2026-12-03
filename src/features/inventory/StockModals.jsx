import { useEffect } from 'react';
import { useForm, Controller, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { SlidersHorizontal, ArrowLeftRight, Plus, Minus } from 'lucide-react';
import { Button, Combobox, FormField, Input, Modal, Select, Segmented, Textarea } from '@/components/ui';
import { useProductsLookup, useWarehouses } from '@/hooks/useLookups';
import { applyServerErrors } from '@/lib/errors';
import { formatNumber } from '@/lib/format';
import { useAdjustStock, useTransferStock, productHooks } from './hooks';

/** Increase / decrease stock of one product in one warehouse. */
export function AdjustStockModal({ open, onClose, product: initialProduct }) {
  const { t } = useTranslation('inventory');
  const { options: warehouseOptions, rows: warehouses } = useWarehouses();
  const { options: productOptions } = useProductsLookup({ enabled: open && !initialProduct });
  const adjust = useAdjustStock();

  const schema = z.object({
    productId: z.coerce.number({ message: t('common:validation.required') }).min(1, t('common:validation.required')),
    warehouseId: z.coerce.number().min(1, t('common:validation.required')),
    direction: z.enum(['increase', 'decrease']),
    qty: z.coerce.number({ message: t('common:validation.number') }).int(t('common:validation.number')).positive(t('common:validation.positive')),
    note: z.string().optional(),
  });

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { productId: '', warehouseId: '', direction: 'increase', qty: '', note: '' },
  });
  const { register, control, handleSubmit, reset, setError, formState: { errors } } = form;

  useEffect(() => {
    if (open) {
      reset({ productId: initialProduct?.id ?? '', warehouseId: warehouses.find((w) => w.isDefault)?.id ?? '', direction: 'increase', qty: '', note: '' });
    }
  }, [open, initialProduct, warehouses, reset]);

  const [productId, warehouseId, direction, qty] = useWatch({ control, name: ['productId', 'warehouseId', 'direction', 'qty'] });
  const { data: product } = productHooks.useOne(productId, { enabled: open && !!productId });
  const current = product && warehouseId ? Number(product.stock?.[String(warehouseId)] ?? 0) : null;
  const delta = (Number(qty) || 0) * (direction === 'decrease' ? -1 : 1);

  const onSubmit = (v) =>
    adjust.mutate(
      { productId: v.productId, warehouseId: v.warehouseId, qty: v.direction === 'decrease' ? -v.qty : v.qty, note: v.note },
      {
        onSuccess: () => {
          toast.success(t('adjust.success'));
          onClose();
        },
        onError: (e) => applyServerErrors(e, setError),
      },
    );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('adjust.title')}
      description={t('adjust.description')}
      icon={SlidersHorizontal}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common:actions.cancel')}
          </Button>
          <Button onClick={handleSubmit(onSubmit)} loading={adjust.isPending}>
            {t('common:actions.save')}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4" noValidate>
        {!initialProduct && (
          <FormField label={t('common:labels.product')} required error={errors.productId?.message}>
            <Controller control={control} name="productId" render={({ field }) => <Combobox value={field.value} onChange={field.onChange} options={productOptions} invalid={!!errors.productId} />} />
          </FormField>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label={t('common:labels.warehouse')} required error={errors.warehouseId?.message}>
            {(id) => <Select id={id} options={warehouseOptions} placeholder={t('common:actions.select')} invalid={!!errors.warehouseId} {...register('warehouseId')} />}
          </FormField>
          <FormField label={t('adjust.direction')}>
            <Controller
              control={control}
              name="direction"
              render={({ field }) => (
                <Segmented
                  value={field.value}
                  onChange={field.onChange}
                  className="w-full [&>button]:flex-1 [&>button]:justify-center"
                  options={[
                    { value: 'increase', label: t('adjust.increase'), icon: Plus },
                    { value: 'decrease', label: t('adjust.decrease'), icon: Minus },
                  ]}
                />
              )}
            />
          </FormField>
        </div>
        <FormField label={t('common:labels.quantity')} required error={errors.qty?.message}>
          {(id) => <Input id={id} type="number" min="1" inputMode="numeric" invalid={!!errors.qty} {...register('qty')} />}
        </FormField>
        {current !== null && (
          <div className="grid grid-cols-2 gap-3 rounded-xl bg-surface-2 p-3 text-sm">
            <div>
              <div className="text-xs text-muted">{t('adjust.current')}</div>
              <div className="text-lg font-semibold num">{formatNumber(current)}</div>
            </div>
            <div>
              <div className="text-xs text-muted">{t('adjust.after')}</div>
              <div className={`text-lg font-semibold num ${current + delta < 0 ? 'text-red-600' : 'text-emerald-600'}`}>{formatNumber(current + delta)}</div>
            </div>
          </div>
        )}
        <FormField label={t('adjust.reason')}>{(id) => <Textarea id={id} rows={2} placeholder={t('adjust.reasonPlaceholder')} {...register('note')} />}</FormField>
      </form>
    </Modal>
  );
}

/** Move stock between two warehouses. */
export function TransferStockModal({ open, onClose }) {
  const { t } = useTranslation('inventory');
  const { options: warehouseOptions } = useWarehouses();
  const { options: productOptions } = useProductsLookup({ enabled: open });
  const transfer = useTransferStock();

  const schema = z
    .object({
      productId: z.coerce.number().min(1, t('common:validation.required')),
      fromWarehouseId: z.coerce.number().min(1, t('common:validation.required')),
      toWarehouseId: z.coerce.number().min(1, t('common:validation.required')),
      qty: z.coerce.number({ message: t('common:validation.number') }).int().positive(t('common:validation.positive')),
      note: z.string().optional(),
    })
    .refine((v) => v.fromWarehouseId !== v.toWarehouseId, { path: ['toWarehouseId'], message: t('common:validation.same_warehouse') });

  const { register, control, handleSubmit, reset, setError, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { productId: '', fromWarehouseId: '', toWarehouseId: '', qty: '', note: '' },
  });

  useEffect(() => {
    if (open) reset({ productId: '', fromWarehouseId: '', toWarehouseId: '', qty: '', note: '' });
  }, [open, reset]);

  const [productId, fromWarehouseId] = useWatch({ control, name: ['productId', 'fromWarehouseId'] });
  const { data: product } = productHooks.useOne(productId, { enabled: open && !!productId });
  const available = product && fromWarehouseId ? Number(product.stock?.[String(fromWarehouseId)] ?? 0) : null;

  const onSubmit = (v) =>
    transfer.mutate(v, {
      onSuccess: () => {
        toast.success(t('transfer.success'));
        onClose();
      },
      onError: (e) => applyServerErrors(e, setError),
    });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('transfer.title')}
      description={t('transfer.description')}
      icon={ArrowLeftRight}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common:actions.cancel')}
          </Button>
          <Button onClick={handleSubmit(onSubmit)} loading={transfer.isPending}>
            {t('common:actions.confirm')}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4" noValidate>
        <FormField label={t('common:labels.product')} required error={errors.productId?.message}>
          <Controller control={control} name="productId" render={({ field }) => <Combobox value={field.value} onChange={field.onChange} options={productOptions} invalid={!!errors.productId} />} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label={t('transfer.from')} required error={errors.fromWarehouseId?.message}>
            {(id) => <Select id={id} options={warehouseOptions} placeholder={t('common:actions.select')} invalid={!!errors.fromWarehouseId} {...register('fromWarehouseId')} />}
          </FormField>
          <FormField label={t('transfer.to')} required error={errors.toWarehouseId?.message}>
            {(id) => <Select id={id} options={warehouseOptions} placeholder={t('common:actions.select')} invalid={!!errors.toWarehouseId} {...register('toWarehouseId')} />}
          </FormField>
        </div>
        <FormField
          label={t('common:labels.quantity')}
          required
          error={errors.qty?.message}
          hint={available !== null ? `${t('transfer.available')}: ${formatNumber(available)}` : undefined}
        >
          {(id) => <Input id={id} type="number" min="1" max={available ?? undefined} invalid={!!errors.qty} {...register('qty')} />}
        </FormField>
        <FormField label={t('common:labels.notes')}>{(id) => <Textarea id={id} rows={2} {...register('note')} />}</FormField>
      </form>
    </Modal>
  );
}
