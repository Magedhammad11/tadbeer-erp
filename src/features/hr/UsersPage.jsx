import { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Plus, Pencil, Trash, Ellipsis, UserCog, UserPlus, KeyRound, ShieldCheck, Lock, LockOpen, Info, UserRound } from 'lucide-react';
import { PERMISSIONS as P } from '@/config/permissions';
import { useAuth } from '@/contexts/AuthContext';
import { useListParams } from '@/hooks/useListParams';
import { useRoles, useEmployeesLookup } from '@/hooks/useLookups';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Combobox,
  ConfirmDialog,
  DataTable,
  Dropdown,
  DropdownItem,
  DropdownSeparator,
  EmptyState,
  FormField,
  Input,
  Modal,
  PageHeader,
  SearchInput,
  Segmented,
  Select,
  StatusBadge,
  Switch,
} from '@/components/ui';
import { applyServerErrors } from '@/lib/errors';
import { formatDate, formatRelative } from '@/lib/format';
import { localizedName } from '@/lib/utils';
import { userHooks } from './hooks';
import { EMAIL_RE, localizedDescription } from './constants';

const EMPTY_FORM = { name: '', nameEn: '', email: '', roleId: '', employeeId: null, password: '', confirmPassword: '', active: true };

function buildSchema(t, isEdit) {
  const required = t('common:validation.required');
  const minPassword = t('common:validation.minLength', { min: 6 });
  return z
    .object({
      name: z.string().trim().min(2, t('common:validation.minLength', { min: 2 })),
      nameEn: z.string().trim().optional(),
      email: z
        .string()
        .trim()
        .min(1, required)
        .refine((v) => EMAIL_RE.test(v), t('common:validation.email')),
      roleId: z.coerce.number({ message: required }).min(1, required),
      employeeId: z.any().optional(),
      // required on create; on edit an empty password keeps the current one
      password: isEdit ? z.string().refine((v) => !v || v.length >= 6, minPassword) : z.string().min(1, required).min(6, minPassword),
      confirmPassword: z.string(),
      active: z.boolean(),
    })
    .refine((v) => !v.password || v.password === v.confirmPassword, { path: ['confirmPassword'], message: t('common:validation.passwordMismatch') });
}

