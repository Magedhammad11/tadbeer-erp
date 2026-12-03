import { useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useForm, useWatch, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Save, Barcode, Info, TriangleExclamationPoint } from 'lucide-react';
import { Button, Card, CardBody, CardHeader, FormField, Input, Select, Switch, Textarea, PageHeader, FullPageLoader } from '@/components/ui';
import { useCategories, useWarehouses } from '@/hooks/useLookups';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { applyServerErrors } from '@/lib/errors';
import { formatPercent, getCurrency } from '@/lib/format';
import { localizedName } from '@/lib/utils';
import { productHooks } from './hooks';

const UNITS = ['pcs', 'box', 'ream', 'carton', 'roll', 'pack', 'kg', 'liter', 'meter'];

/** Advanced form: zod schema, cross-field rules, computed margin, server-side errors mapped to fields. */
function buildSchema(t) {
  const required = t('common:validation.required');
  const money = z.coerce.number({ message: t('common:validation.number') }).min(0, t('common:validation.minValue', { min: 0 }));
  return z.object({
    name: z.string().trim().min(2, t('common:validation.minLength', { min: 2 })),
    nameEn: z.string().trim().optional(),
    sku: z.string().trim().min(1, required).regex(/^[A-Za-z0-9-]+$/, t('common:validation.invalid')),
    barcode: z.string().trim().regex(/^\d{8,14}$/, t('common:validation.invalid')).or(z.literal('')),
    categoryId: z.coerce.number({ message: required }).min(1, required),
    unit: z.string().min(1, required),
    cost: money,
    price: money,
    minStock: z.coerce.number({ message: t('common:validation.number') }).int().min(0, t('common:validation.minValue', { min: 0 })),
    description: z.string().optional(),
    active: z.boolean(),
    openingStock: z.record(z.string(), z.coerce.number().int().min(0, t('common:validation.minValue', { min: 0 }))).optional(),
  });
}

function randomBarcode() {
  const base = `622${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`;
  const sum = base.split('').reduce((s, d, i) => s + Number(d) * (i % 2 === 0 ? 1 : 3), 0);
  return base + ((10 - (sum % 10)) % 10);
}

