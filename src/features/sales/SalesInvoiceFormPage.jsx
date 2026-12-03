import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useForm, useWatch, useFieldArray, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Save, Printer, UserRound, Package, Wallet, StickyNote, Info, TriangleExclamationPoint, CircleExclamationPoint, Phone } from 'lucide-react';
import { Button, Card, CardBody, CardHeader, Combobox, FormField, Input, Money, PageHeader, Segmented, Select, Switch, Textarea } from '@/components/ui';
import { useCustomersLookup, useProductsLookup, useSettings, useWarehouses } from '@/hooks/useLookups';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { applyServerErrors } from '@/lib/errors';
import { formatMoney, formatNumber, getCurrency, toDateInput } from '@/lib/format';
import { computeTotals, round2 } from '@/lib/invoice-math';
import { cn, localizedName } from '@/lib/utils';
import { useCreateSalesInvoice } from './hooks';
import { addDays, endOfDayIso, PAYMENT_METHODS, resolveDiscount, withCurrentTime } from './utils';
import { EMPTY_LINE, LineItemsEditor, lineItemSchema, toApiLines } from './components/LineItemsEditor';
import { TotalsCard, TotalRow } from './components/TotalsCard';

const DUE_TERMS = [0, 15, 30, 60];

function buildSchema(t, taxRate) {
  const required = t('common:validation.required');
  const number = t('common:validation.number');
  const min0 = t('common:validation.minValue', { min: 0 });
  return z
    .object({
      customerId: z.coerce.number({ message: required }).min(1, required),
      warehouseId: z.coerce.number({ message: required }).min(1, required),
      date: z.string().min(1, required),
      dueDate: z.string().min(1, required),
      items: z.array(lineItemSchema(t)).min(1, t('common:validation.atLeastOneItem')),
      discountType: z.enum(['amount', 'percent']),
      discountValue: z.coerce.number({ message: number }).min(0, min0),
      notes: z.string().optional(),
      paymentEnabled: z.boolean(),
      paymentMode: z.enum(['full', 'partial']),
      paymentAmount: z.coerce.number({ message: number }).min(0, min0),
      paymentMethod: z.string().min(1, required),
      paymentReference: z.string().optional(),
    })
    .superRefine((v, ctx) => {
      const { subtotal } = computeTotals(v.items);
      if (v.discountType === 'percent' && v.discountValue > 100) {
        ctx.addIssue({ code: 'custom', path: ['discountValue'], message: t('form.percentRange') });
      }
      if (v.discountType === 'amount' && v.discountValue > subtotal + 0.009) {
        ctx.addIssue({ code: 'custom', path: ['discountValue'], message: t('form.discountTooHigh') });
      }
      if (v.date && v.dueDate && v.dueDate < v.date) {
        ctx.addIssue({ code: 'custom', path: ['dueDate'], message: t('form.dueBeforeDate') });
      }
      if (v.paymentEnabled && v.paymentMode === 'partial') {
        const { total } = computeTotals(v.items, { discount: resolveDiscount(v.discountType, v.discountValue, subtotal), taxRate });
        if (!(v.paymentAmount > 0)) ctx.addIssue({ code: 'custom', path: ['paymentAmount'], message: t('common:validation.positive') });
        else if (v.paymentAmount > total + 0.009) ctx.addIssue({ code: 'custom', path: ['paymentAmount'], message: t('form.paymentExceeds', { total: formatMoney(total) }) });
      }
    });
}

