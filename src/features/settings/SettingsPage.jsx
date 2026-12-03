import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useForm, useWatch, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  Building,
  Percent,
  Receipt,
  Palette,
  Database,
  Save,
  Phone,
  Hash,
  Boxes,
  Languages,
  Sun,
  Moon,
  Monitor,
  CircleCheck,
  RotateCcw,
  TriangleExclamationPoint,
  Info,
  HardDrive,
  Printer,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { usePreferences } from '@/contexts/PreferencesContext';
import { useWarehouses } from '@/hooks/useLookups';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  FormField,
  Input,
  PageHeader,
  Segmented,
  Select,
  Skeleton,
  Switch,
  Tabs,
  Textarea,
} from '@/components/ui';
import { applyServerErrors } from '@/lib/errors';
import { formatNumber } from '@/lib/format';
import { cn, localizedName } from '@/lib/utils';
import { useSettings, useUpdateSettings, useResetDemoData } from './hooks';

const CURRENCIES = ['EGP', 'SAR', 'AED', 'USD', 'KWD'];
const FOOTER_MAX = 200;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?\d{8,15}$/;

const TABS = [
  { value: 'company', icon: Building },
  { value: 'sales', icon: Percent },
  { value: 'receipt', icon: Receipt },
  { value: 'appearance', icon: Palette },
  { value: 'data', icon: Database },
];
const FORM_TABS = ['company', 'sales', 'receipt'];
/** Which form fields live on which tab (to jump to the first invalid one). */
const TAB_FIELDS = {
  company: ['company', 'name'],
  sales: ['currency', 'taxRate', 'invoicePrefix', 'purchasePrefix', 'defaultWarehouseId', 'lowStockAlerts'],
  receipt: ['receiptFooter', 'receiptFooterEn'],
};
const tabOfFields = (fields) => FORM_TABS.find((tab) => TAB_FIELDS[tab].some((f) => fields.includes(f)));

const emptyToUndefined = (v) => (v === '' || v === null ? undefined : v);

function buildSchema(t) {
  const required = t('common:validation.required');
  const text = z.string().trim().optional();
  const prefix = z
    .string()
    .trim()
    .min(1, required)
    .max(8, t('validation.prefix'))
    .regex(/^[A-Za-z0-9]+$/, t('validation.prefix'))
    .transform((v) => v.toUpperCase());
  return z.object({
    company: z.object({
      name: z.string().trim().min(2, t('common:validation.minLength', { min: 2 })),
      nameEn: text,
      taxNumber: text,
      commercialRegister: text,
      phone: z.string().trim().refine((v) => !v || PHONE_RE.test(v), t('common:validation.phone')),
      email: z.string().trim().refine((v) => !v || EMAIL_RE.test(v), t('common:validation.email')),
      address: text,
      addressEn: text,
    }),
    currency: z.string().min(1, required),
    taxRate: z.preprocess(
      emptyToUndefined,
      z.coerce
        .number({ message: required })
        .min(0, t('common:validation.minValue', { min: 0 }))
        .max(100, t('validation.maxValue', { max: 100 })),
    ),
    invoicePrefix: prefix,
    purchasePrefix: prefix,
    defaultWarehouseId: z.coerce.number({ message: required }).min(1, required),
    lowStockAlerts: z.boolean(),
    receiptFooter: z.string().max(FOOTER_MAX, t('validation.maxLength', { max: FOOTER_MAX })),
    receiptFooterEn: z.string().max(FOOTER_MAX, t('validation.maxLength', { max: FOOTER_MAX })),
  });
}

/** API settings -> form values (every field defined so inputs stay controlled). */
const toForm = (s = {}) => ({
  company: {
    name: s.company?.name ?? '',
    nameEn: s.company?.nameEn ?? '',
    taxNumber: s.company?.taxNumber ?? '',
    commercialRegister: s.company?.commercialRegister ?? '',
    phone: s.company?.phone ?? '',
    email: s.company?.email ?? '',
    address: s.company?.address ?? '',
    addressEn: s.company?.addressEn ?? '',
  },
  currency: s.currency ?? 'EGP',
  taxRate: s.taxRate ?? 0,
  invoicePrefix: s.invoicePrefix ?? 'INV',
  purchasePrefix: s.purchasePrefix ?? 'PO',
  defaultWarehouseId: s.defaultWarehouseId ?? '',
  lowStockAlerts: s.lowStockAlerts ?? true,
  receiptFooter: s.receiptFooter ?? '',
  receiptFooterEn: s.receiptFooterEn ?? '',
});

