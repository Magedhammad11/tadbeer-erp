import { useTranslation } from 'react-i18next';
import { Phone, Mail, MapPin } from 'lucide-react';
import { Money, Skeleton } from '@/components/ui';
import { LogoMark } from '@/components/layout/Logo';
import { useSettings } from '@/hooks/useLookups';
import { formatDate, formatNumber } from '@/lib/format';
import { lineNet } from '@/lib/invoice-math';
import { cn, localizedName } from '@/lib/utils';
import { qtyDecimals } from '../utils';

/**
 * Light theme tokens forced while printing, so a document printed from dark mode stays readable.
 * (The global print CSS only forces the .print-area background/colour, not the semantic tokens.)
 */
const PRINT_TOKENS =
  'print:[--fg:#0f172a] print:[--fg-muted:#475569] print:[--fg-subtle:#94a3b8] print:[--surface:#ffffff] print:[--surface-2:#f8fafc] print:[--surface-3:#f1f5f9] print:[--line:#e2e8f0] print:[--line-strong:#cbd5e1]';

function DocLabel({ children, className }) {
  return <p className={cn('text-[11px] font-semibold uppercase tracking-wider text-subtle', className)}>{children}</p>;
}

/**
 * Printable A4-style document shared by sales invoices and purchase orders.
 * Wrapped in `.print-area`, so window.print() prints only this element.
 *
 * props:
 *  docType   title printed at the top ("Sales invoice", "Purchase order")
 *  number    document number;  status: badge node
 *  partyTitle / party: { name, secondaryName, code, phone, email, address, taxNumber, contact }
 *  meta      [{ label, value }] (dates, warehouse...)
 *  items     lines { name, nameEn, sku, unit, qty, price, discount }
 *  priceLabel column title for the unit price / unit cost
 *  totals    { subtotal, discount, taxRate, tax, total, paid?, remaining? }
 *  payments  [{ number, date, method, reference, amount }] (optional)
 *  notes, footer, signatures: string[], cancelled: { reason, date } | null
 */
