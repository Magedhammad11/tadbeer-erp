import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { useForm, useWatch, useFieldArray, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Save, Send, Truck, Package, StickyNote, Sparkles, Lock, Info, Phone, UserRound, CalendarClock } from 'lucide-react';
import { Button, Card, CardBody, CardHeader, Combobox, EmptyState, FormField, FullPageLoader, Input, LinkButton, Money, PageHeader, Select, StatusBadge, Textarea } from '@/components/ui';
import { useProductsLookup, useSettings, useSuppliersLookup, useWarehouses } from '@/hooks/useLookups';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { applyServerErrors } from '@/lib/errors';
import { formatDate, toDateInput } from '@/lib/format';
import { computeTotals } from '@/lib/invoice-math';
import { localizedName } from '@/lib/utils';
import NotFoundPage from '@/features/errors/NotFoundPage';
import { EMPTY_LINE, LineItemsEditor, lineItemSchema, toApiLines } from '@/features/sales/components/LineItemsEditor';
import { TotalsCard } from '@/features/sales/components/TotalsCard';
import { addDays, middayIso, resolveDiscount, withCurrentTime } from '@/features/sales/utils';
import { isEditable, usePurchaseOrder, useSavePurchaseOrder } from './hooks';

function buildSchema(t) {
  const required = t('common:validation.required');
  const number = t('common:validation.number');
  return z
    .object({
      supplierId: z.coerce.number({ message: required }).min(1, required),
      warehouseId: z.coerce.number({ message: required }).min(1, required),
      date: z.string().min(1, required),
      expectedDate: z.string().min(1, required),
      items: z.array(lineItemSchema(t)).min(1, t('common:validation.atLeastOneItem')),
      discountType: z.enum(['amount', 'percent']),
      discountValue: z.coerce.number({ message: number }).min(0, t('common:validation.minValue', { min: 0 })),
      notes: z.string().optional(),
    })
    .superRefine((v, ctx) => {
      const { subtotal } = computeTotals(v.items);
      if (v.discountType === 'percent' && v.discountValue > 100) ctx.addIssue({ code: 'custom', path: ['discountValue'], message: t('sales:form.percentRange') });
      if (v.discountType === 'amount' && v.discountValue > subtotal + 0.009) ctx.addIssue({ code: 'custom', path: ['discountValue'], message: t('sales:form.discountTooHigh') });
      if (v.date && v.expectedDate && v.expectedDate < v.date) ctx.addIssue({ code: 'custom', path: ['expectedDate'], message: t('form.expectedBeforeDate') });
    });
}

const toFormValues = (po) => ({
  supplierId: po.supplierId,
  warehouseId: String(po.warehouseId),
  date: toDateInput(po.date),
  expectedDate: toDateInput(po.expectedDate ?? po.date),
  items: po.items.map((i) => ({ productId: i.productId, qty: i.qty, price: i.price, discount: i.discount || '' })),
  discountType: 'amount',
  discountValue: po.discount || '',
  notes: po.notes ?? '',
});

