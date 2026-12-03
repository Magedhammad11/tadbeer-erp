import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { CircleCheck, Printer, ShoppingCart } from 'lucide-react';
import { Button, Modal } from '@/components/ui';
import { LogoMark } from '@/components/layout/Logo';
import { formatDate, formatMoney, formatNumber } from '@/lib/format';
import { lineNet } from '@/lib/invoice-math';
import { localizedName } from '@/lib/utils';

/** 80mm thermal-style receipt. Rendered inside `.print-area` so window.print() prints only the receipt. */
export function Receipt({ invoice, settings, change = 0, cashierName }) {
  const { t, i18n } = useTranslation('pos');
  const lang = i18n.language;
  const company = settings?.company ?? {};
  const footer = lang === 'en' ? settings?.receiptFooterEn : settings?.receiptFooter;
  const row = 'flex justify-between gap-2';
  return (
    <div className="print-area mx-auto w-[80mm] max-w-full bg-white p-4 font-sans text-[12px] leading-relaxed text-slate-900 shadow-sm ring-1 ring-slate-200">
      <div className="flex flex-col items-center text-center">
        <LogoMark size={34} />
        <div className="mt-1.5 text-sm font-bold">{lang === 'en' && company.nameEn ? company.nameEn : company.name}</div>
        <div className="text-[11px] text-slate-600">{lang === 'en' && company.addressEn ? company.addressEn : company.address}</div>
        <div className="text-[11px] text-slate-600 num">{company.phone}</div>
        {company.taxNumber && (
          <div className="text-[11px] text-slate-600">
            {t('receipt.taxNo')}: <span className="num">{company.taxNumber}</span>
          </div>
        )}
        <div className="mt-2 w-full border-y border-dashed border-slate-400 py-1 text-[12px] font-bold">{t('receipt.simplifiedInvoice')}</div>
      </div>

      <div className="mt-2 space-y-0.5">
        <div className={row}>
          <span>{t('receipt.invoice')}</span>
          <span className="font-bold num">{invoice.number}</span>
        </div>
        <div className={row}>
          <span>{t('receipt.date')}</span>
          <span className="num">{formatDate(invoice.date, { withTime: true })}</span>
        </div>
        <div className={row}>
          <span>{t('receipt.cashier')}</span>
          <span>{cashierName ?? localizedName(invoice.createdByUser, lang)}</span>
        </div>
        <div className={row}>
          <span>{t('receipt.customer')}</span>
          <span>{localizedName(invoice.customer, lang)}</span>
        </div>
      </div>

      <table className="mt-2 w-full border-t border-dashed border-slate-400">
        <thead>
          <tr className="text-[11px] text-slate-600">
            <th className="py-1 text-start font-semibold">{t('receipt.item')}</th>
            <th className="py-1 text-center font-semibold">{t('receipt.qty')}</th>
            <th className="py-1 text-end font-semibold">{t('receipt.amount')}</th>
          </tr>
        </thead>
        <tbody>
          {invoice.items.map((it) => (
            <tr key={it.productId} className="align-top">
              <td className="py-0.5 pe-1">
                <div>{localizedName(it, lang)}</div>
                <div className="text-[10px] text-slate-500 num">{formatMoney(it.price)}</div>
              </td>
              <td className="py-0.5 text-center num">{formatNumber(it.qty)}</td>
              <td className="py-0.5 text-end num">{formatMoney(lineNet(it))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-1 space-y-0.5 border-t border-dashed border-slate-400 pt-1.5">
        <div className={row}>
          <span>{t('common:labels.subtotal')}</span>
          <span className="num">{formatMoney(invoice.subtotal)}</span>
        </div>
        {invoice.discount > 0 && (
          <div className={row}>
            <span>{t('common:labels.discount')}</span>
            <span className="num">-{formatMoney(invoice.discount)}</span>
          </div>
        )}
        <div className={row}>
          <span>{t('cart.taxLabel', { rate: invoice.taxRate })}</span>
          <span className="num">{formatMoney(invoice.tax)}</span>
        </div>
        <div className={`${row} border-t border-slate-900 pt-1 text-[14px] font-extrabold`}>
          <span>{t('common:labels.total')}</span>
          <span className="num">{formatMoney(invoice.total)}</span>
        </div>
        {invoice.payments?.map((p) => (
          <div key={p.id} className={row}>
            <span>{t('receipt.paidBy', { method: t(`common:paymentMethods.${p.method}`) })}</span>
            <span className="num">{formatMoney(p.amount)}</span>
          </div>
        ))}
        {change > 0 && (
          <div className={`${row} font-bold`}>
            <span>{t('receipt.change')}</span>
            <span className="num">{formatMoney(change)}</span>
          </div>
        )}
        {invoice.remaining > 0 && (
          <div className={`${row} font-bold`}>
            <span>{t('common:labels.remaining')}</span>
            <span className="num">{formatMoney(invoice.remaining)}</span>
          </div>
        )}
      </div>

      {invoice.notes && <div className="mt-2 border-t border-dashed border-slate-400 pt-1 text-[11px]">{invoice.notes}</div>}

      <div className="mt-3 flex flex-col items-center gap-1 border-t border-dashed border-slate-400 pt-2 text-center">
        {/* decorative barcode of the invoice number */}
        <div className="flex h-8 items-end gap-[1.5px]" aria-hidden="true">
          {invoice.number
            .replace(/\D/g, '')
            .padEnd(12, '7')
            .split('')
            .flatMap((d, i) => [Number(d) % 3 + 1, ((Number(d) + i) % 2) + 1])
            .map((w, i) => (
              <span key={i} className={i % 2 === 0 ? 'bg-slate-900' : 'bg-transparent'} style={{ width: `${w}px`, height: '100%' }} />
            ))}
        </div>
        <div className="text-[10px] tracking-[0.3em] num">{invoice.number}</div>
        {footer && <div className="mt-1 text-[11px] text-slate-600">{footer}</div>}
      </div>
    </div>
  );
}

export function ReceiptModal({ open, onClose, result, settings }) {
  const { t } = useTranslation('pos');

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!result) return null;
  const { invoice, change } = result;
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      footer={
        <>
          <Button variant="secondary" icon={Printer} onClick={() => window.print()}>
            {t('receipt.print')}
          </Button>
          <Button variant="primary" icon={ShoppingCart} onClick={onClose} data-autofocus>
            {t('receipt.newSale')}
            <kbd className="rounded bg-white/20 px-1.5 text-[10px]" dir="ltr">
              Enter
            </kbd>
          </Button>
        </>
      }
    >
      <div className="flex flex-col items-center text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10">
          <CircleCheck size={30} />
        </span>
        <h2 className="mt-3 text-xl font-bold text-fg">{t('receipt.success')}</h2>
        <p className="text-sm text-muted">
          {t('receipt.invoice')} <span className="font-semibold text-fg num">{invoice.number}</span>
        </p>
        {change > 0 && (
          <div className="mt-4 w-full rounded-2xl bg-emerald-50 px-4 py-3 dark:bg-emerald-500/10">
            <div className="text-sm text-emerald-700 dark:text-emerald-300">{t('receipt.changeDue')}</div>
            <div className="text-3xl font-extrabold text-emerald-700 dark:text-emerald-300 num">{formatMoney(change)}</div>
          </div>
        )}
      </div>
      <div className="mt-5 max-h-[45vh] overflow-y-auto rounded-xl bg-surface-3 p-4 scrollbar-thin">
        <Receipt invoice={invoice} settings={settings} change={change} />
      </div>
    </Modal>
  );
}
