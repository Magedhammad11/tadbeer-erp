import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useForm, Controller, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Plus, Pencil, Trash, Layers } from 'lucide-react';
import { PERMISSIONS as P } from '@/config/permissions';
import { useAuth } from '@/contexts/AuthContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { Button, Card, ConfirmDialog, EmptyState, FormField, Input, Modal, PageHeader, Skeleton } from '@/components/ui';
import { ProductThumb, CATEGORY_ICONS, CATEGORY_ICON_KEYS } from '@/components/common/ProductThumb';
import { applyServerErrors } from '@/lib/errors';
import { formatNumber } from '@/lib/format';
import { localizedName, cn } from '@/lib/utils';
import { categoryHooks } from './hooks';

const COLORS = ['#2549eb', '#7c3aed', '#0891b2', '#ea580c', '#65a30d', '#0d9488', '#dc2626', '#db2777', '#ca8a04', '#475569'];

function CategoryModal({ open, onClose, category }) {
  const { t } = useTranslation('inventory');
  const save = categoryHooks.useSave();
  const schema = z.object({
    name: z.string().trim().min(2, t('common:validation.minLength', { min: 2 })),
    nameEn: z.string().trim().optional(),
    code: z.string().trim().min(2, t('common:validation.minLength', { min: 2 })).max(6).regex(/^[A-Za-z]+$/, t('common:validation.invalid')),
    color: z.string(),
    icon: z.string(),
  });
  const { register, control, handleSubmit, reset, setError, formState: { errors } } = useForm({ resolver: zodResolver(schema) });
  useEffect(() => {
    if (open) reset({ name: category?.name ?? '', nameEn: category?.nameEn ?? '', code: category?.code ?? '', color: category?.color ?? COLORS[0], icon: category?.icon ?? 'package' });
  }, [open, category, reset]);
  const [color, icon, name] = useWatch({ control, name: ['color', 'icon', 'name'] });

  const onSubmit = (values) =>
    save.mutate(
      { id: category?.id, values },
      {
        onSuccess: () => {
          toast.success(category ? t('common:toast.updated') : t('common:toast.created'));
          onClose();
        },
        onError: (e) => applyServerErrors(e, setError),
      },
    );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={category ? t('categories.edit') : t('categories.add')}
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
      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4" noValidate>
        <div className="flex items-center gap-3 rounded-xl bg-surface-2 p-3">
          <ProductThumb color={color} icon={icon} size="lg" />
          <div>
            <div className="text-xs text-muted">{t('categories.preview')}</div>
            <div className="font-semibold text-fg">{name || '—'}</div>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label={t('common:labels.nameAr')} required error={errors.name?.message}>
            {(id) => <Input id={id} invalid={!!errors.name} {...register('name')} />}
          </FormField>
          <FormField label={t('common:labels.nameEn')}>{(id) => <Input id={id} dir="ltr" {...register('nameEn')} />}</FormField>
          <FormField label={t('common:labels.code')} required error={errors.code?.message}>
            {(id) => <Input id={id} dir="ltr" className="uppercase" maxLength={6} invalid={!!errors.code} {...register('code')} />}
          </FormField>
        </div>
        <FormField label={t('categories.color')}>
          <Controller
            control={control}
            name="color"
            render={({ field }) => (
              <div className="flex flex-wrap gap-2">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => field.onChange(c)}
                    className={cn('h-8 w-8 rounded-full ring-offset-2 ring-offset-surface transition', field.value === c && 'ring-2 ring-fg')}
                    style={{ backgroundColor: c }}
                    aria-label={c}
                  />
                ))}
              </div>
            )}
          />
        </FormField>
        <FormField label={t('categories.icon')}>
          <Controller
            control={control}
            name="icon"
            render={({ field }) => (
              <div className="flex flex-wrap gap-2">
                {CATEGORY_ICON_KEYS.map((key) => {
                  const Icon = CATEGORY_ICONS[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => field.onChange(key)}
                      className={cn('flex h-10 w-10 items-center justify-center rounded-xl border transition', field.value === key ? 'border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/10' : 'border-line text-muted hover:text-fg')}
                      aria-label={key}
                    >
                      <Icon size={18} />
                    </button>
                  );
                })}
              </div>
            )}
          />
        </FormField>
      </form>
    </Modal>
  );
}

export default function CategoriesPage() {
  const { t, i18n } = useTranslation('inventory');
  useDocumentTitle(t('categories.title'));
  const { can } = useAuth();
  const { data, isLoading } = categoryHooks.useList({ pageSize: 'all', sort: 'id', order: 'asc' });
  const remove = categoryHooks.useRemove({ onSuccess: () => toast.success(t('common:toast.deleted')) });
  const [editing, setEditing] = useState(undefined);
  const [toDelete, setToDelete] = useState(null);
  const rows = data?.data ?? [];

  return (
    <div>
      <PageHeader
        title={t('categories.title')}
        subtitle={t('categories.subtitle')}
        actions={
          can(P.PRODUCTS_CREATE) && (
            <Button icon={Plus} onClick={() => setEditing(null)}>
              {t('categories.add')}
            </Button>
          )
        }
      />
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-2xl" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState icon={Layers} title={t('categories.empty')} />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {rows.map((c) => (
            <Card key={c.id} className="group relative overflow-hidden p-5">
              <div className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: c.color }} />
              <div className="flex items-start justify-between gap-3">
                <ProductThumb color={c.color} icon={c.icon} size="lg" />
                <div className="flex gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                  {can(P.PRODUCTS_UPDATE) && (
                    <Button variant="ghost" size="icon-sm" onClick={() => setEditing(c)} aria-label={t('common:actions.edit')}>
                      <Pencil size={16} />
                    </Button>
                  )}
                  {can(P.PRODUCTS_DELETE) && (
                    <Button variant="ghost" size="icon-sm" onClick={() => setToDelete(c)} aria-label={t('common:actions.delete')} className="hover:text-red-600">
                      <Trash size={16} />
                    </Button>
                  )}
                </div>
              </div>
              <div className="mt-4 font-semibold text-fg">{localizedName(c, i18n.language)}</div>
              <div className="mt-1 flex items-center justify-between text-sm">
                <span className="text-muted num">{c.code}</span>
                <Link to={`/inventory/products?categoryId=${c.id}`} className="font-medium text-brand-600 hover:underline">
                  {formatNumber(c.productsCount)} {t('common:labels.products')}
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
      <CategoryModal open={editing !== undefined} category={editing} onClose={() => setEditing(undefined)} />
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