export default function ProductFormPage() {
  const { id } = useParams();
  const isEdit = !!id;
  const { t, i18n } = useTranslation('inventory');
  const navigate = useNavigate();
  const { options: categoryOptions } = useCategories();
  const { rows: warehouses } = useWarehouses();
  const { data: product, isLoading } = productHooks.useOne(id);
  const save = productHooks.useSave();

  useDocumentTitle(isEdit ? t('products.edit') : t('products.newTitle'));
  const schema = useMemo(() => buildSchema(t), [t]);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    setError,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: '', nameEn: '', sku: '', barcode: '', categoryId: '', unit: 'pcs', cost: '', price: '', minStock: 10, description: '', active: true, openingStock: {} },
  });

  useEffect(() => {
    if (product) {
      reset({
        name: product.name,
        nameEn: product.nameEn ?? '',
        sku: product.sku,
        barcode: product.barcode ?? '',
        categoryId: product.categoryId,
        unit: product.unit,
        cost: product.cost,
        price: product.price,
        minStock: product.minStock,
        description: product.description ?? '',
        active: product.active,
        openingStock: {},
      });
    }
  }, [product, reset]);

  const [cost, price] = useWatch({ control, name: ['cost', 'price'] });
  const margin = Number(price) > 0 ? ((Number(price) - Number(cost)) / Number(price)) * 100 : null;
  const belowCost = Number(price) > 0 && Number(cost) > Number(price);

  const onSubmit = (values) =>
    save.mutate(
      { id, values },
      {
        onSuccess: (saved) => {
          toast.success(isEdit ? t('common:toast.updated') : t('common:toast.created'));
          navigate(`/inventory/products/${saved.id}`);
        },
        onError: (error) => applyServerErrors(error, setError),
      },
    );

  if (isEdit && isLoading) return <FullPageLoader />;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <PageHeader
        backTo={isEdit ? `/inventory/products/${id}` : '/inventory/products'}
        title={isEdit ? t('products.editTitle', { name: localizedName(product, i18n.language) }) : t('products.newTitle')}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate(-1)}>
              {t('common:actions.cancel')}
            </Button>
            <Button type="submit" icon={Save} loading={save.isPending} disabled={isEdit && !isDirty}>
              {t('common:actions.save')}
            </Button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="flex flex-col gap-6 xl:col-span-2">
          <Card>
            <CardHeader title={t('products.sections.basic')} subtitle={t('products.sections.basicHint')} />
            <CardBody className="grid gap-4 sm:grid-cols-2">
              <FormField label={t('common:labels.nameAr')} required error={errors.name?.message}>
                {(fid) => <Input id={fid} invalid={!!errors.name} {...register('name')} />}
              </FormField>
              <FormField label={t('common:labels.nameEn')} error={errors.nameEn?.message}>
                {(fid) => <Input id={fid} dir="ltr" {...register('nameEn')} />}
              </FormField>
              <FormField label={t('common:labels.sku')} required error={errors.sku?.message}>
                {(fid) => <Input id={fid} dir="ltr" className="uppercase" invalid={!!errors.sku} {...register('sku')} />}
              </FormField>
              <FormField
                label={t('common:labels.barcode')}
                error={errors.barcode?.message}
                labelEnd={
                  <button type="button" onClick={() => setValue('barcode', randomBarcode(), { shouldDirty: true, shouldValidate: true })} className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline">
                    <Barcode size={13} />
                    {t('products.fields.generateBarcode')}
                  </button>
                }
              >
                {(fid) => <Input id={fid} dir="ltr" inputMode="numeric" invalid={!!errors.barcode} {...register('barcode')} />}
              </FormField>
              <FormField label={t('common:labels.category')} required error={errors.categoryId?.message}>
                {(fid) => <Select id={fid} options={categoryOptions} placeholder={t('common:actions.select')} invalid={!!errors.categoryId} {...register('categoryId')} />}
              </FormField>
              <FormField label={t('common:labels.unit')} required error={errors.unit?.message}>
                {(fid) => <Select id={fid} options={UNITS.map((u) => ({ value: u, label: t(`common:units.${u}`) }))} {...register('unit')} />}
              </FormField>
              <FormField label={t('products.fields.description')} className="sm:col-span-2">
                {(fid) => <Textarea id={fid} rows={3} {...register('description')} />}
              </FormField>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title={t('products.sections.pricing')} subtitle={t('products.sections.pricingHint')} />
            <CardBody className="grid gap-4 sm:grid-cols-3">
              <FormField label={t('common:labels.cost')} required error={errors.cost?.message}>
                {(fid) => <Input id={fid} type="number" step="0.01" min="0" endAddon={getCurrency()} invalid={!!errors.cost} {...register('cost')} />}
              </FormField>
              <FormField label={t('common:labels.price')} required error={errors.price?.message}>
                {(fid) => <Input id={fid} type="number" step="0.01" min="0" endAddon={getCurrency()} invalid={!!errors.price} {...register('price')} />}
              </FormField>
              <FormField label={t('products.margin')}>
                <div className={`flex h-10 items-center rounded-lg border border-dashed px-3 text-sm font-semibold num ${margin === null ? 'text-subtle' : margin < 0 ? 'border-red-300 text-red-600' : 'border-emerald-300 text-emerald-600'}`}>
                  {margin === null ? '-' : formatPercent(margin)}
                </div>
              </FormField>
              {belowCost && (
                <p className="flex items-center gap-1.5 text-xs text-amber-600 sm:col-span-3">
                  <TriangleExclamationPoint size={14} />
                  {t('products.fields.priceBelowCost')}
                </p>
              )}
            </CardBody>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title={t('products.sections.status')} />
            <CardBody>
              <Controller
                control={control}
                name="active"
                render={({ field }) => <Switch checked={field.value} onChange={field.onChange} label={t('products.fields.active')} description={t('products.fields.activeHint')} />}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title={t('products.sections.stock')} subtitle={t('products.sections.stockHint')} />
            <CardBody className="grid gap-4">
              <FormField label={t('products.minStock')} required error={errors.minStock?.message} hint={t('products.fields.minStockHint')}>
                {(fid) => <Input id={fid} type="number" min="0" invalid={!!errors.minStock} {...register('minStock')} />}
              </FormField>
              {!isEdit ? (
                <div className="grid gap-3 rounded-xl bg-surface-2 p-3">
                  <div className="text-sm font-medium text-fg">{t('products.fields.openingStock')}</div>
                  {warehouses.map((w) => (
                    <FormField key={w.id} label={localizedName(w, i18n.language)} error={errors.openingStock?.[w.id]?.message}>
                      {(fid) => <Input id={fid} type="number" min="0" size="sm" placeholder="0" {...register(`openingStock.${w.id}`)} />}
                    </FormField>
                  ))}
                  <p className="flex gap-1.5 text-xs text-muted">
                    <Info size={14} className="mt-0.5 shrink-0" />
                    {t('products.fields.openingStockHint')}
                  </p>
                </div>
              ) : (
                <p className="flex gap-1.5 rounded-xl bg-surface-2 p-3 text-xs text-muted">
                  <Info size={14} className="mt-0.5 shrink-0" />
                  {t('products.fields.openingStockHint')}
                </p>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </form>
  );
}
