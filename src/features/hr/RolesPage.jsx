import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Plus, Pencil, Trash, ShieldCheck, ShieldPlus, Crown, Users, KeyRound, Save, RotateCcw, ListChecks, Info, TriangleExclamationPoint, Lock } from 'lucide-react';
import { PERMISSIONS as P } from '@/config/permissions';
import { useAuth } from '@/contexts/AuthContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { Badge, Button, Card, ConfirmDialog, EmptyState, FormField, Input, Modal, PageHeader, Select, Skeleton, Textarea } from '@/components/ui';
import { applyServerErrors } from '@/lib/errors';
import { cn, localizedName } from '@/lib/utils';
import { roleHooks } from './hooks';
import { PermissionMatrix } from './PermissionMatrix';
import { ALL_PERMISSION_LIST, grantedCount, isFullAccess, localizedDescription } from './constants';

const LIST_PARAMS = { pageSize: 'all', sort: 'id', order: 'asc' };
const TOTAL = ALL_PERMISSION_LIST.length;
const EMPTY_FORM = { name: '', nameEn: '', key: '', description: '', descriptionEn: '', copyFrom: '' };

const slugify = (s) =>
  String(s ?? '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/^(\d)/, 'role_$1')
    .slice(0, 32);

const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
const savedPermissions = (role) => (isFullAccess(role) ? [...ALL_PERMISSION_LIST] : (role?.permissions ?? []).filter((p) => ALL_PERMISSION_LIST.includes(p)));
const roleBody = (role) => ({ name: role.name, nameEn: role.nameEn ?? '', key: role.key, description: role.description ?? '', descriptionEn: role.descriptionEn ?? '' });

// ---------------------------------------------------------------- create / edit role details

function RoleModal({ open, onClose, role, roles, onSaved }) {
  const { t, i18n } = useTranslation('hr');
  const { refreshUser } = useAuth();
  const isEdit = !!role;
  const save = roleHooks.useSave();
  const keyTouched = useRef(false);

  const schema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(2, t('common:validation.minLength', { min: 2 })),
        nameEn: z.string().trim().optional(),
        key: z
          .string()
          .trim()
          .min(2, t('common:validation.minLength', { min: 2 }))
          .regex(/^[a-z][a-z0-9_]*$/, t('validation.roleKey')),
        description: z.string().trim().optional(),
        descriptionEn: z.string().trim().optional(),
        copyFrom: z.string().optional(),
      }),
    [t],
  );

  const { register, handleSubmit, reset, setValue, setError, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: EMPTY_FORM });

  useEffect(() => {
    if (!open) return;
    keyTouched.current = isEdit;
    reset(role ? { ...roleBody(role), copyFrom: '' } : EMPTY_FORM);
  }, [open, role, isEdit, reset]);

  // The key follows the English name until the user edits it by hand.
  const nameEnField = register('nameEn', {
    onChange: (e) => {
      if (!keyTouched.current) setValue('key', slugify(e.target.value), { shouldValidate: !!errors.key });
    },
  });
  const keyField = register('key', {
    onChange: () => {
      keyTouched.current = true;
    },
  });

  const onSubmit = ({ copyFrom, ...fields }) => {
    let permissions = role?.permissions ?? [];
    if (!isEdit && copyFrom) permissions = savedPermissions(roles.find((r) => String(r.id) === copyFrom));
    save.mutate(
      { id: role?.id, values: { ...fields, permissions } },
      {
        onSuccess: async (saved) => {
          toast.success(isEdit ? t('common:toast.updated') : t('roles.created'));
          if (isEdit) await refreshUser();
          onSaved?.(saved);
          onClose();
        },
        onError: (e) => applyServerErrors(e, setError),
      },
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      icon={isEdit ? Pencil : ShieldPlus}
      title={isEdit ? t('roles.editTitle') : t('roles.newTitle')}
      description={isEdit ? localizedName(role, i18n.language) : t('roles.newDescription')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common:actions.cancel')}
          </Button>
          <Button onClick={handleSubmit(onSubmit)} loading={save.isPending}>
            {isEdit ? t('common:actions.saveChanges') : t('roles.add')}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <FormField label={t('common:labels.nameAr')} required error={errors.name?.message}>
          {(id) => <Input id={id} invalid={!!errors.name} {...register('name')} />}
        </FormField>
        <FormField label={t('common:labels.nameEn')} error={errors.nameEn?.message}>
          {(id) => <Input id={id} dir="ltr" {...nameEnField} />}
        </FormField>
        <FormField label={t('roles.fields.key')} required error={errors.key?.message} hint={t('roles.fields.keyHint')} className="sm:col-span-2">
          {(id) => <Input id={id} dir="ltr" className="font-mono" autoComplete="off" invalid={!!errors.key} {...keyField} />}
        </FormField>
        <FormField label={t('roles.fields.description')} error={errors.description?.message}>
          {(id) => <Textarea id={id} rows={2} {...register('description')} />}
        </FormField>
        <FormField label={t('roles.fields.descriptionEn')} error={errors.descriptionEn?.message}>
          {(id) => <Textarea id={id} rows={2} dir="ltr" {...register('descriptionEn')} />}
        </FormField>
        {!isEdit && (
          <FormField label={t('roles.fields.copyFrom')} hint={t('roles.fields.copyFromHint')} className="sm:col-span-2">
            {(id) => (
              <Select
                id={id}
                placeholder={t('roles.fields.copyFromNone')}
                options={roles.map((r) => ({ value: String(r.id), label: `${localizedName(r, i18n.language)} (${grantedCount(r)}/${TOTAL})` }))}
                {...register('copyFrom')}
              />
            )}
          </FormField>
        )}
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------- roles list

function RoleListItem({ role, active, onSelect }) {
  const { t, i18n } = useTranslation('hr');
  const full = isFullAccess(role);
  const Icon = full ? Crown : ShieldCheck;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={active ? 'true' : undefined}
      className={cn(
        'w-full rounded-xl border p-3.5 text-start transition-colors',
        active ? 'border-brand-500 bg-brand-50/60 ring-1 ring-brand-500 dark:bg-brand-500/10' : 'border-line bg-surface hover:border-line-strong hover:bg-surface-2',
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
            full ? 'bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300' : 'bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300',
          )}
        >
          <Icon size={19} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate font-semibold text-fg">{localizedName(role, i18n.language)}</span>
            {role.isSystem && <Lock size={13} className="shrink-0 text-subtle" aria-label={t('roles.system')} />}
          </div>
          {localizedDescription(role, i18n.language) && <p className="mt-0.5 line-clamp-1 text-xs text-muted">{localizedDescription(role, i18n.language)}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
            <span className="inline-flex items-center gap-1">
              <Users size={13} />
              {t('roles.usersCount', { count: role.usersCount ?? 0 })}
            </span>
            <span className="inline-flex items-center gap-1">
              <KeyRound size={13} />
              {full ? t('roles.fullAccess') : t('roles.permissionsCount', { count: grantedCount(role) })}
            </span>
          </div>
        </div>
      </div>
    </button>
  );
}

function RolesSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
      <div className="flex flex-col gap-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <Card className="p-5">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="mt-2 h-4 w-72" />
        <Skeleton className="mt-6 h-16 w-full rounded-xl" />
        <div className="mt-4 grid gap-4 xl:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-48 rounded-xl" />
          ))}
        </div>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------- page