export function InvoiceDocument({
  docType,
  number,
  status,
  partyTitle,
  party = {},
  meta = [],
  items = [],
  priceLabel,
  totals,
  payments,
  notes,
  footer,
  signatures = [],
  cancelled,
  className,
}) {
  const { t, i18n } = useTranslation('sales');
  const lang = i18n.language;
  const { data: settings, isLoading } = useSettings();
  const company = settings?.company ?? {};
  const companyName = localizedName(company, lang);
  const companyAltName = lang === 'en' ? company.name : company.nameEn;
  const address = lang === 'en' && company.addressEn ? company.addressEn : company.address;
  const showPayments = Array.isArray(payments);
  const hasPaid = totals.paid !== undefined && totals.paid !== null;

  return (
    <article className={cn('print-area card relative overflow-hidden [-webkit-print-color-adjust:exact] [print-color-adjust:exact]', PRINT_TOKENS, className)}>
      <div className="h-1.5 bg-linear-to-l from-brand-400 via-brand-600 to-brand-800" />

      {cancelled && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center overflow-hidden" aria-hidden="true">
          <span className="-rotate-12 rounded-2xl border-[6px] border-red-500/30 px-8 py-2 text-5xl font-black uppercase tracking-widest text-red-500/25 sm:text-7xl">
            {t('document.cancelledStamp')}
          </span>
        </div>
      )}

      <div className="p-5 sm:p-8 lg:p-10">
        {/* company + document title */}
        <header className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3.5">
            <LogoMark size={52} className="shrink-0" />
            <div className="min-w-0">
              {isLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-5 w-48" />
                  <Skeleton className="h-3 w-36" />
                </div>
              ) : (
                <>
                  <h2 className="text-lg font-bold leading-tight text-fg">{companyName}</h2>
                  {companyAltName && companyAltName !== companyName && <p className="text-sm text-muted">{companyAltName}</p>}
                </>
              )}
              <div className="mt-2.5 flex flex-col gap-1 text-xs text-muted">
                {address && (
                  <span className="flex items-center gap-1.5">
                    <MapPin size={12} className="shrink-0 text-subtle" />
                    {address}
                  </span>
                )}
                {(company.phone || company.email) && (
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    {company.phone && (
                      <span className="inline-flex items-center gap-1.5">
                        <Phone size={12} className="text-subtle" />
                        <span className="num">{company.phone}</span>
                      </span>
                    )}
                    {company.email && (
                      <span className="inline-flex items-center gap-1.5">
                        <Mail size={12} className="text-subtle" />
                        <span className="num">{company.email}</span>
                      </span>
                    )}
                  </span>
                )}
                {(company.taxNumber || company.commercialRegister) && (
                  <span className="flex flex-wrap gap-x-3">
                    {company.taxNumber && (
                      <span>
                        {t('common:labels.taxNumber')}: <span className="num font-medium text-fg">{company.taxNumber}</span>
                      </span>
                    )}
                    {company.commercialRegister && (
                      <span>
                        {t('document.commercialRegister')}: <span className="num font-medium text-fg">{company.commercialRegister}</span>
                      </span>
                    )}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="shrink-0 sm:text-end">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600">{docType}</p>
            <p className="mt-1 text-2xl font-bold tracking-tight text-fg">
              <span className="num">{number}</span>
            </p>
            {status && <div className="mt-2 flex sm:justify-end">{status}</div>}
          </div>
        </header>

        {cancelled && (
          <div className="mt-6 rounded-xl border border-red-200 bg-red-50/60 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300 print:border-red-300 print:bg-transparent print:text-red-700">
            <span className="font-semibold">{t('document.cancelledOn', { date: formatDate(cancelled.date, { withTime: true }) })}</span>
            {cancelled.reason && (
              <span>
                {' '}
                - {t('document.reason')}: {cancelled.reason}
              </span>
            )}
          </div>
        )}

        {/* party + meta */}
        <section className="mt-8 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-line bg-surface-2 p-4">
            <DocLabel>{partyTitle}</DocLabel>
            <p className="mt-1.5 text-base font-semibold text-fg">{party.name || '-'}</p>
            {party.secondaryName && party.secondaryName !== party.name && <p className="text-sm text-muted">{party.secondaryName}</p>}
            <div className="mt-2 flex flex-col gap-1 text-xs text-muted">
              {party.code && (
                <span>
                  {t('common:labels.code')}: <span className="num">{party.code}</span>
                </span>
              )}
              {party.contact && <span>{party.contact}</span>}
              {party.phone && (
                <span className="inline-flex items-center gap-1.5">
                  <Phone size={12} className="text-subtle" />
                  <span className="num">{party.phone}</span>
                </span>
              )}
              {party.email && (
                <span className="inline-flex items-center gap-1.5">
                  <Mail size={12} className="text-subtle" />
                  <span className="num">{party.email}</span>
                </span>
              )}
              {party.address && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin size={12} className="shrink-0 text-subtle" />
                  {party.address}
                </span>
              )}
              {party.taxNumber && (
                <span>
                  {t('common:labels.taxNumber')}: <span className="num font-medium text-fg">{party.taxNumber}</span>
                </span>
              )}
            </div>
          </div>
          <dl className="grid grid-cols-2 content-start gap-x-4 gap-y-4 rounded-xl border border-line p-4">
            {meta.map((m) => (
              <div key={m.label} className="min-w-0">
                <dt>
                  <DocLabel>{m.label}</DocLabel>
                </dt>
                <dd className="mt-1 text-sm font-medium text-fg">{m.value ?? '-'}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* lines */}
        <div className="mt-8 overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b-2 border-line-strong text-xs text-muted">
                <th className="w-8 py-2.5 pe-2 text-start font-semibold">#</th>
                <th className="px-3 py-2.5 text-start font-semibold">{t('document.item')}</th>
                <th className="px-3 py-2.5 text-end font-semibold">{t('common:labels.qty')}</th>
                <th className="px-3 py-2.5 text-end font-semibold">{priceLabel ?? t('common:labels.unitPrice')}</th>
                <th className="px-3 py-2.5 text-end font-semibold">{t('common:labels.discount')}</th>
                <th className="py-2.5 ps-3 text-end font-semibold">{t('common:labels.total')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((it, i) => (
                <tr key={`${it.productId}-${i}`} className="break-inside-avoid">
                  <td className="py-3 pe-2 align-top text-muted">
                    <span className="num">{i + 1}</span>
                  </td>
                  <td className="px-3 py-3 align-top">
                    <div className="font-medium text-fg">{localizedName(it, lang)}</div>
                    <div className="text-xs text-muted">
                      <span className="num">{it.sku}</span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-end align-top">
                    <span className="num font-medium text-fg">{formatNumber(it.qty, { decimals: qtyDecimals(it.qty) })}</span>{' '}
                    {it.unit && <span className="text-xs text-muted">{t(`common:units.${it.unit}`, { defaultValue: it.unit })}</span>}
                  </td>
                  <td className="px-3 py-3 text-end align-top">
                    <Money value={it.price} className="text-fg" />
                  </td>
                  <td className="px-3 py-3 text-end align-top">{Number(it.discount) > 0 ? <Money value={-it.discount} className="text-red-600" /> : <span className="text-subtle">-</span>}</td>
                  <td className="py-3 ps-3 text-end align-top">
                    <Money value={lineNet(it)} className="font-semibold text-fg" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* notes + totals */}
        <section className="mt-6 flex flex-col-reverse gap-6 border-t border-line pt-6 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0 flex-1">
            {notes ? (
              <div className="rounded-xl bg-surface-2 p-4">
                <DocLabel>{t('common:labels.notes')}</DocLabel>
                <p className="mt-1.5 whitespace-pre-line text-sm text-fg">{notes}</p>
              </div>
            ) : null}
          </div>
          <dl className="flex w-full flex-col gap-2.5 text-sm md:w-80">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted">{t('common:labels.subtotal')}</dt>
              <dd>
                <Money value={totals.subtotal} className="text-fg" />
              </dd>
            </div>
            {Number(totals.discount) > 0 && (
              <div className="flex items-center justify-between gap-4">
                <dt className="text-muted">{t('common:labels.discount')}</dt>
                <dd>
                  <Money value={-totals.discount} className="text-red-600" />
                </dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted">{t('totals.tax', { rate: formatNumber(totals.taxRate ?? 0, { decimals: Number.isInteger(Number(totals.taxRate ?? 0)) ? 0 : 2 }) })}</dt>
              <dd>
                <Money value={totals.tax} className="text-fg" />
              </dd>
            </div>
            <div className="mt-1 flex items-center justify-between gap-4 border-t-2 border-line-strong pt-3">
              <dt className="text-base font-bold text-fg">{t('common:labels.grandTotal')}</dt>
              <dd>
                <Money value={totals.total} className="text-xl font-bold text-brand-600" />
              </dd>
            </div>
            {hasPaid && (
              <>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-muted">{t('common:labels.paid')}</dt>
                  <dd>
                    <Money value={totals.paid} className="font-medium text-emerald-600" />
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 rounded-lg bg-surface-2 px-3 py-2">
                  <dt className="font-semibold text-fg">{t('common:labels.remaining')}</dt>
                  <dd>
                    <Money value={totals.remaining} className={cn('font-bold', Number(totals.remaining) > 0 ? 'text-red-600' : 'text-emerald-600')} />
                  </dd>
                </div>
              </>
            )}
          </dl>
        </section>

        {/* payments history */}
        {showPayments && (
          <section className="mt-8 break-inside-avoid">
            <h3 className="mb-2 text-sm font-semibold text-fg">{t('document.payments')}</h3>
            {payments.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line-strong px-4 py-3 text-sm text-muted">{t('document.noPayments')}</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-line scrollbar-thin">
                <table className="w-full min-w-[480px] text-sm">
                  <thead>
                    <tr className="bg-surface-2 text-xs text-muted">
                      <th className="px-3 py-2 text-start font-semibold">{t('common:labels.number')}</th>
                      <th className="px-3 py-2 text-start font-semibold">{t('common:labels.date')}</th>
                      <th className="px-3 py-2 text-start font-semibold">{t('common:labels.method')}</th>
                      <th className="px-3 py-2 text-start font-semibold">{t('common:labels.reference')}</th>
                      <th className="px-3 py-2 text-end font-semibold">{t('common:labels.amount')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {payments.map((p) => (
                      <tr key={p.id ?? p.number}>
                        <td className="px-3 py-2.5 font-medium text-fg">
                          <span className="num">{p.number}</span>
                        </td>
                        <td className="px-3 py-2.5 text-muted">{formatDate(p.date, { withTime: true })}</td>
                        <td className="px-3 py-2.5 text-fg">{t(`common:paymentMethods.${p.method}`, { defaultValue: p.method })}</td>
                        <td className="px-3 py-2.5 text-muted">{p.reference ? <span className="num">{p.reference}</span> : '-'}</td>
                        <td className="px-3 py-2.5 text-end">
                          <Money value={p.amount} className="font-semibold text-emerald-600" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* signatures (print only) */}
        {signatures.length > 0 && (
          <section className="mt-14 hidden gap-8 text-center text-xs text-muted print:grid" style={{ gridTemplateColumns: `repeat(${signatures.length}, minmax(0, 1fr))` }}>
            {signatures.map((s) => (
              <div key={s}>
                <div className="mb-2 h-10 border-b border-dashed border-line-strong" />
                {s}
              </div>
            ))}
          </section>
        )}

        <footer className="mt-10 border-t border-line pt-4 text-center text-xs text-muted">
          {footer && <p className="mb-1 font-medium text-fg">{footer}</p>}
          <p>
            {t('document.generatedBy', { app: t('common:app.fullName') })}
            <span className="hidden print:inline"> · {t('document.printedAt', { date: formatDate(new Date(), { withTime: true }) })}</span>
          </p>
        </footer>
      </div>
    </article>
  );
}

/** Loading placeholder shaped like the document + side column of a details page. */
export function DocumentPageSkeleton() {
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-9 rounded-lg" />
          <div className="space-y-2">
            <Skeleton className="h-7 w-44" />
            <Skeleton className="h-4 w-64" />
          </div>
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-10 w-24 rounded-lg" />
          <Skeleton className="h-10 w-32 rounded-lg" />
        </div>
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="card space-y-8 p-8">
          <div className="flex justify-between">
            <div className="flex gap-3">
              <Skeleton className="h-12 w-12 rounded-xl" />
              <div className="space-y-2">
                <Skeleton className="h-5 w-52" />
                <Skeleton className="h-3 w-40" />
                <Skeleton className="h-3 w-32" />
              </div>
            </div>
            <div className="space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-7 w-32" />
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-28 rounded-xl" />
          </div>
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-9 w-full" />
            ))}
          </div>
          <div className="flex justify-end">
            <Skeleton className="h-32 w-80 rounded-xl" />
          </div>
        </div>
        <div className="flex flex-col gap-6">
          <Skeleton className="h-56 rounded-card" />
          <Skeleton className="h-64 rounded-card" />
        </div>
      </div>
    </div>
  );
}
