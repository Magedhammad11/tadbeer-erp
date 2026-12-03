import { useEffect, useMemo } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { UserPlus, UserPen, Building, UserRound } from 'lucide-react';
import { Button, FormField, Input, Modal, Segmented, Select, Switch, Textarea } from '@/components/ui';
import { applyServerErrors } from '@/lib/errors';
import { getCurrency } from '@/lib/format';
import { localizedName } from '@/lib/utils';
import { customerHooks } from './hooks';
import { CITIES, EMAIL_RE, PHONE_RE } from './constants';

function buildSchema(t) {
  return z.object({
    name: z.string().trim().min(1, t('common:validation.required')),
    nameEn: z.string().trim(),
    type: z.enum(['company', 'individual']),
    phone: z.string().trim().refine((v) => !v || PHONE_RE.test(v), t('common:validation.phone')),
    email: z.string().trim().refine((v) => !v || EMAIL_RE.test(v), t('common:validation.email')),
    city: z.string(),
    address: z.string().trim(),
    taxNumber: z.string().trim(),
    creditLimit: z.coerce.number({ message: t('common:validation.number') }).min(0, t('common:validation.minValue', { min: 0 })),
    notes: z.string().trim(),
    active: z.boolean(),
  });
}

const EMPTY = {
  name: '',
  nameEn: '',
  type: 'individual',
  phone: '',
  email: '',
  city: '',
  address: '',
  taxNumber: '',
  creditLimit: 0,
  notes: '',
  active: true,
};

const toForm = (c) => ({
  name: c.name ?? '',
  nameEn: c.nameEn ?? '',
  type: c.type === 'company' ? 'company' : 'individual',
  phone: c.phone ?? '',
  email: c.email ?? '',
  city: c.city ?? '',
  address: c.address ?? '',
  taxNumber: c.taxNumber ?? '',
  creditLimit: c.creditLimit ?? 0,
  notes: c.notes ?? '',
  active: c.active ?? true,
});

/** Small titled group inside a form modal. */
export function FormSection({ title, children, className }) {
  return (
    <section className={className}>
      <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
        {title}
        <span className="h-px flex-1 bg-line" />
      </h3>
      {children}
    </section>
  );
}

/**
 * Create / edit a customer.
 * <CustomerFormModal open onClose customer={existing?} onSaved={(saved, isNew) => …} />
 */
export function CustomerFormModal({ open, onClose, customer, onSaved }) {
  const { t, i18n } = useTranslation('partners');
  const isEdit = !!customer?.id;
  const save = customerHooks.useSave();
  const schema = useMemo(() => buildSchema(t), [t]);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty },
  } = useForm({ resolver: zodResolver(schema), defaultValues: EMPTY });

  useEffect(() => {
    if (open) reset(customer ? toForm(customer) : EMPTY);
  }, [open, customer, reset]);

  const onSubmit = (values) =>
    save.mutate(
      { id: customer?.id, values },
      {
        onSuccess: (saved) => {
          toast.success(isEdit ? t('customers.updated') : t('customers.created', { name: localizedName(saved, i18n.language) }));
          onSaved?.(saved, !isEdit);
          onClose();
        },
        onError: (error) => applyServerErrors(error, setError),
      },
    );

  const cityOptions = CITIES.map((c) => ({ value: c, label: t(`common:cities.${c}`) }));

  return (
    <Modal
      open={open}
      onClose={save.isPending ? undefined : onClose}
      dismissible={!save.isPending}
      size="lg"
      icon={isEdit ? UserPen : UserPlus}
      title={isEdit ? t('customers.editTitle') : t('customers.newTitle')}
      description={isEdit ? `${localizedName(customer, i18n.language)} · ${customer.code}` : t('customers.newSubtitle')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            {t('common:actions.cancel')}
          </Button>
          <Button onClick={handleSubmit(onSubmit)} loading={save.isPending} disabled={isEdit && !isDirty}>
            {isEdit ? t('common:actions.saveChanges') : t('customers.add')}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-6">
        <FormSection title={t('form.sections.basic')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label={t('common:labels.nameAr')} required error={errors.name?.message}>
              {(id) => <Input id={id} invalid={!!errors.name} autoComplete="off" {...register('name')} />}
            </FormField>
            <FormField label={t('common:labels.nameEn')} error={errors.nameEn?.message}>
              {(id) => <Input id={id} dir="ltr" autoComplete="off" {...register('nameEn')} />}
            </FormField>
            <FormField label={t('form.fields.customerType')} className="sm:col-span-2">
              <Controller
                control={control}
                name="type"
                render={({ field }) => (
                  <Segmented
                    value={field.value}
                    onChange={field.onChange}
                    className="w-full [&>button]:flex-1 [&>button]:justify-center"
                    options={[
                      { value: 'individual', label: t('common:customerTypes.individual'), icon: UserRound },
                      { value: 'company', label: t('common:customerTypes.company'), icon: Building },
                    ]}
                  />
                )}
              />
            </FormField>
          </div>
        </FormSection>

        <FormSection title={t('form.sections.contact')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label={t('common:labels.phone')} error={errors.phone?.message} hint={t('form.fields.phoneHint')}>
              {(id) => <Input id={id} dir="ltr" inputMode="tel" maxLength={11} placeholder="01xxxxxxxxx" invalid={!!errors.phone} {...register('phone')} />}
            </FormField>
            <FormField label={t('common:labels.email')} error={errors.email?.message}>
              {(id) => <Input id={id} type="email" dir="ltr" placeholder="name@example.com" invalid={!!errors.email} {...register('email')} />}
            </FormField>
            <FormField label={t('common:labels.city')}>
              {(id) => <Select id={id} options={cityOptions} placeholder={t('common:labels.notSet')} {...register('city')} />}
            </FormField>
            <FormField label={t('common:labels.address')}>
              {(id) => <Input id={id} placeholder={t('form.fields.addressPlaceholder')} {...register('address')} />}
            </FormField>
          </div>
        </FormSection>

        <FormSection title={t('form.sections.financial')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label={t('common:labels.taxNumber')}>
              {(id) => <Input id={id} dir="ltr" placeholder="000-000-000" {...register('taxNumber')} />}
            </FormField>
            <FormField label={t('form.fields.creditLimit')} error={errors.creditLimit?.message} hint={t('form.fields.creditLimitHint')}>
              {(id) => <Input id={id} type="number" min="0" step="100" inputMode="decimal" endAddon={getCurrency()} invalid={!!errors.creditLimit} {...register('creditLimit')} />}
            </FormField>
          </div>
        </FormSection>

        <FormSection title={t('form.sections.other')}>
          <div className="grid gap-4">
            <FormField label={t('common:labels.notes')}>
              {(id) => <Textarea id={id} rows={2} placeholder={t('form.fields.notesPlaceholder')} {...register('notes')} />}
            </FormField>
            <Controller
              control={control}
              name="active"
              render={({ field }) => (
                <div className="rounded-xl border border-line bg-surface-2 px-4 py-3">
                  <Switch
                    checked={field.value}
                    onChange={field.onChange}
                    disabled={!!customer?.isWalkIn}
                    label={t('form.fields.activeCustomer')}
                    description={customer?.isWalkIn ? t('form.fields.walkInActive') : t('form.fields.activeCustomerHint')}
                  />
                </div>
              )}
            />
          </div>
        </FormSection>
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Modal>
  );
}
