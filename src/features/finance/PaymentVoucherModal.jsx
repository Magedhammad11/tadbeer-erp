import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Printer, ReceiptText, CircleExclamationPoint } from 'lucide-react';
import { Button, EmptyState, Modal, Money, Skeleton } from '@/components/ui';
import { useSettings } from '@/hooks/useLookups';
import { formatDate } from '@/lib/format';
import { cn, localizedName } from '@/lib/utils';
import { paymentHooks } from './hooks';
import { InvoiceLink, PaymentMethod } from './components';

/**
 * Printable receipt / disbursement voucher.
 *   <PaymentVoucherModal open onClose payment={row} />   (row from GET /payments)
 *   <PaymentVoucherModal open onClose paymentId={id} />  (fetched with GET /payments/:id)
 */
export function PaymentVoucherModal({ open, onClose, payment, paymentId }) {
  const { t } = useTranslation('finance');
  const id = payment?.id ?? paymentId;
  const complete = !!payment?.party;
  const { data: fetched, isLoading, error, refetch } = paymentHooks.useOne(id, { enabled: open && !!id && !complete });
  const voucher = complete ? payment : fetched;
  const title = voucher ? (voucher.type === 'receipt' ? t('voucher.receiptTitle') : t('voucher.disbursementTitle')) : t('voucher.title');

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      icon={ReceiptText}
      title={title}
      description={voucher ? <span className="num">{voucher.number}</span> : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common:actions.close')}
          </Button>
          <Button icon={Printer} onClick={() => window.print()} disabled={!voucher}>
            {t('voucher.print')}
          </Button>
        </>
      }
    >
      {voucher ? (
        <Voucher payment={voucher} />
      ) : isLoading ? (
        <VoucherSkeleton />
      ) : error ? (
        <EmptyState
          icon={CircleExclamationPoint}
          title={t('errors:pages.loadFailed')}
          action={
            <Button variant="secondary" size="sm" onClick={() => refetch()}>
              {t('common:actions.retry')}
            </Button>
          }
        />
      ) : null}
      {open && voucher && createPortal(
        <div className="print-area hidden print:block">
          <Voucher payment={voucher} printMode />
        </div>,
        document.body,
      )}
    </Modal>
  );
}

function VoucherSkeleton() {
  return (
    <div className="space-y-4 rounded-2xl border border-line p-5">
      <div className="flex justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-3 w-64" />
        </div>
        <Skeleton className="h-8 w-28" />
      </div>
      <Skeleton className="h-20 w-full rounded-xl" />
      <div className="grid grid-cols-3 gap-4">
        <Skeleton className="h-10" />
        <Skeleton className="h-10" />
        <Skeleton className="h-10" />
      </div>
    </div>
  );
}

function Voucher({ payment: p, printMode = false }) {
  const { t, i18n } = useTranslation('finance');
  const lang = i18n.language;
  const { data: settings } = useSettings();
  const company = settings?.company;
  const receipt = p.type === 'receipt';
  const address = lang === 'en' && company?.addressEn ? company.addressEn : company?.address;

  return (
    <div className={cn('overflow-hidden rounded-2xl border border-line', printMode && 'mx-auto max-w-3xl')}>
      {/* Company + voucher title */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line bg-surface-2 px-5 py-4">
        <div className="min-w-0">
          <div className="text-base font-bold text-fg">{localizedName(company, lang) || t('common:app.fullName')}</div>
          {address && <div className="mt-0.5 text-xs text-muted">{address}</div>}
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted">
            {company?.phone && (
              <span>
                {t('common:labels.phone')}: <span className="num">{company.phone}</span>
              </span>
            )}
            {company?.taxNumber && (
              <span>
                {t('common:labels.taxNumber')}: <span className="num">{company.taxNumber}</span>
              </span>
            )}
          </div>
        </div>
        <div className="text-end">
          <span
            className={cn(
              'inline-flex rounded-lg px-3 py-1 text-sm font-bold',
              receipt
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                : 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300',
            )}
          >
            {receipt ? t('voucher.receiptTitle') : t('voucher.disbursementTitle')}
          </span>
          <div className="mt-2 text-lg font-bold text-fg">
            <span className="num">{p.number}</span>
          </div>
          <div className="text-xs text-muted">{formatDate(p.date, { month: 'long' })}</div>
        </div>
      </div>

      {/* Party + amount */}
      <div className="grid items-center gap-4 px-5 py-5 sm:grid-cols-[1fr_auto]">
        <div className="min-w-0">
          <div className="text-xs text-muted">{receipt ? t('voucher.receivedFrom') : t('voucher.paidTo')}</div>
          <div className="mt-1 text-lg font-semibold text-fg">{localizedName(p.party, lang) || '-'}</div>
          <div className="text-xs text-muted">{t(`common:partyTypes.${p.partyType}`, { defaultValue: '' })}</div>
        </div>
        <div className="rounded-xl border border-dashed border-line-strong bg-surface-2 px-6 py-3 text-center">
          <div className="text-xs text-muted">{t('voucher.amount')}</div>
          <div className={cn('mt-1 text-2xl font-bold', receipt ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400')}>
            <Money value={p.amount} />
          </div>
        </div>
      </div>

      {/* Details */}
      <dl className="grid gap-4 border-t border-line px-5 py-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1">
          <dt className="text-xs text-muted">{t('voucher.forInvoice')}</dt>
          <dd className="text-sm">
            {printMode ? <span className="num font-medium text-fg">{p.invoiceNumber || '-'}</span> : <InvoiceLink type={p.invoiceType} id={p.invoiceId} number={p.invoiceNumber} />}
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-xs text-muted">{t('common:labels.method')}</dt>
          <dd className="text-sm font-medium text-fg">
            <PaymentMethod method={p.method} />
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-xs text-muted">{t('common:labels.reference')}</dt>
          <dd className="text-sm font-medium text-fg">{p.reference ? <span className="num">{p.reference}</span> : '-'}</dd>
        </div>
        {p.notes && (
          <div className="flex flex-col gap-1 sm:col-span-3">
            <dt className="text-xs text-muted">{t('common:labels.notes')}</dt>
            <dd className="whitespace-pre-line text-sm text-fg">{p.notes}</dd>
          </div>
        )}
      </dl>

      {/* Signatures */}
      <div className="grid grid-cols-2 gap-6 border-t border-line px-5 pb-5 pt-4 text-sm">
        <div>
          <div className="text-xs text-muted">{t('voucher.issuedBy')}</div>
          <div className="font-medium text-fg">{localizedName(p.createdByUser, lang) || '-'}</div>
          <div className="mt-8 border-t border-dashed border-line-strong pt-1 text-xs text-muted">{t('voucher.signature')}</div>
        </div>
        <div>
          <div className="text-xs text-muted">{receipt ? t('voucher.payer') : t('voucher.receiver')}</div>
          <div className="font-medium text-fg">{localizedName(p.party, lang) || '-'}</div>
          <div className="mt-8 border-t border-dashed border-line-strong pt-1 text-xs text-muted">{t('voucher.signature')}</div>
        </div>
      </div>
    </div>
  );
}