function SectionTitle({ icon: Icon, children }) {
  return (
    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted sm:col-span-2">
      <Icon size={14} />
      {children}
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

function UserModal({ open, onClose, user }) {
  const { t, i18n } = useTranslation('hr');
  const lang = i18n.language;
  const { user: currentUser, refreshUser } = useAuth();
  const isEdit = !!user;
  const isSelf = isEdit && user.id === currentUser?.id;
  const save = userHooks.useSave();
  const { rows: roles, options: roleOptions, isLoading: rolesLoading } = useRoles({ enabled: open });
  const { rows: employees, isLoading: employeesLoading } = useEmployeesLookup({ enabled: open });
  const schema = useMemo(() => buildSchema(t, isEdit), [t, isEdit]);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    getValues,
    setError,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema), defaultValues: EMPTY_FORM });

  useEffect(() => {
    if (!open) return;
    reset(
      user
        ? {
            name: user.name ?? '',
            nameEn: user.nameEn ?? '',
            email: user.email ?? '',
            roleId: user.roleId ?? '',
            employeeId: user.employeeId ?? null,
            password: '',
            confirmPassword: '',
            active: !!user.active,
          }
        : EMPTY_FORM,
    );
  }, [open, user, reset]);

  const roleId = useWatch({ control, name: 'roleId' });
  const selectedRole = roles.find((r) => String(r.id) === String(roleId));

  const employeeOptions = employees.map((e) => {
    const takenBy = e.user && e.user.id !== user?.id ? e.user : null;
    return {
      value: e.id,
      label: localizedName(e, lang),
      sublabel: takenBy ? t('users.employeeTaken', { email: takenBy.email }) : [e.code, t(`common:positions.${e.position}`, { defaultValue: e.position })].join(' · '),
      keywords: `${e.name} ${e.nameEn ?? ''} ${e.code}`,
      disabled: !!takenBy,
    };
  });

  /** Picking an employee pre-fills empty name / email fields from the employee record. */
  const onEmployeeChange = (value, onChange) => {
    onChange(value ?? null);
    const emp = value ? employees.find((e) => e.id === value) : null;
    if (!emp) return;
    const fill = (field, v) => v && !getValues(field) && setValue(field, v, { shouldDirty: true, shouldValidate: true });
    fill('name', emp.name);
    fill('nameEn', emp.nameEn);
    fill('email', emp.email);
  };

  const onSubmit = (v) => {
    const values = {
      name: v.name,
      nameEn: v.nameEn,
      email: v.email,
      // your own role / status cannot change (the API rejects it with "self_lockout")
      roleId: isSelf ? user.roleId : v.roleId,
      active: isSelf ? user.active : v.active,
      employeeId: v.employeeId ? Number(v.employeeId) : null,
    };
    if (v.password) values.password = v.password;
    save.mutate(
      { id: user?.id, values },
      {
        onSuccess: async () => {
          toast.success(isEdit ? t('common:toast.updated') : t('users.created'));
          if (isSelf) await refreshUser();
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
      icon={isEdit ? UserCog : UserPlus}
      title={isEdit ? t('users.editTitle') : t('users.newTitle')}
      description={isEdit ? user.email : t('users.newDescription')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common:actions.cancel')}
          </Button>
          <Button onClick={handleSubmit(onSubmit)} loading={save.isPending}>
            {isEdit ? t('common:actions.saveChanges') : t('users.add')}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        {isSelf && (
          <div className="flex items-start gap-2.5 rounded-xl bg-brand-50 p-3 text-sm text-brand-700 sm:col-span-2 dark:bg-brand-500/10 dark:text-brand-300">
            <Info size={16} className="mt-0.5 shrink-0" />
            {t('users.selfNotice')}
          </div>
        )}

        <SectionTitle icon={UserRound}>{t('users.sections.account')}</SectionTitle>
        <FormField label={t('common:labels.nameAr')} required error={errors.name?.message}>
          {(id) => <Input id={id} invalid={!!errors.name} {...register('name')} />}
        </FormField>
        <FormField label={t('common:labels.nameEn')} error={errors.nameEn?.message}>
          {(id) => <Input id={id} dir="ltr" {...register('nameEn')} />}
        </FormField>
        <FormField label={t('common:labels.email')} required error={errors.email?.message} hint={t('users.fields.emailHint')}>
          {(id) => <Input id={id} type="email" dir="ltr" autoComplete="off" invalid={!!errors.email} {...register('email')} />}
        </FormField>
        <FormField label={t('users.fields.employee')} error={errors.employeeId?.message} hint={t('users.fields.employeeHint')}>
          {(id) => (
            <Controller
              control={control}
              name="employeeId"
              render={({ field }) => (
                <Combobox
                  id={id}
                  value={field.value ?? ''}
                  onChange={(value) => onEmployeeChange(value, field.onChange)}
                  options={employeeOptions}
                  placeholder={t('users.fields.employeePlaceholder')}
                  loading={employeesLoading}
                  invalid={!!errors.employeeId}
                  clearable
                />
              )}
            />
          )}
        </FormField>

        <SectionTitle icon={ShieldCheck}>{t('users.sections.access')}</SectionTitle>
        <FormField
          label={t('users.fields.role')}
          required
          error={errors.roleId?.message}
          hint={localizedDescription(selectedRole, lang) || undefined}
        >
          {(id) => (
            <Controller
              control={control}
              name="roleId"
              render={({ field }) => (
                <Select
                  id={id}
                  ref={field.ref}
                  value={field.value ?? ''}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  options={roleOptions}
                  placeholder={rolesLoading ? t('common:misc.loading') : t('common:actions.select')}
                  disabled={isSelf}
                  invalid={!!errors.roleId}
                />
              )}
            />
          )}
        </FormField>
        <FormField label={t('common:labels.status')}>
          <div className="flex min-h-10 items-center rounded-lg border border-line px-3 py-2">
            <Controller
              control={control}
              name="active"
              render={({ field }) => (
                <Switch
                  checked={field.value}
                  onChange={field.onChange}
                  disabled={isSelf}
                  label={t('users.fields.active')}
                  description={field.value ? t('users.fields.activeHint') : t('users.fields.inactiveHint')}
                />
              )}
            />
          </div>
        </FormField>

        <SectionTitle icon={KeyRound}>{t('users.sections.security')}</SectionTitle>
        <FormField
          label={t('users.fields.password')}
          required={!isEdit}
          error={errors.password?.message}
          hint={isEdit ? t('users.fields.passwordKeep') : t('users.fields.passwordHint')}
        >
          {(id) => <Input id={id} type="password" dir="ltr" autoComplete="new-password" invalid={!!errors.password} {...register('password')} />}
        </FormField>
        <FormField label={t('users.fields.confirmPassword')} required={!isEdit} error={errors.confirmPassword?.message}>
          {(id) => <Input id={id} type="password" dir="ltr" autoComplete="new-password" invalid={!!errors.confirmPassword} {...register('confirmPassword')} />}
        </FormField>
      </form>
    </Modal>
  );
}

export default function UsersPage() {
  const { t, i18n } = useTranslation('hr');
  const lang = i18n.language;
  useDocumentTitle(t('users.title'));
  const { user: currentUser, can } = useAuth();
  const canManage = can(P.USERS_MANAGE);

  const { params, setParams, toggleSort, resetParams, activeFilters } = useListParams({ pageSize: 10, sort: 'id', order: 'asc' });
  const { data, isLoading, isFetching, error, refetch } = userHooks.useList(params);
  const { rows: roles, options: roleOptions } = useRoles();
  const save = userHooks.useSave();
  const remove = userHooks.useRemove({ onSuccess: () => toast.success(t('users.deleted')) });

  const [editing, setEditing] = useState(undefined);
  const [toDelete, setToDelete] = useState(null);

  const isSystemRole = (roleId) => !!roles.find((r) => r.id === roleId)?.isSystem;

  const toggleActive = (u) =>
    save.mutate(
      { id: u.id, values: { name: u.name, nameEn: u.nameEn, email: u.email, roleId: u.roleId, employeeId: u.employeeId ?? null, active: !u.active } },
      { onSuccess: () => toast.success(u.active ? t('users.deactivated') : t('users.activated')) },
    );

  const columns = [
    {
      key: 'name',
      header: t('users.columns.user'),
      sortable: true,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={localizedName(r, lang)} size="sm" className={r.active ? '' : 'opacity-50'} />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="max-w-56 truncate font-medium text-fg">{localizedName(r, lang)}</span>
              {r.id === currentUser?.id && <Badge tone="info">{t('users.you')}</Badge>}
            </div>
            <div className="text-xs text-muted" dir="ltr">
              {r.email}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: t('users.columns.role'),
      cell: (r) =>
        r.role ? (
          <Badge tone={isSystemRole(r.roleId) ? 'purple' : 'brand'}>
            <ShieldCheck size={12} />
            {localizedName(r.role, lang)}
          </Badge>
        ) : (
          <span className="text-subtle">-</span>
        ),
    },
    {
      key: 'employee',
      header: t('users.columns.employee'),
      cell: (r) =>
        r.employee ? (
          <div className="min-w-0">
            <div className="text-fg">{localizedName(r.employee, lang)}</div>
            <div className="text-xs text-muted num">{r.employee.code}</div>
          </div>
        ) : (
          <span className="text-subtle">{t('users.notLinked')}</span>
        ),
    },
    { key: 'active', header: t('common:labels.status'), cell: (r) => <StatusBadge type="active" status={r.active} /> },
    {
      key: 'lastLoginAt',
      header: t('users.columns.lastLogin'),
      sortable: true,
      cell: (r) =>
        r.lastLoginAt ? (
          <span className="text-muted" title={formatDate(r.lastLoginAt, { withTime: true })}>
            {formatRelative(r.lastLoginAt)}
          </span>
        ) : (
          <span className="text-subtle">{t('users.never')}</span>
        ),
    },
  ];

  if (canManage) {
    columns.push({
      key: 'actions',
      header: '',
      align: 'end',
      cell: (r) => {
        const isSelf = r.id === currentUser?.id;
        return (
          <div onClick={(e) => e.stopPropagation()} className="flex justify-end">
            <Dropdown
              width="w-52"
              trigger={({ toggle }) => (
                <Button variant="ghost" size="icon-sm" onClick={toggle} aria-label={t('common:labels.actions')}>
                  <Ellipsis size={18} />
                </Button>
              )}
            >
              {({ close }) => (
                <>
                  <DropdownItem
                    icon={Pencil}
                    onClick={() => {
                      close();
                      setEditing(r);
                    }}
                  >
                    {t('common:actions.edit')}
                  </DropdownItem>
                  {!isSelf && (
                    <>
                      <DropdownItem
                        icon={r.active ? Lock : LockOpen}
                        onClick={() => {
                          close();
                          toggleActive(r);
                        }}
                      >
                        {r.active ? t('users.deactivate') : t('users.activate')}
                      </DropdownItem>
                      <DropdownSeparator />
                      <DropdownItem
                        icon={Trash}
                        danger
                        onClick={() => {
                          close();
                          setToDelete(r);
                        }}
                      >
                        {t('common:actions.delete')}
                      </DropdownItem>
                    </>
                  )}
                </>
              )}
            </Dropdown>
          </div>
        );
      },
    });
  }

  const addButton = canManage && (
    <Button icon={Plus} onClick={() => setEditing(null)}>
      {t('users.add')}
    </Button>
  );

  return (
    <div>
      <PageHeader title={t('users.title')} subtitle={t('users.subtitle')} actions={addButton} />

      <Card>
        <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <SearchInput value={params.search ?? ''} onChange={(search) => setParams({ search })} placeholder={t('users.search')} />
            <Select className="w-44" value={params.roleId ?? ''} onChange={(e) => setParams({ roleId: e.target.value })} placeholder={t('users.allRoles')} options={roleOptions} />
            {activeFilters > 0 && (
              <Button variant="ghost" size="sm" onClick={resetParams}>
                {t('common:actions.clearFilters')}
              </Button>
            )}
          </div>
          <Segmented
            value={params.active ?? ''}
            onChange={(active) => setParams({ active })}
            options={[
              { value: '', label: t('common:labels.all') },
              { value: 'true', label: t('common:labels.active') },
              { value: 'false', label: t('common:labels.inactive') },
            ]}
          />
        </div>
        <DataTable
          columns={columns}
          rows={data?.data}
          loading={isLoading}
          error={error}
          onRetry={refetch}
          sort={{ sort: params.sort, order: params.order }}
          onSortChange={toggleSort}
          onRowClick={canManage ? (r) => setEditing(r) : undefined}
          meta={data?.meta}
          onPageChange={(page) => setParams({ page })}
          onPageSizeChange={(pageSize) => setParams({ pageSize })}
          className={isFetching && !isLoading ? 'opacity-70 transition-opacity' : ''}
          emptyState={activeFilters === 0 ? <EmptyState icon={UserCog} title={t('users.empty')} description={t('users.emptyHint')} action={addButton} /> : undefined}
        />
      </Card>

      <UserModal open={editing !== undefined} user={editing} onClose={() => setEditing(undefined)} />
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        loading={remove.isPending}
        message={t('users.deleteMessage', { name: localizedName(toDelete, lang) })}
        onConfirm={() => remove.mutate(toDelete.id, { onSuccess: () => setToDelete(null) })}
      />
    </div>
  );
}
