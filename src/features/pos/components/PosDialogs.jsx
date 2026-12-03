import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { CirclePause, Play, Trash, UserPlus } from 'lucide-react';
import { Button, EmptyState, FormField, Input, Modal } from '@/components/ui';
import { customersService } from '@/api/services';
import { qk } from '@/api/queryKeys';
import { applyServerErrors } from '@/lib/errors';
import { formatMoney, formatNumber, formatRelative } from '@/lib/format';
import { computeTotals, lineNet } from '@/lib/invoice-math';
import { localizedName } from '@/lib/utils';
import { posActions, selectPos } from '../posSlice';

export function HeldOrdersModal({ open, onClose, taxRate }) {
  const { t, i18n } = useTranslation('pos');
  const dispatch = useDispatch();
  const { held } = useSelector(selectPos);

  return (
    <Modal open={open} onClose={onClose} title={t('heldOrders.title')} icon={CirclePause} size="md">
      {held.length === 0 ? (
        <EmptyState icon={CirclePause} title={t('heldOrders.empty')} />
      ) : (
        <ul className="flex flex-col gap-2">
          {held.map((order) => {
            const subtotal = order.items.reduce((s, i) => s + lineNet(i), 0);
            const discount = order.discountType === 'percent' ? (subtotal * order.discountValue) / 100 : order.discountValue;
            const totals = computeTotals(order.items, { discount, taxRate });
            return (
              <li key={order.id} className="flex items-center gap-3 rounded-xl border border-line p-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/10">
                  <CirclePause size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-fg">{order.customer ? localizedName(order.customer, i18n.language) : t('cart.walkIn')}</div>
                  <div className="text-xs text-muted">
                    {t('heldOrders.itemsCount', { count: formatNumber(totals.itemsCount) })} · {formatRelative(order.createdAt)}
                  </div>
                </div>
                <div className="text-sm font-bold text-fg num">{formatMoney(totals.total)}</div>
                <Button
                  size="sm"
                  icon={Play}
                  onClick={() => {
                    dispatch(posActions.resumeOrder(order.id));
                    toast.success(t('heldOrders.resumed'));
                    onClose();
                  }}
                >
                  {t('heldOrders.resume')}
                </Button>
                <Button variant="ghost" size="icon-sm" onClick={() => dispatch(posActions.deleteHeld(order.id))} aria-label={t('common:actions.delete')} className="hover:text-red-600">
                  <Trash size={16} />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}

export function QuickCustomerModal({ open, onClose }) {
  const { t } = useTranslation('pos');
  const dispatch = useDispatch();
  const qc = useQueryClient();
  const schema = z.object({
    name: z.string().trim().min(2, t('common:validation.minLength', { min: 2 })),
    phone: z.string().regex(/^01[0125]\d{8}$/, t('common:validation.phone')).or(z.literal('')),
  });
  const { register, handleSubmit, reset, setError, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: { name: '', phone: '' } });
  useEffect(() => {
    if (open) reset({ name: '', phone: '' });
  }, [open, reset]);

  const mutation = useMutation({
    mutationFn: (values) => customersService.create({ ...values, type: 'individual', city: 'cairo' }),
    onSuccess: async (customer) => {
      await qc.invalidateQueries({ queryKey: qk.customers.all });
      dispatch(posActions.setCustomer(customer));
      toast.success(t('quickCustomer.created'));
      onClose();
    },
    onError: (e) => applyServerErrors(e, setError),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      icon={UserPlus}
      title={t('quickCustomer.title')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common:actions.cancel')}
          </Button>
          <Button onClick={handleSubmit((v) => mutation.mutate(v))} loading={mutation.isPending}>
            {t('common:actions.save')}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="grid gap-4" noValidate>
        <FormField label={t('common:labels.name')} required error={errors.name?.message}>
          {(id) => <Input id={id} invalid={!!errors.name} {...register('name')} />}
        </FormField>
        <FormField label={t('common:labels.phone')} error={errors.phone?.message}>
          {(id) => <Input id={id} dir="ltr" inputMode="tel" placeholder="01xxxxxxxxx" invalid={!!errors.phone} {...register('phone')} />}
        </FormField>
      </form>
    </Modal>
  );
}