// ---------------------------------------------------------------- small building blocks

function OptionTile({ active, onClick, icon: Icon, title, description }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex items-start gap-3 rounded-xl border p-4 text-start transition-colors',
        active ? 'border-brand-500 bg-brand-50/60 ring-1 ring-brand-500 dark:bg-brand-500/10' : 'border-line hover:border-line-strong hover:bg-surface-2',
      )}
    >
      <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', active ? 'bg-brand-600 text-white' : 'bg-surface-3 text-muted')}>
        <Icon size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium text-fg">{title}</span>
        <span className="mt-0.5 block text-xs text-muted">{description}</span>
      </span>
      {active && <CircleCheck size={18} className="shrink-0 text-brand-600 dark:text-brand-300" />}
    </button>
  );
}

function CharCount({ control, name }) {
  const value = useWatch({ control, name }) ?? '';
  return (
    <span className={cn('text-xs num', value.length > FOOTER_MAX ? 'text-red-600' : 'text-subtle')}>
      {value.length}/{FOOTER_MAX}
    </span>
  );
}

// ---------------------------------------------------------------- tab panels

function CompanyPanel({ register, errors }) {
  const { t } = useTranslation('settings');
  const e = errors.company ?? {};
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader icon={Building} title={t('company.identityTitle')} subtitle={t('company.identityHint')} />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <FormField label={t('company.name')} required error={e.name?.message}>
            {(id) => <Input id={id} invalid={!!e.name} {...register('company.name')} />}
          </FormField>
          <FormField label={t('company.nameEn')} error={e.nameEn?.message}>
            {(id) => <Input id={id} dir="ltr" {...register('company.nameEn')} />}
          </FormField>
          <FormField label={t('company.taxNumber')} error={e.taxNumber?.message} hint={t('company.taxNumberHint')}>
            {(id) => <Input id={id} dir="ltr" startIcon={Hash} {...register('company.taxNumber')} />}
          </FormField>
          <FormField label={t('company.commercialRegister')} error={e.commercialRegister?.message}>
            {(id) => <Input id={id} dir="ltr" startIcon={Hash} {...register('company.commercialRegister')} />}
          </FormField>
        </CardBody>
      </Card>

      <Card>
        <CardHeader icon={Phone} title={t('company.contactTitle')} subtitle={t('company.contactHint')} />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <FormField label={t('common:labels.phone')} error={e.phone?.message}>
            {(id) => <Input id={id} dir="ltr" inputMode="tel" invalid={!!e.phone} {...register('company.phone')} />}
          </FormField>
          <FormField label={t('common:labels.email')} error={e.email?.message}>
            {(id) => <Input id={id} type="email" dir="ltr" invalid={!!e.email} {...register('company.email')} />}
          </FormField>
          <FormField label={t('company.address')} error={e.address?.message}>
            {(id) => <Textarea id={id} rows={2} {...register('company.address')} />}
          </FormField>
          <FormField label={t('company.addressEn')} error={e.addressEn?.message}>
            {(id) => <Textarea id={id} rows={2} dir="ltr" {...register('company.addressEn')} />}
          </FormField>
        </CardBody>
      </Card>
    </div>
  );
}

