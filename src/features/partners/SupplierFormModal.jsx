import { useEffect, useMemo } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Truck, Pencil, Check } from 'lucide-react';
import { Button, FormField, Input, Modal, Select, Skeleton, Switch, Textarea } from '@/components/ui';
import { useCategories } from '@/hooks/useLookups';
import { applyServerErrors } from '@/lib/errors';
import { cn, localizedName } from '@/lib/utils';
import { supplierHooks } from './hooks';
import { CITIES, EMAIL_RE, PHONE_RE } from './constants';
import { FormSection } from './CustomerFormModal';

function buildSchema(t) {
  return z.object({
    name: z.string().trim().min(1, t('common:validation.required')),
    nameEn: z.string().trim(),
    contactPerson: z.string().trim(),
    phone: z.string().trim().refine((v) => !v || PHONE_RE.test(v), t('common:validation.phone')),
    email: z.string().trim().refine((v) => !v || EMAIL_RE.test(v), t('common:validation.email')),
    city: z.string(),
    address: z.string().trim(),
    taxNumber: z.string().trim(),
    paymentTermsDays: z.coerce
      .number({ message: t('common:validation.number') })
      .int(t('common:validation.number'))
      .min(0, t('common:validation.minValue', { min: 0 }))
      .max(365, t('common:validation.max')),
    categoryIds: z.array(z.number()),
    notes: z.string().trim(),
    active: z.boolean(),
  });
}

const EMPTY = {
  name: '',
  nameEn: '',
  contactPerson: '',
  phone: '',
  email: '',
  city: '',
  address: '',
  taxNumber: '',
  paymentTermsDays: 30,
  categoryIds: [],
  notes: '',
  active: true,
};

const toForm = (s) => ({
  name: s.name ?? '',
  nameEn: s.nameEn ?? '',
  contactPerson: s.contactPerson ?? '',
  phone: s.phone ?? '',
  email: s.email ?? '',
  city: s.city ?? '',
  address: s.address ?? '',
  taxNumber: s.taxNumber ?? '',
  paymentTermsDays: s.paymentTermsDays ?? 30,
  categoryIds: (s.categoryIds ?? []).map(Number),
  notes: s.notes ?? '',
  active: s.active ?? true,
});

/** Multi-select of product categories rendered as toggle chips. */
function CategoryPicker({ value = [], onChange }) {
  const { i18n } = useTranslation();
  const { rows, isLoading } = useCategories();
  if (isLoading) {
    return (
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-32 rounded-lg" />
        ))}
      </div>
    );
  }
  const toggle = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {rows.map((c) => {
        const checked = value.includes(Number(c.id));
        return (
          <label
            key={c.id}
            className={cn(
              'flex cursor-pointer select-none items-center gap-2.5 rounded-lg border px-3 py-2 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500/40',
              checked ? 'border-brand-300 bg-brand-50 text-fg dark:border-brand-500/40 dark:bg-brand-500/10' : 'border-line bg-surface hover:bg-surface-2',
            )}
          >
            <input type="checkbox" className="sr-only" checked={checked} onChange={() => toggle(Number(c.id))} />
            <span
              className={cn(
                'flex h-4 w-4 shrink-0 items-center justify-center rounded border',
                checked ? 'border-brand-600 bg-brand-600 text-white' : 'border-line-strong bg-surface',
              )}
              aria-hidden="true"
            >
              {checked && <Check size={12} strokeWidth={3} />}
            </span>
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.color }} />
            <span className="truncate">{localizedName(c, i18n.language)}</span>
          </label>
        );
      })}
    </div>
  );
}

/**
 * Create / edit a supplier.
 * <SupplierFormModal open onClose supplier={existing?} onSaved={(saved, isNew) => …} />
 */
export function SupplierFormModal({ open, onClose, supplier, onSaved }) {
  const { t, i18n } = useTranslation('partners');
  const isEdit = !!supplier?.id;
  const save = supplierHooks.useSave();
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
    if (open) reset(supplier ? toForm(supplier) : EMPTY);
  }, [open, supplier, reset]);

  const onSubmit = (values) =>
    save.mutate(
      { id: supplier?.id, values },
      {
        onSuccess: (saved) => {
          toast.success(isEdit ? t('suppliers.updated') : t('suppliers.created', { name: localizedName(saved, i18n.language) }));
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
      icon={isEdit ? Pencil : Truck}
      title={isEdit ? t('suppliers.editTitle') : t('suppliers.newTitle')}
      description={isEdit ? `${localizedName(supplier, i18n.language)} · ${supplier.code}` : t('suppliers.newSubtitle')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            {t('common:actions.cancel')}
          </Button>
          <Button onClick={handleSubmit(onSubmit)} loading={save.isPending} disabled={isEdit && !isDirty}>
            {isEdit ? t('common:actions.saveChanges') : t('suppliers.add')}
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
            <FormField label={t('form.fields.contactPerson')} className="sm:col-span-2">
              {(id) => <Input id={id} placeholder={t('form.fields.contactPersonPlaceholder')} {...register('contactPerson')} />}
            </FormField>
          </div>
        </FormSection>

        <FormSection title={t('form.sections.contact')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label={t('common:labels.phone')} error={errors.phone?.message} hint={t('form.fields.phoneHint')}>
              {(id) => <Input id={id} dir="ltr" inputMode="tel" maxLength={11} placeholder="01xxxxxxxxx" invalid={!!errors.phone} {...register('phone')} />}
            </FormField>
            <FormField label={t('common:labels.email')} error={errors.email?.message}>
              {(id) => <Input id={id} type="email" dir="ltr" placeholder="sales@example.com" invalid={!!errors.email} {...register('email')} />}
            </FormField>
            <FormField label={t('common:labels.city')}>
              {(id) => <Select id={id} options={cityOptions} placeholder={t('common:labels.notSet')} {...register('city')} />}
            </FormField>
            <FormField label={t('common:labels.address')}>
              {(id) => <Input id={id} placeholder={t('form.fields.addressPlaceholder')} {...register('address')} />}
            </FormField>
          </div>
        </FormSection>

        <FormSection title={t('form.sections.supply')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label={t('common:labels.taxNumber')}>
              {(id) => <Input id={id} dir="ltr" placeholder="000-000-000" {...register('taxNumber')} />}
            </FormField>
            <FormField label={t('form.fields.paymentTerms')} error={errors.paymentTermsDays?.message} hint={t('form.fields.paymentTermsHint')}>
              {(id) => (
                <Input
                  id={id}
                  type="number"
                  min="0"
                  max="365"
                  inputMode="numeric"
                  endAddon={t('form.fields.days')}
                  invalid={!!errors.paymentTermsDays}
                  {...register('paymentTermsDays')}
                />
              )}
            </FormField>
            <FormField label={t('form.fields.categories')} hint={t('form.fields.categoriesHint')} className="sm:col-span-2">
              <Controller control={control} name="categoryIds" render={({ field }) => <CategoryPicker value={field.value} onChange={field.onChange} />} />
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
                  <Switch checked={field.value} onChange={field.onChange} label={t('form.fields.activeSupplier')} description={t('form.fields.activeSupplierHint')} />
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
