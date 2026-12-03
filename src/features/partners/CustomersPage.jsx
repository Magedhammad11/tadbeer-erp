import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Plus, Download, Eye, Pencil, Trash, Ellipsis, Users, HandCoins, TrendingUp, TriangleExclamationPoint, Power, PowerOff } from 'lucide-react';
import { PERMISSIONS as P } from '@/config/permissions';
import { useAuth } from '@/contexts/AuthContext';
import { customersService } from '@/api/services';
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
  Money,
  PageHeader,
  SearchInput,
  Segmented,
  Select,
  StatCard,
  StatusBadge,
  Switch,
} from '@/components/ui';
import { formatDate, formatNumber } from '@/lib/format';
import { localizedName, downloadCsv } from '@/lib/utils';
import { round2 } from '@/lib/invoice-math';
import { ALL_ROWS, customerHooks, useQuickCreateParam } from './hooks';
import { CITIES, CUSTOMER_TYPES } from './constants';
import { BalanceAmount, CustomerTypeBadge } from './components';
import { CustomerFormModal } from './CustomerFormModal';

export default function CustomersPage() {
  const { t, i18n } = useTranslation('partners');
  const lang = i18n.language;
  useDocumentTitle(t('customers.title'));
  const navigate = useNavigate();
  const { can } = useAuth();
  const canManage = can(P.CUSTOMERS_MANAGE);

  const { params, setParams, toggleSort, resetParams, activeFilters } = useListParams({ pageSize: 10, sort: 'name', order: 'asc' });
  const { new: _new, ...listParams } = params;
  const { data, isLoading, isFetching, error, refetch } = customerHooks.useList(listParams);
  const { data: all, isLoading: loadingAll } = customerHooks.useList(ALL_ROWS, { staleTime: 60_000 });
  const remove = customerHooks.useRemove({ onSuccess: () => toast.success(t('customers.deleted')) });
  const save = customerHooks.useSave();

  const [form, setForm] = useState(null); // null | { customer?: object }
  const [toDelete, setToDelete] = useState(null);

  // Customers with invoices cannot be deleted - they are deactivated instead.
  const toggleActive = (customer) =>
    save.mutate(
      { id: customer.id, values: { ...customer, active: !customer.active } },
      { onSuccess: () => toast.success(customer.active ? t('toast.deactivated') : t('toast.activated')) },
    );

  useQuickCreateParam(() => {
    if (canManage) setForm({});
  });

  const stats = useMemo(() => {
    const rows = all?.data ?? [];
    return {
      total: rows.length,
      active: rows.filter((c) => c.active).length,
      receivables: round2(rows.reduce((s, c) => s + Math.max(c.balance, 0), 0)),
      withBalance: rows.filter((c) => c.balance > 0).length,
      sales: round2(rows.reduce((s, c) => s + c.totalSales, 0)),
      overLimit: rows.filter((c) => c.creditLimit > 0 && c.balance > c.creditLimit).length,
    };
  }, [all]);

  const exportCsv = async () => {
    const res = await customersService.list({ ...listParams, page: 1, pageSize: 'all' });
    downloadCsv('customers', [
      { header: t('common:labels.code'), value: (r) => r.code },
      { header: t('common:labels.name'), value: (r) => localizedName(r, lang) },
      { header: t('common:labels.type'), value: (r) => t(`common:customerTypes.${r.type}`) },
      { header: t('common:labels.phone'), value: (r) => r.phone },
      { header: t('common:labels.email'), value: (r) => r.email },
      { header: t('common:labels.city'), value: (r) => (r.city ? t(`common:cities.${r.city}`, { defaultValue: r.city }) : '') },
      { header: t('common:labels.taxNumber'), value: (r) => r.taxNumber },
      { header: t('form.fields.creditLimit'), value: (r) => r.creditLimit },
      { header: t('customers.totalSales'), value: (r) => r.totalSales },
      { header: t('common:labels.balance'), value: (r) => r.balance },
      { header: t('customers.invoicesCount'), value: (r) => r.invoicesCount },
      { header: t('customers.lastInvoice'), value: (r) => (r.lastInvoiceAt ? formatDate(r.lastInvoiceAt) : '') },
      { header: t('common:labels.status'), value: (r) => t(r.active ? 'common:labels.active' : 'common:labels.inactive') },
    ], res.data);
  };

  const columns = [
    {
      key: 'code',
      header: t('common:labels.code'),
      sortable: true,
      cell: (r) => <span className="num text-xs font-medium text-muted">{r.code}</span>,
    },
    {
      key: 'name',
      header: t('common:labels.name'),
      sortable: true,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={localizedName(r, lang)} size="sm" />
          <div className="min-w-0">
            <div className="max-w-60 truncate font-medium text-fg">{localizedName(r, lang)}</div>
            <div className="mt-1 flex flex-wrap items-center gap-1">
              <CustomerTypeBadge type={r.type} />
              {r.isWalkIn && <Badge tone="info">{t('common:misc.walkIn')}</Badge>}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'phone',
      header: t('common:labels.phone'),
      cell: (r) => (r.phone ? <span className="num text-muted">{r.phone}</span> : <span className="text-subtle">-</span>),
    },
    {
      key: 'city',
      header: t('common:labels.city'),
      cell: (r) => (r.city ? <span className="text-muted">{t(`common:cities.${r.city}`, { defaultValue: r.city })}</span> : <span className="text-subtle">-</span>),
    },
    {
      key: 'totalSales',
      header: t('customers.totalSales'),
      sortable: true,
      align: 'end',
      cell: (r) => <Money value={r.totalSales} className="font-medium" />,
    },
    {
      key: 'balance',
      header: t('common:labels.balance'),
      sortable: true,
      align: 'end',
      cell: (r) => <BalanceAmount value={r.balance} limit={r.creditLimit} />,
    },
    {
      key: 'invoicesCount',
      header: t('customers.invoicesCount'),
      sortable: true,
      align: 'center',
      cell: (r) => <span className="num text-fg">{formatNumber(r.invoicesCount)}</span>,
    },
    {
      key: 'lastInvoiceAt',
      header: t('customers.lastInvoice'),
      sortable: true,
      cell: (r) => (r.lastInvoiceAt ? <span className="whitespace-nowrap text-muted">{formatDate(r.lastInvoiceAt)}</span> : <span className="text-subtle">-</span>),
    },
    {
      key: 'active',
      header: t('common:labels.status'),
      cell: (r) => <StatusBadge type="active" status={r.active} />,
    },
    {
      key: 'actions',
      header: '',
      align: 'end',
      cell: (r) => (
        <div onClick={(e) => e.stopPropagation()} className="flex justify-end">
          <Dropdown
            width="w-44"
            trigger={({ toggle }) => (
              <Button variant="ghost" size="icon-sm" onClick={toggle} aria-label={t('common:labels.actions')}>
                <Ellipsis size={18} />
              </Button>
            )}
          >
            {({ close }) => (
              <>
                <DropdownItem icon={Eye} onClick={() => navigate(`/partners/customers/${r.id}`)}>
                  {t('common:actions.view')}
                </DropdownItem>
                {canManage && (
                  <DropdownItem
                    icon={Pencil}
                    onClick={() => {
                      close();
                      setForm({ customer: r });
                    }}
                  >
                    {t('common:actions.edit')}
                  </DropdownItem>
                )}
                {canManage && !r.isWalkIn && (
                  <>
                    <DropdownItem
                      icon={r.active ? PowerOff : Power}
                      onClick={() => {
                        close();
                        toggleActive(r);
                      }}
                    >
                      {r.active ? t('actions.deactivate') : t('actions.activate')}
                    </DropdownItem>
                    {!r.hasTransactions && !r.isWalkIn && (
                      <>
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
              </>
            )}
          </Dropdown>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={t('customers.title')}
        subtitle={t('customers.subtitle')}
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={exportCsv}>
              {t('common:actions.exportCsv')}
            </Button>
            {canManage && (
              <Button icon={Plus} onClick={() => setForm({})}>
                {t('customers.add')}
              </Button>
            )}
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t('customers.stats.total')}
          icon={Users}
          tone="brand"
          loading={loadingAll}
          value={<span className="num">{formatNumber(stats.total)}</span>}
          hint={t('customers.stats.activeCount', { n: formatNumber(stats.active) })}
        />
        <StatCard
          label={t('customers.stats.receivables')}
          icon={HandCoins}
          tone="warning"
          loading={loadingAll}
          value={<Money value={stats.receivables} decimals={0} />}
          hint={t('customers.stats.withBalance', { n: formatNumber(stats.withBalance) })}
          onClick={() => setParams({ withBalance: 'true', sort: 'balance', order: 'desc' })}
        />
        <StatCard
          label={t('customers.stats.sales')}
          icon={TrendingUp}
          tone="success"
          loading={loadingAll}
          value={<Money value={stats.sales} decimals={0} />}
          hint={t('customers.stats.salesHint')}
        />
        <StatCard
          label={t('customers.stats.overLimit')}
          icon={TriangleExclamationPoint}
          tone={stats.overLimit > 0 ? 'danger' : 'teal'}
          loading={loadingAll}
          value={<span className="num">{formatNumber(stats.overLimit)}</span>}
          hint={t('customers.stats.overLimitHint')}
        />
      </div>

      <Card>
        <div className="flex flex-col gap-3 p-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <SearchInput value={params.search ?? ''} onChange={(search) => setParams({ search })} placeholder={t('customers.search')} />
            <Select
              className="w-40"
              value={params.type ?? ''}
              onChange={(e) => setParams({ type: e.target.value })}
              placeholder={t('customers.allTypes')}
              options={CUSTOMER_TYPES.map((x) => ({ value: x, label: t(`common:customerTypes.${x}`) }))}
            />
            <Select
              className="w-40"
              value={params.city ?? ''}
              onChange={(e) => setParams({ city: e.target.value })}
              placeholder={t('filters.allCities')}
              options={CITIES.map((c) => ({ value: c, label: t(`common:cities.${c}`) }))}
            />
            <Switch
              className="rounded-lg border border-line px-3 py-2"
              checked={params.withBalance === 'true'}
              onChange={(on) => setParams({ withBalance: on ? 'true' : '' })}
              label={t('customers.withBalance')}
            />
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
              { value: '', label: t('statusFilter.all') },
              { value: 'true', label: t('statusFilter.active') },
              { value: 'false', label: t('statusFilter.inactive') },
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
          onRowClick={(r) => navigate(`/partners/customers/${r.id}`)}
          meta={data?.meta}
          onPageChange={(page) => setParams({ page })}
          onPageSizeChange={(pageSize) => setParams({ pageSize })}
          className={isFetching && !isLoading ? 'opacity-70 transition-opacity' : ''}
          emptyState={
            activeFilters === 0 ? (
              <EmptyState
                icon={Users}
                title={t('customers.empty')}
                description={t('customers.emptyHint')}
                action={
                  canManage && (
                    <Button icon={Plus} onClick={() => setForm({})}>
                      {t('customers.add')}
                    </Button>
                  )
                }
              />
            ) : undefined
          }
        />
      </Card>

      <CustomerFormModal open={!!form} customer={form?.customer} onClose={() => setForm(null)} />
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