function SalesPanel({ register, control, errors, currencies }) {
  const { t } = useTranslation('settings');
  const { options: warehouseOptions, isLoading: warehousesLoading } = useWarehouses();
  const [currency, taxRate, invoicePrefix, purchasePrefix] = useWatch({ control, name: ['currency', 'taxRate', 'invoicePrefix', 'purchasePrefix'] });
  const rate = Number(taxRate);
  const validRate = Number.isFinite(rate) && rate >= 0 && rate <= 100;
  const example = (p) => `${String(p || '').toUpperCase() || '—'}-00001`;

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader icon={Percent} title={t('sales.taxTitle')} subtitle={t('sales.taxHint')} />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <FormField label={t('sales.currency')} required error={errors.currency?.message}>
            {(id) => <Select id={id} options={currencies.map((c) => ({ value: c, label: `${t(`currencies.${c}`, { defaultValue: c })} (${c})` }))} {...register('currency')} />}
          </FormField>
          <FormField
            label={t('sales.taxRate')}
            required
            error={errors.taxRate?.message}
            hint={validRate ? t('sales.taxExample', { total: formatNumber(100 * (1 + rate / 100), { decimals: 2 }), currency }) : undefined}
          >
            {(id) => <Input id={id} type="number" step="0.01" min="0" max="100" inputMode="decimal" endAddon="%" invalid={!!errors.taxRate} {...register('taxRate')} />}
          </FormField>
        </CardBody>
      </Card>

      <Card>
        <CardHeader icon={Hash} title={t('sales.numberingTitle')} subtitle={t('sales.numberingHint')} />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <FormField label={t('sales.invoicePrefix')} required error={errors.invoicePrefix?.message} hint={t('sales.nextNumber', { example: example(invoicePrefix) })}>
            {(id) => <Input id={id} dir="ltr" maxLength={8} className="uppercase" invalid={!!errors.invoicePrefix} {...register('invoicePrefix')} />}
          </FormField>
          <FormField label={t('sales.purchasePrefix')} required error={errors.purchasePrefix?.message} hint={t('sales.nextNumber', { example: example(purchasePrefix) })}>
            {(id) => <Input id={id} dir="ltr" maxLength={8} className="uppercase" invalid={!!errors.purchasePrefix} {...register('purchasePrefix')} />}
          </FormField>
        </CardBody>
      </Card>

      <Card>
        <CardHeader icon={Boxes} title={t('sales.inventoryTitle')} subtitle={t('sales.inventoryHint')} />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <FormField label={t('sales.defaultWarehouse')} required error={errors.defaultWarehouseId?.message} hint={t('sales.defaultWarehouseHint')}>
            {(id) => (
              <Controller
                control={control}
                name="defaultWarehouseId"
                render={({ field }) => (
                  <Select
                    id={id}
                    ref={field.ref}
                    value={field.value ?? ''}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    options={warehouseOptions}
                    placeholder={warehousesLoading ? t('common:misc.loading') : t('common:actions.select')}
                    invalid={!!errors.defaultWarehouseId}
                  />
                )}
              />
            )}
          </FormField>
          <div className="flex items-center rounded-xl border border-line p-4 sm:self-start">
            <Controller
              control={control}
              name="lowStockAlerts"
              render={({ field }) => <Switch checked={field.value} onChange={field.onChange} label={t('sales.lowStockAlerts')} description={t('sales.lowStockAlertsHint')} />}
            />
          </div>
        </CardBody>
      </Card>
    </div>
  );
}

const SAMPLE_ITEMS = [
  { key: 'item1', qty: 2, price: 185 },
  { key: 'item2', qty: 1, price: 95.5 },
  { key: 'item3', qty: 3, price: 42 },
];

function Row({ label, value, strong }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-3', strong && 'text-[13px] font-bold')}>
      <span>{label}</span>
      <span className="num">{value}</span>
    </div>
  );
}

function Divider() {
  return <div className="my-2.5 border-t border-dashed border-line-strong" />;
}

