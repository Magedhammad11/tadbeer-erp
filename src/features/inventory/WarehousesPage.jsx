import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Plus, Pencil, Trash, Warehouse, MapPin, UserRound, Phone } from 'lucide-react';
import { PERMISSIONS as P } from '@/config/permissions';
import { useAuth } from '@/contexts/AuthContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { Badge, Button, Card, ConfirmDialog, EmptyState, FormField, Input, Modal, Money, PageHeader, Select, Skeleton } from '@/components/ui';
import { applyServerErrors } from '@/lib/errors';
import { formatNumber } from '@/lib/format';
import { localizedName } from '@/lib/utils';
import { warehouseHooks } from './hooks';

const CITIES = ['cairo', 'giza', 'alexandria', 'mansoura', 'tanta', 'assiut', 'ismailia', 'zagazig'];

function WarehouseModal({ open, onClose, warehouse }) {
  const { t } = useTranslation('inventory');
  const save = warehouseHooks.useSave();
  const schema = z.object({
    name: z.string().trim().min(2, t('common:validation.minLength', { min: 2 })),
    nameEn: z.string().trim().optional(),
    code: z.string().trim().min(2, t('common:validation.minLength', { min: 2 })).regex(/^[A-Za-z0-9-]+$/, t('common:validation.invalid')),
    city: z.string().optional(),
    address: z.string().optional(),
    manager: z.string().optional(),
    phone: z.string().regex(/^0\d{8,10}$/, t('common:validation.phone')).or(z.literal('')),
  });
  const { register, handleSubmit, reset, setError, formState: { errors } } = useForm({ resolver: zodResolver(schema) });
  useEffect(() => {
    if (open)
      reset({
        name: warehouse?.name ?? '',
        nameEn: warehouse?.nameEn ?? '',
        code: warehouse?.code ?? 'WH-',
        city: warehouse?.city ?? 'cairo',
        address: warehouse?.address ?? '',
        manager: warehouse?.manager ?? '',
        phone: warehouse?.phone ?? '',
      });
  }, [open, warehouse, reset]);

  const onSubmit = (values) =>
    save.mutate(
      { id: warehouse?.id, values },
      {
        onSuccess: () => {
          toast.success(warehouse ? t('common:toast.updated') : t('common:toast.created'));
          onClose();
        },
        onError: (e) => applyServerErrors(e, setError),
      },
    );

  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={Warehouse}
      title={warehouse ? t('warehouses.edit') : t('warehouses.add')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common:actions.cancel')}
          </Button>
          <Button onClick={handleSubmit(onSubmit)} loading={save.isPending}>
            {t('common:actions.save')}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <FormField label={t('common:labels.nameAr')} required error={errors.name?.message}>
          {(id) => <Input id={id} invalid={!!errors.name} {...register('name')} />}
        </FormField>
        <FormField label={t('common:labels.nameEn')}>{(id) => <Input id={id} dir="ltr" {...register('nameEn')} />}</FormField>
        <FormField label={t('common:labels.code')} required error={errors.code?.message}>
          {(id) => <Input id={id} dir="ltr" className="uppercase" invalid={!!errors.code} {...register('code')} />}
        </FormField>
        <FormField label={t('common:labels.city')}>
          {(id) => <Select id={id} options={CITIES.map((c) => ({ value: c, label: t(`common:cities.${c}`) }))} {...register('city')} />}
        </FormField>
        <FormField label={t('warehouses.manager')}>{(id) => <Input id={id} {...register('manager')} />}</FormField>
        <FormField label={t('common:labels.phone')} error={errors.phone?.message}>
          {(id) => <Input id={id} dir="ltr" inputMode="tel" invalid={!!errors.phone} {...register('phone')} />}
        </FormField>
        <FormField label={t('common:labels.address')} className="sm:col-span-2">
          {(id) => <Input id={id} {...register('address')} />}
        </FormField>
      </form>
    </Modal>
  );
}

