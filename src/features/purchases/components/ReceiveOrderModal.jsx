import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { PackageCheck, Info, Warehouse } from 'lucide-react';
import { Button, Modal, Money, Skeleton } from '@/components/ui';
import { formatNumber } from '@/lib/format';
import { localizedName } from '@/lib/utils';
import { qtyDecimals } from '@/features/sales/utils';
import { usePurchaseOrder, useReceivePurchaseOrder } from '../hooks';

/**
 * Confirms receiving a purchase order: shows what will be added to which warehouse,
 * then POST /purchase-orders/:id/receive.
 */
export function ReceiveOrderModal({ open, onClose, orderId, onDone }) {
  const { t, i18n } = useTranslation('purchases');
  const lang = i18n.language;
  const { data: order, isLoading } = usePurchaseOrder(orderId, { enabled: open && !!orderId });
  const receive = useReceivePurchaseOrder();
  const units = (order?.items ?? []).reduce((s, i) => s + Number(i.qty || 0), 0);

  const confirm = () =>
    receive.mutate(orderId, {
      onSuccess: (po) => {
        toast.success(t('receive.success', { number: po?.number ?? order?.number ?? '' }));
        onDone?.(po);
        onClose();
      },
    });

  return (
    <Modal
      open={open}
      onClose={receive.isPending ? undefined : onClose}
      dismissible={!receive.isPending}
      size="lg"
      icon={PackageCheck}
      title={t('receive.title')}
      description={order ? `${order.number} - ${localizedName(order.supplier, lang)}` : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={receive.isPending}>
            {t('common:actions.cancel')}
          </Button>
          <Button variant="success" icon={PackageCheck} onClick={confirm} loading={receive.isPending} disabled={!order}>
            {t('receive.confirm')}
          </Button>
        </>
      }
    >
      {isLoading || !order ? (
        <div className="space-y-3">
          <Skeleton className="h-14 w-full rounded-xl" />
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
            <Warehouse size={18} className="mt-0.5 shrink-0" />
            <div>
              <div className="font-semibold">
                {t('receive.summary', { units: t('sales:plural.units', { count: units, n: formatNumber(units, { decimals: qtyDecimals(units) }) }), warehouse: localizedName(order.warehouse, lang) })}
              </div>
              <div className="mt-0.5 text-xs opacity-90">{t('receive.costNote')}</div>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-line">
            <div className="max-h-72 overflow-y-auto scrollbar-thin">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-surface-2">
                  <tr className="text-xs text-muted">
                    <th className="px-3 py-2 text-start font-semibold">{t('common:labels.product')}</th>
                    <th className="px-3 py-2 text-end font-semibold">{t('common:labels.qty')}</th>
                    <th className="px-3 py-2 text-end font-semibold">{t('form.unitCost')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {order.items.map((it) => (
                    <tr key={it.productId}>
                      <td className="px-3 py-2">
                        <div className="font-medium text-fg">{localizedName(it, lang)}</div>
                        <div className="text-xs text-muted">
                          <span className="num">{it.sku}</span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-end">
                        <span className="num font-semibold text-emerald-600">+{formatNumber(it.qty, { decimals: qtyDecimals(it.qty) })}</span>{' '}
                        <span className="text-xs text-muted">{t(`common:units.${it.unit}`, { defaultValue: it.unit })}</span>
                      </td>
                      <td className="px-3 py-2 text-end">
                        <Money value={it.price} className="text-fg" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <p className="flex gap-2 text-xs text-muted">
            <Info size={14} className="mt-px shrink-0" />
            {t('receive.irreversible')}
          </p>
        </div>
      )}
    </Modal>
  );
}