export default function PurchaseOrderFormPage() {
  const { id } = useParams();
  const isEdit = !!id;
  const { t, i18n } = useTranslation('purchases');
  const lang = i18n.language;
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { data: settings } = useSettings();
  const taxRate = Number(settings?.taxRate ?? 0);
  const { options: warehouseOptions } = useWarehouses();
  const { rows: suppliers, options: supplierOptions, isLoading: loadingSuppliers } = useSuppliersLookup();
  const { data: order, isLoading: loadingOrder, error: orderError } = usePurchaseOrder(id);
  const save = useSavePurchaseOrder();
  const [intent, setIntent] = useState(null);
  const loadedId = useRef(null);

  useDocumentTitle(isEdit ? t('form.editTitle', { number: order?.number ?? '' }) : t('form.newTitle'));
  const schema = useMemo(() => buildSchema(t), [t]);
  const today = toDateInput();

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    setError,
    getValues,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      supplierId: searchParams.get('supplierId') ?? '',
      warehouseId: '',
      date: today,
      expectedDate: addDays(today, 7),
      items: [{ ...EMPTY_LINE }],
      discountType: 'amount',
      discountValue: '',
      notes: '',
    },
  });
  const fieldArray = useFieldArray({ control, name: 'items' });

  // Load the order once (later refetches must not wipe the user's edits).
  useEffect(() => {
    if (order && loadedId.current !== order.id) {
      loadedId.current = order.id;
      reset(toFormValues(order));
    }
  }, [order, reset]);

  // New order: default warehouse from the settings.
  useEffect(() => {
    if (!isEdit && settings?.defaultWarehouseId && !getValues('warehouseId')) setValue('warehouseId', String(settings.defaultWarehouseId));
  }, [isEdit, settings, getValues, setValue]);

  const [supplierId, warehouseId, items, discountType, discountValue] = useWatch({ control, name: ['supplierId', 'warehouseId', 'items', 'discountType', 'discountValue'] });
  const { rows: products, isLoading: loadingProducts } = useProductsLookup({ warehouseId, enabled: !!warehouseId });
  const supplier = suppliers.find((s) => String(s.id) === String(supplierId));

  const lines = useMemo(() => items ?? [], [items]);
  const subtotal = computeTotals(lines).subtotal;
  const totals = computeTotals(lines, { discount: resolveDiscount(discountType, discountValue, subtotal), taxRate });

  // Snapshots of the order's products so lines stay readable if a product was deactivated.
  const extraProducts = useMemo(
    () => (order?.items ?? []).map((i) => ({ id: i.productId, name: i.name, nameEn: i.nameEn, sku: i.sku, unit: i.unit, cost: i.price })),
    [order],
  );

  /** Adds the products at / below their minimum stock in the chosen warehouse (preferring the supplier's categories). */
  const suggestLowStock = () => {
    const used = new Set(lines.map((l) => String(l?.productId)));
    const categories = supplier?.categoryIds?.length ? new Set(supplier.categoryIds.map(String)) : null;
    const candidates = products.filter(
      (p) => !used.has(String(p.id)) && Number(p.available ?? 0) <= Number(p.minStock ?? 0) && (!categories || categories.has(String(p.categoryId))),
    );
    if (candidates.length === 0) {
      toast.info(t('form.noLowStock'));
      return;
    }
    const newLines = candidates.map((p) => ({ productId: p.id, qty: Math.max(Number(p.minStock) * 2 - Number(p.available ?? 0), 1), price: p.cost, discount: '' }));
    // replace a single empty starter line instead of keeping it
    if (lines.length === 1 && !lines[0]?.productId) fieldArray.replace(newLines);
    else fieldArray.append(newLines);
    toast.success(t('form.lowStockAdded', { count: candidates.length, n: candidates.length }));
  };

  const onSubmit = (v, status) => {
    const sub = computeTotals(v.items).subtotal;
    const keepDate = isEdit && order && v.date === toDateInput(order.date);
    setIntent(status);
    save.mutate(
      {
        id,
        values: {
          supplierId: v.supplierId,
          warehouseId: v.warehouseId,
          date: keepDate ? order.date : withCurrentTime(v.date),
          expectedDate: middayIso(v.expectedDate),
          items: toApiLines(v.items),
          discount: resolveDiscount(v.discountType, v.discountValue, sub),
          notes: v.notes?.trim() ?? '',
          status,
        },
      },
      {
        onSuccess: (po) => {
          toast.success(isEdit ? t('form.updated', { number: po.number }) : status === 'draft' ? t('form.draftSaved', { number: po.number }) : t('form.placed', { number: po.number }));
          navigate(`/purchases/orders/${po.id}`);
        },
        onError: (error) => applyServerErrors(error, setError),
      },
    );
  };
  const submitAs = (status) => handleSubmit((v) => onSubmit(v, status));

  if (isEdit && loadingOrder) return <FullPageLoader />;
  if (isEdit && (orderError?.status === 404 || (!orderError && !order))) return <NotFoundPage />;

  if (isEdit && order && !isEditable(order)) {
    return (
      <div>
        <PageHeader backTo={`/purchases/orders/${id}`} title={t('form.editTitle', { number: order.number })} badge={<StatusBadge type="po" status={order.status} />} />
        <Card>
          <EmptyState
            icon={Lock}
            title={t('form.lockedTitle')}
            description={t('form.lockedText', { status: t(`common:poStatus.${order.status}`) })}
            action={
              <LinkButton to={`/purchases/orders/${id}`} variant="secondary">
                {t('form.backToOrder')}
              </LinkButton>
            }
          />
        </Card>
      </div>
    );
  }

  const isOrdered = isEdit && order?.status === 'ordered';
  const pending = save.isPending;

  return (
    <form onSubmit={submitAs(isOrdered ? 'ordered' : 'draft')} noValidate>
      <PageHeader
        backTo={isEdit ? `/purchases/orders/${id}` : '/purchases/orders'}
        title={isEdit ? t('form.editTitle', { number: order?.number ?? '' }) : t('form.newTitle')}
        subtitle={isEdit ? t('form.editSubtitle') : t('form.newSubtitle')}
        badge={isEdit && order ? <StatusBadge type="po" status={order.status} /> : null}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate(-1)} disabled={pending}>
              {t('common:actions.cancel')}
            </Button>
            {isOrdered ? (
              <Button type="submit" icon={Save} loading={pending} disabled={!isDirty}>
                {t('common:actions.saveChanges')}
              </Button>
            ) : (
              <>
                <Button type="submit" variant="secondary" icon={Save} loading={pending && intent === 'draft'} disabled={pending}>
                  {t('form.saveDraft')}
                </Button>
                <Button icon={Send} onClick={submitAs('ordered')} loading={pending && intent === 'ordered'} disabled={pending}>
                  {t('form.savePlace')}
                </Button>
              </>
            )}
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardHeader icon={Truck} title={t('form.sections.order')} subtitle={t('form.sections.orderHint')} />
            <CardBody className="grid gap-4 sm:grid-cols-2">
              <FormField label={t('common:labels.supplier')} required error={errors.supplierId?.message} className="sm:col-span-2">
                <Controller
                  control={control}
                  name="supplierId"
                  render={({ field }) => (
                    <Combobox
                      value={field.value}
                      onChange={(value) => field.onChange(value ?? '')}
                      options={supplierOptions}
                      loading={loadingSuppliers}
                      placeholder={t('form.selectSupplier')}
                      searchPlaceholder={t('form.searchSupplier')}
                      invalid={!!errors.supplierId}
                    />
                  )}
                />
              </FormField>
              <FormField label={t('form.deliverTo')} required error={errors.warehouseId?.message} hint={t('form.warehouseHint')}>
                {(fid) => <Select id={fid} options={warehouseOptions} placeholder={t('common:actions.select')} invalid={!!errors.warehouseId} {...register('warehouseId')} />}
              </FormField>
              <FormField label={t('form.orderDate')} required error={errors.date?.message}>
                {(fid) => <Input id={fid} type="date" invalid={!!errors.date} {...register('date')} />}
              </FormField>
              <FormField label={t('form.expectedDate')} required error={errors.expectedDate?.message} hint={t('form.expectedHint')}>
                {(fid) => <Input id={fid} type="date" invalid={!!errors.expectedDate} {...register('expectedDate')} />}
              </FormField>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              icon={Package}
              title={t('form.sections.items')}
              subtitle={t('form.sections.itemsHint')}
              actions={
                <Button variant="soft" size="sm" icon={Sparkles} onClick={suggestLowStock} disabled={!warehouseId || loadingProducts}>
                  {t('form.suggestLowStock')}
                </Button>
              }
            />
            <LineItemsEditor
              control={control}
              register={register}
              setValue={setValue}
              errors={errors}
              fieldArray={fieldArray}
              products={products}
              extraProducts={extraProducts}
              loading={loadingProducts}
              mode="purchase"
              noWarehouse={!warehouseId}
            />
          </Card>

          <Card>
            <CardHeader icon={StickyNote} title={t('common:labels.notes')} subtitle={t('form.notesHint')} />
            <CardBody>
              <Textarea rows={3} placeholder={t('form.notesPlaceholder')} aria-label={t('common:labels.notes')} {...register('notes')} />
            </CardBody>
          </Card>
        </div>

        <div className="flex flex-col gap-6 xl:sticky xl:top-20 xl:self-start">
          <TotalsCard totals={totals} taxRate={taxRate} control={control} register={register} errors={errors} />

          <Card>
            <CardHeader icon={UserRound} title={t('form.supplierCard')} />
            <CardBody>
              {supplier ? (
                <div className="flex flex-col gap-3 text-sm">
                  <div>
                    <div className="font-semibold text-fg">{localizedName(supplier, lang)}</div>
                    <div className="text-xs text-muted">
                      <span className="num">{supplier.code}</span>
                    </div>
                  </div>
                  <dl className="grid grid-cols-2 gap-3">
                    <div>
                      <dt className="text-xs text-muted">{t('form.contactPerson')}</dt>
                      <dd className="mt-0.5 font-medium text-fg">{supplier.contactPerson || '-'}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">{t('common:labels.phone')}</dt>
                      <dd className="mt-0.5 flex items-center gap-1.5 font-medium text-fg">
                        <Phone size={13} className="text-subtle" />
                        {supplier.phone ? <span className="num">{supplier.phone}</span> : '-'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">{t('form.paymentTerms')}</dt>
                      <dd className="mt-0.5 font-medium text-fg">{t('sales:plural.days', { count: supplier.paymentTermsDays ?? 30, n: supplier.paymentTermsDays ?? 30 })}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">{t('form.supplierBalance')}</dt>
                      <dd className="mt-0.5">
                        <Money value={supplier.balance} className={supplier.balance > 0 ? 'font-semibold text-amber-600' : 'font-semibold text-fg'} />
                      </dd>
                    </div>
                  </dl>
                  <p className="flex gap-2 rounded-xl bg-surface-2 px-3 py-2.5 text-xs text-muted">
                    <CalendarClock size={14} className="mt-px shrink-0" />
                    {t('form.dueAfterReceipt', { duration: t('sales:plural.days', { count: supplier.paymentTermsDays ?? 30, n: supplier.paymentTermsDays ?? 30 }) })}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-muted">{t('form.noSupplier')}</p>
              )}
            </CardBody>
          </Card>

          <p className="flex gap-2 px-1 text-xs text-muted">
            <Info size={14} className="mt-px shrink-0" />
            {isEdit && order ? t('form.editNote', { date: formatDate(order.createdAt ?? order.date) }) : t('form.stockNote')}
          </p>
        </div>
      </div>
    </form>
  );
}