export default function WarehousesPage() {
  const { t, i18n } = useTranslation('inventory');
  useDocumentTitle(t('warehouses.title'));
  const { can } = useAuth();
  const { data, isLoading } = warehouseHooks.useList({ pageSize: 'all', sort: 'id', order: 'asc' });
  const remove = warehouseHooks.useRemove({ onSuccess: () => toast.success(t('common:toast.deleted')) });
  const [editing, setEditing] = useState(undefined);
  const [toDelete, setToDelete] = useState(null);
  const rows = data?.data ?? [];
  const totalValue = rows.reduce((s, w) => s + w.stockValue, 0);

  return (
    <div>
      <PageHeader
        title={t('warehouses.title')}
        subtitle={t('warehouses.subtitle')}
        actions={
          can(P.WAREHOUSES_MANAGE) && (
            <Button icon={Plus} onClick={() => setEditing(null)}>
              {t('warehouses.add')}
            </Button>
          )
        }
      />
      {isLoading ? (
        <div className="grid gap-4 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-64 rounded-2xl" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState icon={Warehouse} title={t('warehouses.empty')} />
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {rows.map((w) => {
            const share = totalValue ? (w.stockValue / totalValue) * 100 : 0;
            return (
              <Card key={w.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300">
                      <Warehouse size={22} />
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-fg">{localizedName(w, i18n.language)}</span>
                        {w.isDefault && <Badge tone="brand">{t('warehouses.default')}</Badge>}
                      </div>
                      <div className="text-xs text-muted num">{w.code}</div>
                    </div>
                  </div>
                  {can(P.WAREHOUSES_MANAGE) && (
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon-sm" onClick={() => setEditing(w)} aria-label={t('common:actions.edit')}>
                        <Pencil size={16} />
                      </Button>
                      {!w.isDefault && (
                        <Button variant="ghost" size="icon-sm" onClick={() => setToDelete(w)} aria-label={t('common:actions.delete')} className="hover:text-red-600">
                          <Trash size={16} />
                        </Button>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-5 grid grid-cols-3 gap-3 rounded-xl bg-surface-2 p-3 text-center">
                  <div>
                    <div className="text-xs text-muted">{t('warehouses.productsCount')}</div>
                    <div className="mt-1 font-bold text-fg num">{formatNumber(w.productsCount)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-muted">{t('warehouses.totalQty')}</div>
                    <div className="mt-1 font-bold text-fg num">{formatNumber(w.totalQty)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-muted">{t('warehouses.stockValue')}</div>
                    <div className="mt-1 font-bold text-fg">
                      <Money value={w.stockValue} decimals={0} />
                    </div>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="mb-1 flex justify-between text-xs text-muted">
                    <span>{t('warehouses.stockValue')}</span>
                    <span className="num">{share.toFixed(1)}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-3">
                    <div className="h-full rounded-full bg-brand-500" style={{ width: `${share}%` }} />
                  </div>
                </div>

                <ul className="mt-4 space-y-2 text-sm text-muted">
                  <li className="flex items-center gap-2">
                    <MapPin size={15} className="shrink-0" />
                    {[w.city && t(`common:cities.${w.city}`), w.address].filter(Boolean).join(' - ') || '-'}
                  </li>
                  <li className="flex items-center gap-2">
                    <UserRound size={15} className="shrink-0" />
                    {w.manager || '-'}
                  </li>
                  <li className="flex items-center gap-2">
                    <Phone size={15} className="shrink-0" />
                    <span className="num">{w.phone || '-'}</span>
                  </li>
                </ul>
                <Link to={`/inventory/products?warehouseId=${w.id}`} className="mt-4 text-sm font-medium text-brand-600 hover:underline">
                  {t('common:actions.viewAll')}
                </Link>
              </Card>
            );
          })}
        </div>
      )}
      <WarehouseModal open={editing !== undefined} warehouse={editing} onClose={() => setEditing(undefined)} />
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        loading={remove.isPending}
        message={t('common:confirm.deleteMessage', { name: localizedName(toDelete, i18n.language) })}
        onConfirm={() => remove.mutate(toDelete.id, { onSuccess: () => setToDelete(null) })}
      />
    </div>
  );
}