/** Live 80mm thermal-receipt preview built from the (unsaved) form values. */
function ReceiptPreview({ control, lang }) {
  const { i18n } = useTranslation();
  const { user } = useAuth();
  const [now] = useState(() => new Date());
  const tp = i18n.getFixedT(lang, 'settings');
  const [company, currency, taxRate, invoicePrefix, footerAr, footerEn] = useWatch({
    control,
    name: ['company', 'currency', 'taxRate', 'invoicePrefix', 'receiptFooter', 'receiptFooterEn'],
  });

  const locale = lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB';
  const money = (n) => new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  const rate = Math.min(Math.max(Number(taxRate) || 0, 0), 100);
  const subtotal = SAMPLE_ITEMS.reduce((s, i) => s + i.qty * i.price, 0);
  const tax = (subtotal * rate) / 100;
  const total = subtotal + tax;
  const symbol = tp(`currencySymbols.${currency}`, { defaultValue: currency });
  const name = (lang === 'en' && company?.nameEn) || company?.name || tp('receiptPreview.companyPlaceholder');
  const address = (lang === 'en' && company?.addressEn) || company?.address;
  const footer = lang === 'en' ? footerEn : footerAr;
  const number = `${String(invoicePrefix || 'INV').toUpperCase()}-00125`;
  const dateText = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(now);

  return (
    <div dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang} className="mx-auto w-full max-w-[80mm] rounded-sm bg-surface px-4 py-5 text-[11px] leading-relaxed text-fg shadow-card ring-1 ring-line">
      <div className="text-center">
        <div className="text-sm font-bold">{name}</div>
        {address && <div className="mt-0.5 text-muted">{address}</div>}
        {company?.phone && (
          <div className="text-muted">
            {tp('receiptPreview.phone')}: <span className="num">{company.phone}</span>
          </div>
        )}
        {(company?.taxNumber || company?.commercialRegister) && (
          <div className="text-muted">
            {company?.taxNumber && (
              <span>
                {tp('receiptPreview.taxNumber')}: <span className="num">{company.taxNumber}</span>
              </span>
            )}
            {company?.taxNumber && company?.commercialRegister && ' · '}
            {company?.commercialRegister && (
              <span>
                {tp('receiptPreview.cr')}: <span className="num">{company.commercialRegister}</span>
              </span>
            )}
          </div>
        )}
      </div>

      <Divider />
      <div className="text-center text-xs font-semibold">{tp('receiptPreview.title')}</div>
      <div className="mt-1.5 space-y-0.5 text-muted">
        <Row label={tp('receiptPreview.number')} value={number} />
        <Row label={tp('receiptPreview.date')} value={dateText} />
        <div className="flex justify-between gap-3">
          <span>{tp('receiptPreview.cashier')}</span>
          <span>{localizedName(user, lang) || '-'}</span>
        </div>
      </div>

      <Divider />
      <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 gap-y-1">
        <span className="font-semibold">{tp('receiptPreview.item')}</span>
        <span className="text-center font-semibold">{tp('receiptPreview.qty')}</span>
        <span className="text-end font-semibold">{tp('receiptPreview.total')}</span>
        {SAMPLE_ITEMS.map((item) => (
          <div key={item.key} className="contents">
            <span className="truncate">{tp(`receiptPreview.items.${item.key}`)}</span>
            <span className="num text-center">{item.qty}</span>
            <span className="num text-end">{money(item.qty * item.price)}</span>
          </div>
        ))}
      </div>

      <Divider />
      <div className="space-y-0.5">
        <Row label={tp('receiptPreview.subtotal')} value={money(subtotal)} />
        <Row label={tp('receiptPreview.tax', { rate: formatNumber(rate, { decimals: rate % 1 ? 2 : 0 }) })} value={money(tax)} />
        <div className="pt-1">
          <Row label={tp('receiptPreview.grandTotal')} value={`${money(total)} ${symbol}`} strong />
        </div>
      </div>

      <Divider />
      {footer ? (
        <p className="whitespace-pre-line text-center">{footer}</p>
      ) : (
        <p className="text-center italic text-subtle">{tp('receiptPreview.noFooter')}</p>
      )}
      <div
        aria-hidden="true"
        className="mx-auto mt-3 h-9 w-44 text-fg opacity-80"
        style={{
          backgroundImage:
            'repeating-linear-gradient(90deg, currentColor 0 2px, transparent 2px 3px, currentColor 3px 4px, transparent 4px 6px, currentColor 6px 9px, transparent 9px 10px)',
        }}
      />
      <div className="mt-1 text-center text-[10px] tracking-widest text-muted num">{number}</div>
    </div>
  );
}

function ReceiptPanel({ register, control, errors }) {
  const { t, i18n } = useTranslation('settings');
  const [previewLang, setPreviewLang] = useState(i18n.language === 'en' ? 'en' : 'ar');
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
      <Card>
        <CardHeader icon={Receipt} title={t('receipt.title')} subtitle={t('receipt.subtitle')} />
        <CardBody className="grid gap-4">
          <FormField label={t('receipt.footerAr')} error={errors.receiptFooter?.message} labelEnd={<CharCount control={control} name="receiptFooter" />}>
            {(id) => <Textarea id={id} rows={3} invalid={!!errors.receiptFooter} {...register('receiptFooter')} />}
          </FormField>
          <FormField label={t('receipt.footerEn')} error={errors.receiptFooterEn?.message} labelEnd={<CharCount control={control} name="receiptFooterEn" />}>
            {(id) => <Textarea id={id} rows={3} dir="ltr" invalid={!!errors.receiptFooterEn} {...register('receiptFooterEn')} />}
          </FormField>
          <p className="flex items-start gap-2 rounded-xl bg-surface-2 p-3 text-xs text-muted">
            <Info size={14} className="mt-0.5 shrink-0" />
            {t('receipt.hint')}
          </p>
        </CardBody>
      </Card>

      <Card className="xl:sticky xl:top-20">
        <CardHeader
          icon={Printer}
          title={t('receipt.preview')}
          subtitle={t('receipt.previewHint')}
          actions={
            <Segmented
              size="sm"
              value={previewLang}
              onChange={setPreviewLang}
              options={[
                { value: 'ar', label: t('common:language.ar') },
                { value: 'en', label: t('common:language.en') },
              ]}
            />
          }
        />
        <CardBody>
          <div className="rounded-xl bg-surface-3 p-4 sm:p-6">
            <ReceiptPreview control={control} lang={previewLang} />
          </div>
        </CardBody>
      </Card>
    </div>
  );
}