export default function SalesInvoiceFormPage() {
  const { t, i18n } = useTranslation('sales');
  const lang = i18n.language;
  useDocumentTitle(t('form.title'));
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { data: settings } = useSettings();
  const taxRate = Number(settings?.taxRate ?? 0);
  const { options: warehouseOptions } = useWarehouses();
  const { rows: customers, options: customerOptions, isLoading: loadingCustomers } = useCustomersLookup();
  const create = useCreateSalesInvoice();
  const [shortages, setShortages] = useState(null);
  const [intent, setIntent] = useState('view');
  const itemsRef = useRef(null);

  const schema = useMemo(() => buildSchema(t, taxRate), [t, taxRate]);
  const today = toDateInput();

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    getValues,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      customerId: searchParams.get('customerId') ?? '',
      warehouseId: '',
      date: today,
      dueDate: addDays(today, 30),
      items: [{ ...EMPTY_LINE }],
      discountType: 'amount',
      discountValue: '',
      notes: '',
      paymentEnabled: false,
      paymentMode: 'full',
      paymentAmount: '',
      paymentMethod: 'cash',
      paymentReference: '',
    },
  });
  const fieldArray = useFieldArray({ control, name: 'items' });

  // Default warehouse from the company settings.
  useEffect(() => {
    if (settings?.defaultWarehouseId && !getValues('warehouseId')) setValue('warehouseId', String(settings.defaultWarehouseId));
  }, [settings, getValues, setValue]);

  const [customerId, warehouseId, date, dueDate, items, discountType, discountValue, paymentEnabled, paymentMode, paymentAmount] = useWatch({
    control,
    name: ['customerId', 'warehouseId', 'date', 'dueDate', 'items', 'discountType', 'discountValue', 'paymentEnabled', 'paymentMode', 'paymentAmount'],
  });
  const { rows: products, isLoading: loadingProducts } = useProductsLookup({ warehouseId, enabled: !!warehouseId });

  const customer = customers.find((c) => String(c.id) === String(customerId));
  const walkInCustomer = customers.find((c) => c.isWalkIn);
  const isWalkIn = !!customer?.isWalkIn;

  // Walk-in customers must pay the full amount at the time of sale.
  useEffect(() => {
    if (isWalkIn) {
      setValue('paymentEnabled', true);
      setValue('paymentMode', 'full');
    }
  }, [isWalkIn, setValue]);

  const lines = useMemo(() => items ?? [], [items]);
  const subtotal = computeTotals(lines).subtotal;
  const totals = computeTotals(lines, { discount: resolveDiscount(discountType, discountValue, subtotal), taxRate });
  const collecting = isWalkIn || paymentEnabled;
  const payNow = collecting ? (isWalkIn || paymentMode === 'full' ? totals.total : Math.min(Number(paymentAmount) || 0, totals.total)) : 0;
  const balanceDue = round2(totals.total - payNow);
  const creditLimit = Number(customer?.creditLimit) || 0;
  const creditExceeded = !!customer && !isWalkIn && creditLimit > 0 && Number(customer.balance || 0) + balanceDue > creditLimit;

  const shortageMap = useMemo(() => Object.fromEntries((shortages ?? []).map((s) => [String(s.productId), s])), [shortages]);
  const stockWarnings = lines.filter((l) => {
    const p = products.find((x) => String(x.id) === String(l?.productId));
    return p && Number(l.qty) > Number(p.available ?? 0);
  }).length;

  const onSubmit = (v, submitIntent) => {
    const sub = computeTotals(v.items).subtotal;
    const discount = resolveDiscount(v.discountType, v.discountValue, sub);
    const total = computeTotals(v.items, { discount, taxRate }).total;
    const walkIn = !!customers.find((c) => String(c.id) === String(v.customerId))?.isWalkIn;
    const amount = walkIn || v.paymentMode === 'full' ? total : v.paymentAmount;
    const pay = (walkIn || v.paymentEnabled) && amount > 0;

    setIntent(submitIntent);
    setShortages(null);
    create.mutate(
      {
        customerId: v.customerId,
        warehouseId: v.warehouseId,
        date: withCurrentTime(v.date),
        dueDate: endOfDayIso(v.dueDate),
        items: toApiLines(v.items),
        discount,
        notes: v.notes?.trim() ?? '',
        ...(pay ? { payment: { amount: round2(amount), method: v.paymentMethod, reference: v.paymentReference?.trim() ?? '' } } : {}),
      },
      {
        onSuccess: (invoice) => {
          toast.success(t('form.created', { number: invoice.number }));
          navigate(`/sales/invoices/${invoice.id}${submitIntent === 'print' ? '?print=1' : ''}`);
        },
        onError: (error) => {
          if (error?.code === 'INSUFFICIENT_STOCK') {
            setShortages(error.details?.shortages ?? []);
            itemsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else if (error?.code === 'WALKIN_MUST_PAY_FULL') {
            setError('paymentAmount', { type: 'server', message: t('errors:codes.WALKIN_MUST_PAY_FULL') });
          }
          applyServerErrors(error, setError);
        },
      },
    );
  };

  const submitWith = (submitIntent) => handleSubmit((v) => onSubmit(v, submitIntent));

  return (
    <form onSubmit={submitWith('view')} noValidate>
      <PageHeader
        backTo="/sales/invoices"
        title={t('form.title')}
        subtitle={t('form.subtitle')}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate(-1)} disabled={create.isPending}>
              {t('common:actions.cancel')}
            </Button>
            <Button variant="secondary" icon={Printer} onClick={submitWith('print')} loading={create.isPending && intent === 'print'} disabled={create.isPending}>
              {t('form.saveAndPrint')}
            </Button>
            <Button type="submit" icon={Save} loading={create.isPending && intent === 'view'} disabled={create.isPending}>
              {t('form.save')}
            </Button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-6">
          {/* customer & document info */}
          <Card>
            <CardHeader icon={UserRound} title={t('form.sections.customer')} subtitle={t('form.sections.customerHint')} />
            <CardBody className="grid gap-4 sm:grid-cols-2">
              <FormField
                label={t('common:labels.customer')}
                required
                error={errors.customerId?.message}
                className="sm:col-span-2"
                labelEnd={
                  walkInCustomer && !isWalkIn ? (
                    <button
                      type="button"
                      className="text-xs font-medium text-brand-600 hover:underline"
                      onClick={() => setValue('customerId', walkInCustomer.id, { shouldValidate: true, shouldDirty: true })}
                    >
                      {t('form.useWalkIn')}
                    </button>
                  ) : null
                }
              >
                <Controller
                  control={control}
                  name="customerId"
                  render={({ field }) => (
                    <Combobox
                      value={field.value}
                      onChange={(value) => field.onChange(value ?? '')}
                      options={customerOptions}
                      loading={loadingCustomers}
                      placeholder={t('form.selectCustomer')}
                      searchPlaceholder={t('form.searchCustomer')}
                      invalid={!!errors.customerId}
                    />
                  )}
                />
              </FormField>

              {customer && (
                <div className="sm:col-span-2">
                  {isWalkIn ? (
                    <div className="flex gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-3 text-sm text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200">
                      <Info size={16} className="mt-0.5 shrink-0" />
                      <span>{t('form.walkInNote')}</span>
                    </div>
                  ) : (
                    <div className="grid gap-3 rounded-xl bg-surface-2 p-3.5 sm:grid-cols-3">
                      <div className="min-w-0">
                        <div className="text-xs text-muted">{t('common:labels.phone')}</div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-sm font-medium text-fg">
                          <Phone size={13} className="text-subtle" />
                          {customer.phone ? <span className="num">{customer.phone}</span> : '-'}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-muted">{t('form.currentBalance')}</div>
                        <div className="mt-0.5">
                          <Money value={customer.balance} className={cn('text-sm font-semibold', customer.balance > 0 ? 'text-amber-600' : 'text-fg')} />
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-muted">{t('form.creditLimit')}</div>
                        <div className="mt-0.5">{creditLimit > 0 ? <Money value={creditLimit} className="text-sm font-semibold text-fg" /> : <span className="text-sm text-muted">{t('form.noLimit')}</span>}</div>
                      </div>
                      {creditExceeded && (
                        <p className="flex items-start gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-300 sm:col-span-3">
                          <TriangleExclamationPoint size={14} className="mt-px shrink-0" />
                          {t('form.creditExceeded', { amount: formatMoney(Number(customer.balance || 0) + balanceDue - creditLimit) })}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              <FormField label={t('common:labels.warehouse')} required error={errors.warehouseId?.message} hint={t('form.warehouseHint')}>
                {(id) => (
                  <Select
                    id={id}
                    options={warehouseOptions}
                    placeholder={t('common:actions.select')}
                    invalid={!!errors.warehouseId}
                    {...register('warehouseId', { onChange: () => setShortages(null) })}
                  />
                )}
              </FormField>
              <FormField label={t('form.invoiceDate')} required error={errors.date?.message}>
                {(id) => <Input id={id} type="date" max={today} invalid={!!errors.date} {...register('date')} />}
              </FormField>
              <FormField label={t('common:labels.dueDate')} required error={errors.dueDate?.message} className="sm:col-span-2">
                {(id) => (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <Input id={id} type="date" min={date || undefined} className="sm:w-56" invalid={!!errors.dueDate} {...register('dueDate')} />
                    <div className="flex flex-wrap gap-1.5">
                      {DUE_TERMS.map((days) => {
                        const value = addDays(date || today, days);
                        const active = dueDate === value;
                        return (
                          <button
                            key={days}
                            type="button"
                            onClick={() => setValue('dueDate', value, { shouldValidate: true, shouldDirty: true })}
                            className={cn(
                              'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                              active ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300' : 'border-line-strong text-muted hover:border-brand-300 hover:text-fg',
                            )}
                          >
                            {days === 0 ? t('form.dueImmediately') : t('plural.days', { count: days, n: days })}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </FormField>
            </CardBody>
          </Card>

          {/* lines */}
          <Card ref={itemsRef} className="scroll-mt-24">
            <CardHeader icon={Package} title={t('form.sections.items')} subtitle={t('form.sections.itemsHint')} />
            {shortages?.length > 0 && (
              <div className="mx-5 mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200" role="alert">
                <div className="flex items-center gap-2 font-semibold">
                  <CircleExclamationPoint size={16} />
                  {t('form.shortageTitle')}
                </div>
                <ul className="mt-2 flex flex-col gap-1 ps-6 text-xs">
                  {shortages.map((s) => (
                    <li key={s.productId} className="list-disc">
                      {t('form.shortageLine', { name: localizedName(s, lang), requested: formatNumber(s.requested), available: formatNumber(s.available) })}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {!shortages?.length && stockWarnings > 0 && (
              <div className="mx-5 mb-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                <TriangleExclamationPoint size={15} className="shrink-0" />
                {t('form.stockWarning')}
              </div>
            )}
            <LineItemsEditor
              control={control}
              register={register}
              setValue={setValue}
              errors={errors}
              fieldArray={fieldArray}
              products={products}
              loading={loadingProducts}
              mode="sale"
              shortages={shortageMap}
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

        {/* side column */}
        <div className="flex flex-col gap-6 xl:sticky xl:top-20 xl:self-start">
          <TotalsCard totals={totals} taxRate={taxRate} control={control} register={register} errors={errors}>
            {collecting && payNow > 0 && (
              <div className="flex flex-col gap-2 rounded-xl bg-surface-2 p-3">
                <TotalRow label={t('form.paidNow')} value={payNow} valueClassName="text-emerald-600" />
                <TotalRow label={t('form.balanceDue')} value={balanceDue} valueClassName={cn('font-semibold', balanceDue > 0 ? 'text-amber-600' : 'text-fg')} />
              </div>
            )}
          </TotalsCard>

          <Card>
            <CardHeader icon={Wallet} title={t('form.sections.payment')} subtitle={t('form.sections.paymentHint')} />
            <CardBody className="flex flex-col gap-4">
              <Controller
                control={control}
                name="paymentEnabled"
                render={({ field }) => (
                  <Switch
                    checked={collecting}
                    disabled={isWalkIn}
                    onChange={field.onChange}
                    label={t('form.collectNow')}
                    description={isWalkIn ? t('form.collectRequired') : t('form.collectHint')}
                  />
                )}
              />

              {collecting && (
                <div className="flex flex-col gap-4 border-t border-line pt-4">
                  {!isWalkIn && (
                    <Controller
                      control={control}
                      name="paymentMode"
                      render={({ field }) => (
                        <Segmented
                          value={field.value}
                          onChange={field.onChange}
                          className="w-full [&>button]:flex-1 [&>button]:justify-center"
                          options={[
                            { value: 'full', label: t('form.payFull') },
                            { value: 'partial', label: t('form.payPartial') },
                          ]}
                        />
                      )}
                    />
                  )}
                  {!isWalkIn && paymentMode === 'partial' ? (
                    <FormField label={t('common:labels.amount')} required error={errors.paymentAmount?.message}>
                      {(id) => <Input id={id} type="number" inputMode="decimal" min="0" step="0.01" endAddon={getCurrency()} invalid={!!errors.paymentAmount} {...register('paymentAmount')} />}
                    </FormField>
                  ) : (
                    <div className="flex items-center justify-between rounded-xl bg-emerald-500/10 px-3.5 py-2.5 text-sm">
                      <span className="text-emerald-700 dark:text-emerald-300">{t('form.amountToCollect')}</span>
                      <Money value={totals.total} className="font-bold text-emerald-700 dark:text-emerald-300" />
                    </div>
                  )}
                  {errors.paymentAmount?.message && (isWalkIn || paymentMode === 'full') && <p className="text-xs text-red-600 dark:text-red-400">{errors.paymentAmount.message}</p>}
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
                    <FormField label={t('common:labels.method')} required>
                      {(id) => <Select id={id} options={PAYMENT_METHODS.map((m) => ({ value: m, label: t(`common:paymentMethods.${m}`) }))} {...register('paymentMethod')} />}
                    </FormField>
                    <FormField label={t('common:labels.reference')} hint={t('form.referenceHint')}>
                      {(id) => <Input id={id} dir="ltr" {...register('paymentReference')} />}
                    </FormField>
                  </div>
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </form>
  );
}
