import { useEffect, useMemo, useRef } from 'react';
import { useForm, Controller, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Wallet, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { invoicesService, paymentsService } from '@/api/services';
import { qk, TRANSACTION_KEYS } from '@/api/queryKeys';
import { Button, Combobox, FormField, Input, Modal, Segmented, Select, Textarea, Money } from '@/components/ui';
import { applyServerErrors } from '@/lib/errors';
import { formatMoney, toDateInput, getCurrency } from '@/lib/format';
import { round2 } from '@/lib/invoice-math';
import { cn, localizedName } from '@/lib/utils';
import { PAYMENT_METHODS } from './hooks';

/**
 * Records a customer receipt (sales invoice) or a supplier payment (received purchase order).
 *
 * <RecordPaymentModal open onClose invoice={{ type: 'sale' | 'purchase', id, number, remaining, partyName }} />
 * Without `invoice`, the user picks the type and an open invoice first.
 * Props: open, onClose, invoice?, defaultType? ('sale' | 'purchase'), onSuccess?(payment)
 */
export function RecordPaymentModal({ open, onClose, invoice, defaultType = 'sale', onSuccess }) {
  const { t, i18n } = useTranslation('finance');
  const qc = useQueryClient();

  const schema = z.object({
    invoiceType: z.enum(['sale', 'purchase']),
    invoiceId: z.coerce.number({ message: t('common:validation.required') }).min(1, t('common:validation.required')),
    amount: z.coerce.number({ message: t('common:validation.number') }).positive(t('common:validation.positive')),
    method: z.string().min(1),
    date: z.string().min(1, t('common:validation.required')),
    reference: z.string().optional(),
    notes: z.string().optional(),
  });

  const { register, control, handleSubmit, reset, setValue, setError, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { invoiceType: defaultType, invoiceId: '', amount: '', method: 'cash', date: toDateInput(), reference: '', notes: '' },
  });

  // Callers often pass a new `invoice` object on every render: only reset when the modal
  // opens or the invoice itself changes, never while the user is typing.
  const invoiceRef = useRef(invoice);
  useEffect(() => {
    invoiceRef.current = invoice;
  });
  const invoiceKey = invoice ? `${invoice.type}:${invoice.id}:${invoice.remaining}` : '';

  useEffect(() => {
    if (!open) return;
    const inv = invoiceRef.current;
    reset({
      invoiceType: inv?.type ?? defaultType,
      invoiceId: inv?.id ?? '',
      amount: inv?.remaining ?? '',
      method: (inv?.type ?? defaultType) === 'purchase' ? 'bank_transfer' : 'cash',
      date: toDateInput(),
      reference: '',
      notes: '',
    });
  }, [open, invoiceKey, defaultType, reset]);

  const [invoiceType, invoiceId, amount] = useWatch({ control, name: ['invoiceType', 'invoiceId', 'amount'] });

  // Open invoices (only when the caller did not pass one)
  const listParams = { type: invoiceType, pageSize: 'all', sort: 'date', order: 'desc' };
  const { data: openInvoices, isLoading } = useQuery({
    queryKey: qk.invoices.list({ ...listParams, open: true }),
    queryFn: () => invoicesService.list(listParams),
    enabled: open && !invoice,
    select: (res) => res.data.filter((r) => r.remaining > 0 && r.status !== 'cancelled'),
  });

  const options = useMemo(
    () =>
      (openInvoices ?? []).map((r) => ({
        value: r.id,
        label: `${r.number} - ${localizedName(r.party, i18n.language)}`,
        sublabel: `${t('common:labels.remaining')}: ${formatMoney(r.remaining)}${r.status === 'overdue' ? ` · ${t('common:invoiceStatus.overdue')}` : ''}`,
        keywords: `${r.party?.name ?? ''} ${r.party?.nameEn ?? ''}`,
        remaining: r.remaining,
      })),
    [openInvoices, i18n.language, t],
  );

  const selected = invoice ?? options.find((o) => String(o.value) === String(invoiceId));
  const remaining = selected?.remaining ?? null;
  const after = remaining !== null ? round2(remaining - (Number(amount) || 0)) : null;
  const isPurchase = invoiceType === 'purchase';

  const mutation = useMutation({
    mutationFn: paymentsService.create,
    onSuccess: async (payment) => {
      await Promise.all(TRANSACTION_KEYS.map((queryKey) => qc.invalidateQueries({ queryKey })));
      toast.success(t('recordPayment.success', { number: payment.number }));
      onSuccess?.(payment);
      onClose();
    },
    onError: (e) => applyServerErrors(e, setError),
  });

  const onSubmit = (v) => {
    if (remaining !== null && v.amount > remaining + 0.009) {
      setError('amount', { message: t('recordPayment.exceeds', { amount: formatMoney(remaining) }) });
      return;
    }
    mutation.mutate(v);
  };

  return (
    <Modal
      open={open}
      onClose={mutation.isPending ? undefined : onClose}
      dismissible={!mutation.isPending}
      icon={Wallet}
      title={isPurchase ? t('recordPayment.titlePurchase') : t('recordPayment.titleSale')}
      description={invoice ? `${invoice.number}${invoice.partyName ? ` - ${invoice.partyName}` : ''}` : t('recordPayment.description')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            {t('common:actions.cancel')}
          </Button>
          <Button onClick={handleSubmit(onSubmit)} loading={mutation.isPending}>
            {t('recordPayment.submit')}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4" noValidate>
        {!invoice && (
          <>
            <Controller
              control={control}
              name="invoiceType"
              render={({ field }) => (
                <Segmented
                  value={field.value}
                  onChange={(v) => {
                    field.onChange(v);
                    setValue('invoiceId', '');
                    setValue('amount', '');
                    setValue('method', v === 'purchase' ? 'bank_transfer' : 'cash');
                  }}
                  className="w-full [&>button]:flex-1 [&>button]:justify-center"
                  options={[
                    { value: 'sale', label: t('recordPayment.typeSale'), icon: ArrowDownLeft },
                    { value: 'purchase', label: t('recordPayment.typePurchase'), icon: ArrowUpRight },
                  ]}
                />
              )}
            />
            <FormField label={t('recordPayment.invoice')} required error={errors.invoiceId?.message}>
              <Controller
                control={control}
                name="invoiceId"
                render={({ field }) => (
                  <Combobox
                    value={field.value}
                    loading={isLoading}
                    onChange={(value, option) => {
                      field.onChange(value);
                      if (option) setValue('amount', option.remaining, { shouldValidate: true });
                    }}
                    options={options}
                    placeholder={t('recordPayment.selectInvoice')}
                    searchPlaceholder={t('recordPayment.searchInvoice')}
                    emptyText={t('recordPayment.noOpenInvoices')}
                    invalid={!!errors.invoiceId}
                  />
                )}
              />
            </FormField>
          </>
        )}

        {remaining !== null && (
          <div className="grid grid-cols-2 gap-3 rounded-xl bg-surface-2 p-3 text-sm">
            <div>
              <div className="text-xs text-muted">{t('common:labels.remaining')}</div>
              <div className="mt-0.5 text-base font-bold text-fg">
                <Money value={remaining} />
              </div>
            </div>
            <div className="border-s border-line ps-3">
              <div className="text-xs text-muted">{t('recordPayment.after')}</div>
              <div
                className={cn(
                  'mt-0.5 text-base font-bold',
                  after < -0.009 ? 'text-red-600 dark:text-red-400' : after <= 0.009 ? 'text-emerald-600 dark:text-emerald-400' : 'text-fg',
                )}
              >
                {after <= 0.009 && after >= -0.009 ? t('recordPayment.settled') : <Money value={after} />}
              </div>
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label={t('common:labels.amount')}
            required
            error={errors.amount?.message}
            labelEnd={
              remaining !== null && Number(amount) !== remaining ? (
                <button type="button" className="text-xs font-medium text-brand-600 hover:underline" onClick={() => setValue('amount', remaining, { shouldValidate: true })}>
                  {t('recordPayment.payFull')}
                </button>
              ) : null
            }
          >
            {(id) => <Input id={id} type="number" step="0.01" min="0" inputMode="decimal" endAddon={getCurrency()} invalid={!!errors.amount} {...register('amount')} />}
          </FormField>
          <FormField label={t('common:labels.method')} required>
            {(id) => <Select id={id} options={PAYMENT_METHODS.map((m) => ({ value: m, label: t(`common:paymentMethods.${m}`) }))} {...register('method')} />}
          </FormField>
          <FormField label={t('common:labels.date')} required error={errors.date?.message}>
            {(id) => <Input id={id} type="date" max={toDateInput()} invalid={!!errors.date} {...register('date')} />}
          </FormField>
          <FormField label={t('common:labels.reference')} hint={t('recordPayment.referenceHint')}>
            {(id) => <Input id={id} dir="ltr" {...register('reference')} />}
          </FormField>
        </div>
        <FormField label={t('common:labels.notes')}>{(id) => <Textarea id={id} rows={2} {...register('notes')} />}</FormField>
      </form>
    </Modal>
  );
}
