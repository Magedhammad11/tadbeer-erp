import { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Plus, Download, Pencil, Trash, Ellipsis, Users, UserCheck, Plane, Wallet, ShieldCheck, UserRound, TriangleExclamationPoint, Briefcase } from 'lucide-react';
import { PERMISSIONS as P } from '@/config/permissions';
import { useAuth } from '@/contexts/AuthContext';
import { employeesService } from '@/api/services';
import { useListParams } from '@/hooks/useListParams';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  Dropdown,
  DropdownItem,
  DropdownSeparator,
  EmptyState,
  FormField,
  Input,
  Modal,
  Money,
  PageHeader,
  SearchInput,
  Segmented,
  Select,
  StatCard,
  StatusBadge,
  Textarea,
} from '@/components/ui';
import { applyServerErrors } from '@/lib/errors';
import { formatDate, formatNumber, formatPercent, getCurrency, toDateInput } from '@/lib/format';
import { localizedName, downloadCsv } from '@/lib/utils';
import { employeeHooks } from './hooks';
import { DEPARTMENTS, DEPARTMENT_POSITIONS, POSITIONS, EMPLOYEE_STATUSES, GENDERS, EMAIL_RE, PHONE_RE, emptyToUndefined } from './constants';

const STATS_PARAMS = { pageSize: 'all', sort: 'name', order: 'asc' };

const EMPTY_FORM = {
  name: '',
  nameEn: '',
  email: '',
  phone: '',
  nationalId: '',
  gender: 'male',
  department: '',
  position: '',
  salary: '',
  hireDate: '',
  status: 'active',
  address: '',
};

function buildSchema(t) {
  const required = t('common:validation.required');
  return z.object({
    name: z.string().trim().min(2, t('common:validation.minLength', { min: 2 })),
    nameEn: z.string().trim().optional(),
    email: z.string().trim().refine((v) => !v || EMAIL_RE.test(v), t('common:validation.email')),
    phone: z.string().trim().refine((v) => !v || PHONE_RE.test(v), t('common:validation.phone')),
    nationalId: z.string().trim().refine((v) => !v || /^\d{14}$/.test(v), t('validation.nationalId')),
    gender: z.enum(GENDERS),
    department: z.string().min(1, required),
    position: z.string().min(1, required),
    salary: z.preprocess(emptyToUndefined, z.coerce.number({ message: required }).min(0, t('common:validation.minValue', { min: 0 }))),
    hireDate: z.string().min(1, required),
    status: z.enum(EMPLOYEE_STATUSES),
    address: z.string().trim().optional(),
  });
}

const toForm = (e) => ({
  name: e.name ?? '',
  nameEn: e.nameEn ?? '',
  email: e.email ?? '',
  phone: e.phone ?? '',
  nationalId: e.nationalId ?? '',
  gender: e.gender ?? 'male',
  department: e.department ?? '',
  position: e.position ?? '',
  salary: e.salary ?? 0,
  hireDate: e.hireDate ? String(e.hireDate).slice(0, 10) : '',
  status: e.status ?? 'active',
  address: e.address ?? '',
});