function AppearancePanel() {
  const { t } = useTranslation('settings');
  const { language, setLanguage, theme, setTheme } = usePreferences();
  const themes = [
    { value: 'light', icon: Sun },
    { value: 'dark', icon: Moon },
    { value: 'system', icon: Monitor },
  ];
  return (
    <div className="flex flex-col gap-6">
      <p className="flex items-start gap-2 rounded-xl bg-surface-2 p-3 text-sm text-muted">
        <Info size={16} className="mt-0.5 shrink-0" />
        {t('appearance.note')}
      </p>
      <Card>
        <CardHeader icon={Languages} title={t('appearance.languageTitle')} subtitle={t('appearance.languageHint')} />
        <CardBody className="grid gap-3 sm:grid-cols-2">
          {['ar', 'en'].map((l) => (
            <OptionTile key={l} active={language === l} onClick={() => setLanguage(l)} icon={Languages} title={t(`common:language.${l}`)} description={t(`appearance.languages.${l}`)} />
          ))}
        </CardBody>
      </Card>
      <Card>
        <CardHeader icon={Palette} title={t('appearance.themeTitle')} subtitle={t('appearance.themeHint')} />
        <CardBody className="grid gap-3 sm:grid-cols-3">
          {themes.map(({ value, icon }) => (
            <OptionTile key={value} active={theme === value} onClick={() => setTheme(value)} icon={icon} title={t(`common:theme.${value}`)} description={t(`appearance.themes.${value}`)} />
          ))}
        </CardBody>
      </Card>
    </div>
  );
}

function DataPanel() {
  const { t } = useTranslation('settings');
  const reset = useResetDemoData();
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader icon={HardDrive} title={t('data.storageTitle')} subtitle={t('data.storageHint')} />
        <CardBody>
          <p className="text-sm text-muted">{t('data.storageText')}</p>
        </CardBody>
      </Card>

      <Card className="border-red-200 dark:border-red-500/30">
        <CardHeader icon={RotateCcw} title={t('data.resetTitle')} subtitle={t('data.resetHint')} />
        <CardBody className="flex flex-col gap-4">
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-500/25 dark:bg-red-500/10 dark:text-red-300">
            <TriangleExclamationPoint size={18} className="mt-0.5 shrink-0" />
            <div>
              <div className="font-semibold">{t('data.warningTitle')}</div>
              <ul className="mt-1 list-disc space-y-0.5 ps-5">
                <li>{t('data.warning1')}</li>
                <li>{t('data.warning2')}</li>
                <li>{t('data.warning3')}</li>
              </ul>
            </div>
          </div>
          <div>
            <Button variant="danger" icon={RotateCcw} onClick={() => setConfirming(true)}>
              {t('data.resetButton')}
            </Button>
          </div>
        </CardBody>
      </Card>

      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        loading={reset.isPending}
        title={t('data.confirmTitle')}
        message={t('data.confirmMessage')}
        confirmLabel={t('data.resetButton')}
        onConfirm={() => reset.mutate()}
      />
    </div>
  );
}

// ---------------------------------------------------------------- page