export default function RolesPage() {
  const { t, i18n } = useTranslation('hr');
  const lang = i18n.language;
  useDocumentTitle(t('roles.title'));
  const { can, user, refreshUser } = useAuth();
  const canManage = can(P.ROLES_MANAGE);
  const canSeeUsers = can(P.USERS_MANAGE);

  const { data, isLoading, error, refetch } = roleHooks.useList(LIST_PARAMS);
  const roles = useMemo(() => data?.data ?? [], [data]);
  const save = roleHooks.useSave();
  const remove = roleHooks.useRemove();

  const [selectedId, setSelectedId] = useState(null);
  const [draft, setDraft] = useState(null); // edited permissions of the selected role (null = untouched)
  const [pendingId, setPendingId] = useState(null); // role to open after confirming "discard changes"
  const [modal, setModal] = useState(undefined); // undefined = closed, null = create, role = edit details
  const [toDelete, setToDelete] = useState(null);

  // default to the first editable role (the full-access admin role is read-only)
  const selected = roles.find((r) => r.id === selectedId) ?? roles.find((r) => !r.isSystem) ?? roles[0] ?? null;
  const full = isFullAccess(selected);
  const readOnly = !canManage || !!selected?.isSystem;
  const saved = savedPermissions(selected);
  const current = draft ?? saved;
  const dirty = draft !== null && !sameSet(draft, saved);
  const isMyRole = !!selected && user?.roleId === selected.id;
  const losesAccess = isMyRole && dirty && !current.includes(P.ROLES_MANAGE);
  const description = localizedDescription(selected, lang);

  const openRole = (id) => {
    setSelectedId(id);
    setDraft(null);
  };
  const selectRole = (id) => {
    if (id === selected?.id) return;
    if (dirty) setPendingId(id);
    else openRole(id);
  };

  const savePermissions = () =>
    save.mutate(
      { id: selected.id, values: { ...roleBody(selected), permissions: current } },
      {
        onSuccess: async () => {
          setDraft(null);
          toast.success(t('roles.saved'));
          await refreshUser();
        },
      },
    );

  const deleteBlockedReason = selected?.isSystem ? t('roles.deleteSystem') : selected?.usersCount > 0 ? t('roles.deleteInUse') : null;

  return (
    <div>
      <PageHeader
        title={t('roles.title')}
        subtitle={t('roles.subtitle')}
        actions={
          canManage && (
            <Button icon={Plus} onClick={() => setModal(null)}>
              {t('roles.add')}
            </Button>
          )
        }
      />

      {isLoading ? (
        <RolesSkeleton />
      ) : error ? (
        <Card>
          <EmptyState
            icon={TriangleExclamationPoint}
            title={t('errors:pages.loadFailed')}
            description={error.message}
            action={
              <Button variant="secondary" size="sm" onClick={() => refetch()}>
                {t('common:actions.retry')}
              </Button>
            }
          />
        </Card>
      ) : !selected ? (
        <Card>
          <EmptyState icon={ShieldCheck} title={t('roles.empty')} />
        </Card>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          {/* roles list */}
          <div className="-m-1 flex flex-col gap-3 p-1 scrollbar-thin lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-semibold text-fg">{t('roles.list')}</h2>
              <Badge tone="gray">
                <span className="num">{roles.length}</span>
              </Badge>
            </div>
            {roles.map((r) => (
              <RoleListItem key={r.id} role={r} active={r.id === selected.id} onSelect={() => selectRole(r.id)} />
            ))}
          </div>

          {/* editor */}
          <Card className="flex min-w-0 flex-col">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line p-5">
              <div className="flex min-w-0 items-start gap-3">
                <span
                  className={cn(
                    'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl',
                    full ? 'bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300' : 'bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300',
                  )}
                >
                  {full ? <Crown size={22} /> : <ShieldCheck size={22} />}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-fg">{localizedName(selected, lang)}</h2>
                    {selected.isSystem && (
                      <Badge tone="purple">
                        <Lock size={11} />
                        {t('roles.system')}
                      </Badge>
                    )}
                    {isMyRole && <Badge tone="info">{t('roles.yourRole')}</Badge>}
                  </div>
                  {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <KeyRound size={13} />
                      <code className="font-mono" dir="ltr">
                        {selected.key}
                      </code>
                    </span>
                    {canSeeUsers && selected.usersCount > 0 ? (
                      <Link to={`/hr/users?roleId=${selected.id}`} className="inline-flex items-center gap-1.5 font-medium text-brand-600 hover:underline dark:text-brand-300">
                        <Users size={13} />
                        {t('roles.usersCount', { count: selected.usersCount })}
                      </Link>
                    ) : (
                      <span className="inline-flex items-center gap-1.5">
                        <Users size={13} />
                        {t('roles.usersCount', { count: selected.usersCount ?? 0 })}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              {canManage && !selected.isSystem && (
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" icon={Pencil} onClick={() => setModal(selected)}>
                    {t('roles.editDetails')}
                  </Button>
                  <span title={deleteBlockedReason ?? undefined}>
                    <Button variant="danger-soft" size="sm" icon={Trash} disabled={!!deleteBlockedReason} onClick={() => setToDelete(selected)}>
                      {t('common:actions.delete')}
                    </Button>
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-4 p-5">
              {full ? (
                <div className="flex items-start gap-3 rounded-xl border border-violet-200 bg-violet-50 p-4 dark:border-violet-500/25 dark:bg-violet-500/10">
                  <Crown size={20} className="mt-0.5 shrink-0 text-violet-600 dark:text-violet-300" />
                  <div>
                    <div className="font-semibold text-violet-800 dark:text-violet-200">{t('roles.fullAccessTitle')}</div>
                    <p className="mt-0.5 text-sm text-violet-700 dark:text-violet-300">{t('roles.fullAccessText')}</p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-4 rounded-xl bg-surface-2 p-4">
                  <div className="min-w-48 flex-1">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-medium text-fg">{t('roles.grantedPermissions')}</span>
                      <span className="num text-muted">
                        <span className="font-semibold text-fg">{current.length}</span> / {TOTAL}
                      </span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-3">
                      <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${(current.length / TOTAL) * 100}%` }} />
                    </div>
                  </div>
                  {!readOnly && (
                    <div className="flex gap-2">
                      <Button variant="secondary" size="sm" icon={ListChecks} onClick={() => setDraft([...ALL_PERMISSION_LIST])} disabled={current.length === TOTAL}>
                        {t('roles.selectAll')}
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setDraft([])} disabled={current.length === 0}>
                        {t('roles.clearAll')}
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {!full && readOnly && (
                <p className="flex items-center gap-2 text-sm text-muted">
                  <Info size={15} className="shrink-0" />
                  {canManage ? t('roles.systemReadOnly') : t('roles.noPermissionToEdit')}
                </p>
              )}
              {!readOnly && (
                <p className="flex items-center gap-2 text-xs text-muted">
                  <Info size={14} className="shrink-0" />
                  {t('roles.impliedHint')}
                </p>
              )}
              {losesAccess && (
                <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                  <TriangleExclamationPoint size={16} className="mt-0.5 shrink-0" />
                  {t('roles.selfWarning')}
                </p>
              )}

              <PermissionMatrix value={current} onChange={setDraft} readOnly={readOnly} fullAccess={full} />
            </div>

            {!readOnly && (
              <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-2 rounded-b-card border-t border-line bg-surface-2 px-5 py-3">
                {dirty && (
                  <span className="me-auto inline-flex items-center gap-2 text-sm font-medium text-amber-600 dark:text-amber-400">
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    {t('roles.unsaved')}
                  </span>
                )}
                <Button variant="secondary" icon={RotateCcw} onClick={() => setDraft(null)} disabled={!dirty || save.isPending}>
                  {t('roles.discardChanges')}
                </Button>
                <Button icon={Save} onClick={savePermissions} disabled={!dirty} loading={save.isPending}>
                  {t('roles.savePermissions')}
                </Button>
              </div>
            )}
          </Card>
        </div>
      )}

      <RoleModal open={modal !== undefined} role={modal} roles={roles} onClose={() => setModal(undefined)} onSaved={(r) => modal === null && openRole(r.id)} />

      <ConfirmDialog
        open={pendingId !== null}
        onClose={() => setPendingId(null)}
        tone="warning"
        title={t('roles.discardTitle')}
        message={t('roles.discardMessage')}
        confirmLabel={t('roles.discard')}
        onConfirm={() => {
          openRole(pendingId);
          setPendingId(null);
        }}
      />
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        loading={remove.isPending}
        message={t('common:confirm.deleteMessage', { name: localizedName(toDelete, lang) })}
        onConfirm={() =>
          remove.mutate(toDelete.id, {
            onSuccess: () => {
              toast.success(t('roles.deleted'));
              setToDelete(null);
              openRole(null);
            },
          })
        }
      />
    </div>
  );
}