function SectionTitle({ icon: Icon, children }) {
  return (
    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted sm:col-span-2">
      <Icon size={14} />
      {children}
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

function EmployeeModal({ open, onClose, employee }) {
  const { t } = useTranslation('hr');
  const isEdit = !!employee;
  const save = employeeHooks.useSave();
  const schema = useMemo(() => buildSchema(t), [t]);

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
    if (open) reset(employee ? toForm(employee) : { ...EMPTY_FORM, hireDate: toDateInput() });
  }, [open, employee, reset]);

  const [department, position, status] = useWatch({ control, name: ['department', 'position', 'status'] });
  const suggested = DEPARTMENT_POSITIONS[department] ?? [];
  const others = POSITIONS.filter((p) => !suggested.includes(p));
  const unknown = position && !POSITIONS.includes(position) ? [position] : [];
  const positionLabel = (p) => t(`common:positions.${p}`, { defaultValue: p });

  // When the department changes, clear a position that does not belong to it (any position stays selectable).
  const departmentField = register('department', {
    onChange: (e) => {
      const fits = DEPARTMENT_POSITIONS[e.target.value] ?? [];
      const current = getValues('position');
      if (current && !fits.includes(current)) setValue('position', '', { shouldDirty: true });
    },
  });

  const onSubmit = (values) =>
    save.mutate(
      { id: employee?.id, values },
      {
        onSuccess: () => {
          toast.success(isEdit ? t('common:toast.updated') : t('employees.created'));
          onClose();
        },
        onError: (e) => applyServerErrors(e, setError),
      },
    );

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      icon={isEdit ? Pencil : UserRound}
      title={isEdit ? t('employees.editTitle') : t('employees.newTitle')}
      description={isEdit ? t('employees.editDescription', { code: employee.code }) : t('employees.newDescription')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common:actions.cancel')}
          </Button>
          <Button onClick={handleSubmit(onSubmit)} loading={save.isPending}>
            {isEdit ? t('common:actions.saveChanges') : t('employees.add')}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        {isEdit && employee.user && (
          <div className="flex items-start gap-2.5 rounded-xl bg-surface-2 p-3 text-sm sm:col-span-2">
            <ShieldCheck size={16} className="mt-0.5 shrink-0 text-brand-600 dark:text-brand-300" />
            <span className="text-muted">
              {t('employees.linkedUser')}{' '}
              <span className="font-medium text-fg" dir="ltr">
                {employee.user.email}
              </span>
            </span>
          </div>
        )}

        <SectionTitle icon={UserRound}>{t('employees.sections.personal')}</SectionTitle>
        <FormField label={t('common:labels.nameAr')} required error={errors.name?.message}>
          {(id) => <Input id={id} invalid={!!errors.name} {...register('name')} />}
        </FormField>
        <FormField label={t('common:labels.nameEn')} error={errors.nameEn?.message}>
          {(id) => <Input id={id} dir="ltr" {...register('nameEn')} />}
        </FormField>
        <FormField label={t('common:labels.email')} error={errors.email?.message}>
          {(id) => <Input id={id} type="email" dir="ltr" autoComplete="off" invalid={!!errors.email} {...register('email')} />}
        </FormField>
        <FormField label={t('common:labels.phone')} error={errors.phone?.message}>
          {(id) => <Input id={id} dir="ltr" inputMode="tel" invalid={!!errors.phone} {...register('phone')} />}
        </FormField>
        <FormField label={t('employees.fields.nationalId')} error={errors.nationalId?.message} hint={t('employees.fields.nationalIdHint')}>
          {(id) => <Input id={id} dir="ltr" inputMode="numeric" maxLength={14} className="num" invalid={!!errors.nationalId} {...register('nationalId')} />}
        </FormField>
        <FormField label={t('employees.fields.gender')}>
          {(id) => <Select id={id} options={GENDERS.map((g) => ({ value: g, label: t(`common:gender.${g}`) }))} {...register('gender')} />}
        </FormField>
        <FormField label={t('common:labels.address')} className="sm:col-span-2">
          {(id) => <Textarea id={id} rows={2} {...register('address')} />}
        </FormField>

        <SectionTitle icon={Briefcase}>{t('employees.sections.job')}</SectionTitle>
        <FormField label={t('employees.fields.department')} required error={errors.department?.message}>
          {(id) => (
            <Select
              id={id}
              placeholder={t('common:actions.select')}
              options={DEPARTMENTS.map((d) => ({ value: d, label: t(`common:departments.${d}`) }))}
              invalid={!!errors.department}
              {...departmentField}
            />
          )}
        </FormField>
        <FormField label={t('employees.fields.position')} required error={errors.position?.message}>
          {(id) => (
            <Controller
              control={control}
              name="position"
              render={({ field }) => (
                <Select id={id} ref={field.ref} value={field.value ?? ''} onChange={field.onChange} onBlur={field.onBlur} placeholder={t('common:actions.select')} invalid={!!errors.position}>
                  {unknown.map((p) => (
                    <option key={p} value={p}>
                      {positionLabel(p)}
                    </option>
                  ))}
                  {suggested.length > 0 && (
                    <optgroup label={t('employees.fields.suggestedPositions')}>
                      {suggested.map((p) => (
                        <option key={p} value={p}>
                          {positionLabel(p)}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label={suggested.length > 0 ? t('employees.fields.otherPositions') : t('employees.fields.allPositions')}>
                    {others.map((p) => (
                      <option key={p} value={p}>
                        {positionLabel(p)}
                      </option>
                    ))}
                  </optgroup>
                </Select>
              )}
            />
          )}
        </FormField>
        <FormField label={t('employees.fields.salary')} required error={errors.salary?.message}>
          {(id) => <Input id={id} type="number" step="0.01" min="0" inputMode="decimal" endAddon={getCurrency()} invalid={!!errors.salary} {...register('salary')} />}
        </FormField>
        <FormField label={t('employees.fields.hireDate')} required error={errors.hireDate?.message}>
          {(id) => <Input id={id} type="date" invalid={!!errors.hireDate} {...register('hireDate')} />}
        </FormField>
        <FormField label={t('employees.fields.status')} className="sm:col-span-2">
          <Controller
            control={control}
            name="status"
            render={({ field }) => (
              <Segmented
                value={field.value}
                onChange={field.onChange}
                className="w-full [&>button]:flex-1 [&>button]:justify-center"
                options={EMPLOYEE_STATUSES.map((s) => ({ value: s, label: t(`common:employeeStatus.${s}`) }))}
              />
            )}
          />
        </FormField>

        {isEdit && employee.user?.active && status === 'terminated' && (
          <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-700 sm:col-span-2 dark:bg-amber-500/10 dark:text-amber-300">
            <TriangleExclamationPoint size={15} className="mt-px shrink-0" />
            {t('employees.terminatedWarning')}
          </p>
        )}
      </form>
    </Modal>
  );
}

export default function EmployeesPage() {
  const { t, i18n } = useTranslation('hr');
  const lang = i18n.language;
  useDocumentTitle(t('employees.title'));
  const { can } = useAuth();
  const canManage = can(P.EMPLOYEES_MANAGE);

  const { params, setParams, toggleSort, resetParams, activeFilters } = useListParams({ pageSize: 10, sort: 'code', order: 'asc' });
  const { data, isLoading, isFetching, error, refetch } = employeeHooks.useList(params);
  const { data: allData, isLoading: statsLoading } = employeeHooks.useList(STATS_PARAMS);
  const remove = employeeHooks.useRemove({ onSuccess: () => toast.success(t('employees.deleted')) });

  const [editing, setEditing] = useState(undefined);
  const [toDelete, setToDelete] = useState(null);

  const stats = useMemo(() => {
    const rows = allData?.data ?? [];
    const count = (status) => rows.filter((r) => r.status === status).length;
    return {
      total: rows.length,
      active: count('active'),
      onLeave: count('on_leave'),
      terminated: count('terminated'),
      payroll: rows.filter((r) => r.status !== 'terminated').reduce((sum, r) => sum + (Number(r.salary) || 0), 0),
      departments: new Set(rows.map((r) => r.department)).size,
    };
  }, [allData]);

  const departmentLabel = (d) => t(`common:departments.${d}`, { defaultValue: d });
  const positionLabel = (p) => t(`common:positions.${p}`, { defaultValue: p });

  const exportCsv = async () => {
    const all = await employeesService.list({ ...params, page: 1, pageSize: 'all' });
    downloadCsv('employees', [
      { header: t('common:labels.code'), value: (r) => r.code },
      { header: t('common:labels.name'), value: (r) => localizedName(r, lang) },
      { header: t('employees.columns.department'), value: (r) => departmentLabel(r.department) },
      { header: t('employees.columns.position'), value: (r) => positionLabel(r.position) },
      { header: t('common:labels.phone'), value: (r) => r.phone },
      { header: t('common:labels.email'), value: (r) => r.email },
      { header: t('employees.columns.hireDate'), value: (r) => r.hireDate },
      { header: t('employees.columns.salary'), value: (r) => r.salary },
      { header: t('common:labels.status'), value: (r) => t(`common:employeeStatus.${r.status}`) },
      { header: t('employees.columns.systemUser'), value: (r) => r.user?.email ?? '' },
    ], all.data);
  };

  const columns = [
    {
      key: 'name',
      header: t('employees.columns.employee'),
      sortable: true,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={localizedName(r, lang)} size="sm" />
          <div className="min-w-0">
            <div className="max-w-56 truncate font-medium text-fg">{localizedName(r, lang)}</div>
            <div className="text-xs text-muted num">{r.code}</div>
          </div>
        </div>
      ),
    },
    { key: 'department', header: t('employees.columns.department'), cell: (r) => departmentLabel(r.department) },
    { key: 'position', header: t('employees.columns.position'), cell: (r) => <span className="text-muted">{positionLabel(r.position)}</span> },
    {
      key: 'phone',
      header: t('common:labels.phone'),
      cell: (r) => (r.phone ? <span className="num text-muted">{r.phone}</span> : <span className="text-subtle">-</span>),
    },
    { key: 'hireDate', header: t('employees.columns.hireDate'), sortable: true, cell: (r) => <span className="text-muted">{formatDate(r.hireDate)}</span> },
    { key: 'salary', header: t('employees.columns.salary'), sortable: true, align: 'end', cell: (r) => <Money value={r.salary} className="font-medium" /> },
    { key: 'status', header: t('common:labels.status'), cell: (r) => <StatusBadge type="employee" status={r.status} /> },
    {
      key: 'user',
      header: t('employees.columns.systemUser'),
      align: 'center',
      cell: (r) =>
        r.user ? (
          <span title={r.user.email}>
            <Badge tone={r.user.active ? 'brand' : 'gray'}>
              <ShieldCheck size={12} />
              {r.user.active ? t('employees.hasUser') : t('employees.userInactive')}
            </Badge>
          </span>
        ) : (
          <span className="text-subtle">-</span>
        ),
    },
  ];

  if (canManage) {
    columns.push({
      key: 'actions',
      header: '',
      align: 'end',
      cell: (r) => (
        <div onClick={(e) => e.stopPropagation()} className="flex justify-end">
          <Dropdown
            width="w-60"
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
                <DropdownSeparator />
                <DropdownItem
                  icon={Trash}
                  danger
                  disabled={!!r.user}
                  className="disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
                  onClick={() => {
                    close();
                    setToDelete(r);
                  }}
                >
                  {t('common:actions.delete')}
                  {r.user && <span className="block text-[11px] text-muted">{t('employees.deleteBlocked')}</span>}
                </DropdownItem>
              </>
            )}
          </Dropdown>
        </div>
      ),
    });
  }

  const addButton = canManage && (
    <Button icon={Plus} onClick={() => setEditing(null)}>
      {t('employees.add')}
    </Button>
  );

  return (
    <div>
      <PageHeader
        title={t('employees.title')}
        subtitle={t('employees.subtitle')}
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={exportCsv}>
              {t('common:actions.exportCsv')}
            </Button>
            {addButton}
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t('employees.stats.total')}
          value={<span className="num">{formatNumber(stats.total)}</span>}
          icon={Users}
          tone="brand"
          loading={statsLoading}
          hint={t('employees.stats.departments', { n: stats.departments })}
        />
        <StatCard
          label={t('employees.stats.active')}
          value={<span className="num">{formatNumber(stats.active)}</span>}
          icon={UserCheck}
          tone="success"
          loading={statsLoading}
          hint={t('employees.stats.activeHint', { percent: formatPercent(stats.total ? (stats.active / stats.total) * 100 : 0, { decimals: 0 }) })}
        />
        <StatCard
          label={t('employees.stats.onLeave')}
          value={<span className="num">{formatNumber(stats.onLeave)}</span>}
          icon={Plane}
          tone="warning"
          loading={statsLoading}
          hint={t('employees.stats.terminatedHint', { n: stats.terminated })}
        />
        <StatCard
          label={t('employees.stats.payroll')}
          value={<Money value={stats.payroll} decimals={0} />}
          icon={Wallet}
          tone="purple"
          loading={statsLoading}
          hint={t('employees.stats.payrollHint')}
        />
      </div>

      <Card>
        <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <SearchInput value={params.search ?? ''} onChange={(search) => setParams({ search })} placeholder={t('employees.search')} />
            <Select
              className="w-44"
              value={params.department ?? ''}
              onChange={(e) => setParams({ department: e.target.value })}
              placeholder={t('employees.allDepartments')}
              options={DEPARTMENTS.map((d) => ({ value: d, label: departmentLabel(d) }))}
            />
            {activeFilters > 0 && (
              <Button variant="ghost" size="sm" onClick={resetParams}>
                {t('common:actions.clearFilters')}
              </Button>
            )}
          </div>
          <div className="overflow-x-auto scrollbar-thin">
            <Segmented
              value={params.status ?? ''}
              onChange={(status) => setParams({ status })}
              options={['', ...EMPLOYEE_STATUSES].map((s) => ({ value: s, label: s ? t(`common:employeeStatus.${s}`) : t('common:labels.all') }))}
            />
          </div>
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
          emptyState={
            activeFilters === 0 ? <EmptyState icon={Users} title={t('employees.empty')} description={t('employees.emptyHint')} action={addButton} /> : undefined
          }
        />
      </Card>

      <EmployeeModal open={editing !== undefined} employee={editing} onClose={() => setEditing(undefined)} />
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        loading={remove.isPending}
        message={t('common:confirm.deleteMessage', { name: localizedName(toDelete, lang) })}
        onConfirm={() => remove.mutate(toDelete.id, { onSuccess: () => setToDelete(null) })}
      />
    </div>
  );
}