function SettingsView({ settings }) {
  const { t } = useTranslation('settings');
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = TABS.some((x) => x.value === searchParams.get('tab')) ? searchParams.get('tab') : 'company';
  const setTab = (value) => setSearchParams(value === 'company' ? {} : { tab: value }, { replace: true });

  const schema = useMemo(() => buildSchema(t), [t]);
  const currencies = CURRENCIES.includes(settings.currency) || !settings.currency ? CURRENCIES : [...CURRENCIES, settings.currency];
  const update = useUpdateSettings();

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty },
  } = useForm({ resolver: zodResolver(schema), defaultValues: toForm(settings) });

  const onSubmit = (values) =>
    update.mutate(values, {
      onSuccess: (saved) => {
        reset(toForm(saved));
        toast.success(t('saved'));
      },
      onError: (error) => {
        if (applyServerErrors(error, setError, { name: 'company.name' })) {
          const target = tabOfFields(Object.keys(error.errors ?? {}));
          if (target) setTab(target);
        }
      },
    });

  const onInvalid = (errs) => {
    const target = tabOfFields(Object.keys(errs));
    if (target && target !== tab) setTab(target);
  };

  const tabErrors = {
    company: !!errors.company,
    sales: TAB_FIELDS.sales.some((f) => errors[f]),
    receipt: TAB_FIELDS.receipt.some((f) => errors[f]),
  };
  const isFormTab = FORM_TABS.includes(tab);
  const submit = handleSubmit(onSubmit, onInvalid);

  return (
    <form onSubmit={submit} noValidate>
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        actions={
          isFormTab && (
            <Button type="submit" icon={Save} loading={update.isPending} disabled={!isDirty}>
              {t('common:actions.saveChanges')}
            </Button>
          )
        }
      />

      <Tabs
        className="mb-6 lg:hidden"
        value={tab}
        onChange={setTab}
        tabs={TABS.map(({ value, icon }) => ({
          value,
          icon,
          label: (
            <>
              {t(`tabs.${value}`)}
              {tabErrors[value] && <span className="h-1.5 w-1.5 rounded-full bg-red-500" />}
            </>
          ),
        }))}
      />

      <div className="grid items-start gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <nav className="card hidden flex-col gap-1 p-2 lg:sticky lg:top-20 lg:flex" aria-label={t('title')}>
          {TABS.map(({ value, icon: Icon }) => {
            const active = tab === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setTab(value)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-start gap-3 rounded-xl px-3 py-2.5 text-start transition-colors',
                  active ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300' : 'text-muted hover:bg-surface-2 hover:text-fg',
                )}
              >
                <Icon size={18} className="mt-0.5 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{t(`tabs.${value}`)}</span>
                  <span className="block text-xs text-muted">{t(`tabs.${value}Hint`)}</span>
                </span>
                {tabErrors[value] && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-red-500" aria-hidden="true" />}
              </button>
            );
          })}
        </nav>

        <div className="min-w-0">
          <div className={tab === 'company' ? '' : 'hidden'}>
            <CompanyPanel register={register} errors={errors} />
          </div>
          <div className={tab === 'sales' ? '' : 'hidden'}>
            <SalesPanel register={register} control={control} errors={errors} currencies={currencies} />
          </div>
          <div className={tab === 'receipt' ? '' : 'hidden'}>
            <ReceiptPanel register={register} control={control} errors={errors} />
          </div>
          {tab === 'appearance' && <AppearancePanel />}
          {tab === 'data' && <DataPanel />}

          {isDirty && (
            <div className="sticky bottom-4 z-20 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-pop animate-slide-up">
              <span className="flex items-center gap-2 text-sm font-medium text-fg">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                {t('unsaved')}
              </span>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => reset()} disabled={update.isPending}>
                  {t('discard')}
                </Button>
                <Button type="submit" icon={Save} loading={update.isPending}>
                  {t('common:actions.saveChanges')}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </form>
  );
}

function SettingsSkeleton() {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <Skeleton className="hidden h-80 rounded-card lg:block" />
      <div className="flex flex-col gap-6">
        {Array.from({ length: 2 }).map((_, i) => (
          <Card key={i} className="p-5">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="mt-2 h-3 w-64" />
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {Array.from({ length: 4 }).map((__, j) => (
                <div key={j} className="space-y-2">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-10 w-full rounded-lg" />
                </div>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const { t } = useTranslation('settings');
  useDocumentTitle(t('title'));
  const { data: settings, isLoading, error, refetch } = useSettings();

  if (isLoading) {
    return (
      <div>
        <PageHeader title={t('title')} subtitle={t('subtitle')} />
        <SettingsSkeleton />
      </div>
    );
  }

  if (error || !settings) {
    return (
      <div>
        <PageHeader title={t('title')} subtitle={t('subtitle')} />
        <Card>
          <EmptyState
            icon={TriangleExclamationPoint}
            title={t('errors:pages.loadFailed')}
            description={error?.message}
            action={
              <Button variant="secondary" size="sm" onClick={() => refetch()}>
                {t('common:actions.retry')}
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  return <SettingsView settings={settings} />;
}
