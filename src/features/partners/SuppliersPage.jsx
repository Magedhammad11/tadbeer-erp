import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Plus, Download, Eye, Pencil, Trash, Ellipsis, Truck, HandCoins, ShoppingBag, CalendarClock, Power, PowerOff } from 'lucide-react';
import { PERMISSIONS as P } from '@/config/permissions';
import { useAuth } from '@/contexts/AuthContext';
import { suppliersService } from '@/api/services';
import { useListParams } from '@/hooks/useListParams';
import { useCategories } from '@/hooks/useLookups';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import {
  Avatar,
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
import { ALL_ROWS, supplierHooks, useQuickCreateParam } from './hooks';
import { CITIES } from './constants';
import { BalanceAmount, CategoryChips } from './components';
import { SupplierFormModal } from './SupplierFormModal';

export default function SuppliersPage() {
  const { t, i18n } = useTranslation('partners');
  const lang = i18n.language;
  useDocumentTitle(t('suppliers.title'));
  const navigate = useNavigate();
  const { can } = useAuth();
  const canManage = can(P.SUPPLIERS_MANAGE);

  const { params, setParams, toggleSort, resetParams, activeFilters } = useListParams({ pageSize: 10, sort: 'name', order: 'asc' });
  const { new: _new, ...listParams } = params;
  const { data, isLoading, isFetching, error, refetch } = supplierHooks.useList(listParams);
  const { data: all, isLoading: loadingAll } = supplierHooks.useList(ALL_ROWS, { staleTime: 60_000 });
  const { rows: categories } = useCategories();
  const remove = supplierHooks.useRemove({ onSuccess: () => toast.success(t('suppliers.deleted')) });
  const save = supplierHooks.useSave();

  const [form, setForm] = useState(null); // null | { supplier?: object }
  const [toDelete, setToDelete] = useState(null);

  useQuickCreateParam(() => {
    if (canManage) setForm({});
  });

  // Suppliers with purchase orders cannot be deleted - they are deactivated instead.
  const toggleActive = (supplier) =>
    save.mutate(
      { id: supplier.id, values: { ...supplier, active: !supplier.active } },
      { onSuccess: () => toast.success(supplier.active ? t('toast.deactivated') : t('toast.activated')) },
    );

  const stats = useMemo(() => {
    const rows = all?.data ?? [];
    return {
      total: rows.length,
      active: rows.filter((s) => s.active).length,
      payables: round2(rows.reduce((sum, s) => sum + Math.max(s.balance, 0), 0)),
      withBalance: rows.filter((s) => s.balance > 0).length,
      purchases: round2(rows.reduce((sum, s) => sum + s.totalPurchases, 0)),
      avgTerms: rows.length ? Math.round(rows.reduce((sum, s) => sum + (Number(s.paymentTermsDays) || 0), 0) / rows.length) : 0,
    };
  }, [all]);

  const categoryNames = (ids = []) =>
    ids
      .map((id) => categories.find((c) => String(c.id) === String(id)))
      .filter(Boolean)
      .map((c) => localizedName(c, lang))
      .join(' / ');

  const exportCsv = async () => {
    const res = await suppliersService.list({ ...listParams, page: 1, pageSize: 'all' });
    downloadCsv('suppliers', [
      { header: t('common:labels.code'), value: (r) => r.code },
      { header: t('common:labels.name'), value: (r) => localizedName(r, lang) },
      { header: t('form.fields.contactPerson'), value: (r) => r.contactPerson },
      { header: t('common:labels.phone'), value: (r) => r.phone },
      { header: t('common:labels.email'), value: (r) => r.email },
      { header: t('common:labels.city'), value: (r) => (r.city ? t(`common:cities.${r.city}`, { defaultValue: r.city }) : '') },
      { header: t('common:labels.taxNumber'), value: (r) => r.taxNumber },
      { header: t('suppliers.categories'), value: (r) => categoryNames(r.categoryIds) },
      { header: t('form.fields.paymentTerms'), value: (r) => r.paymentTermsDays },
      { header: t('suppliers.totalPurchases'), value: (r) => r.totalPurchases },
      { header: t('common:labels.balance'), value: (r) => r.balance },
      { header: t('suppliers.ordersCount'), value: (r) => r.ordersCount },
      { header: t('suppliers.lastOrder'), value: (r) => (r.lastOrderAt ? formatDate(r.lastOrderAt) : '') },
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
            <div className="max-w-60 truncate text-xs text-muted">{r.contactPerson || '-'}</div>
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
      key: 'categories',
      header: t('suppliers.categories'),
      cell: (r) => <CategoryChips ids={r.categoryIds} categories={categories} max={2} />,
    },
    {
      key: 'totalPurchases',
      header: t('suppliers.totalPurchases'),
      sortable: true,
      align: 'end',
      cell: (r) => <Money value={r.totalPurchases} className="font-medium" />,
    },
    {
      key: 'balance',
      header: t('common:labels.balance'),
      sortable: true,
      align: 'end',
      cell: (r) => <BalanceAmount value={r.balance} />,
    },
    {
      key: 'ordersCount',
      header: t('suppliers.ordersCount'),
      sortable: true,
      align: 'center',
      cell: (r) => <span className="num text-fg">{formatNumber(r.ordersCount)}</span>,
    },
    {
      key: 'lastOrderAt',
      header: t('suppliers.lastOrder'),
      sortable: true,
      cell: (r) => (r.lastOrderAt ? <span className="whitespace-nowrap text-muted">{formatDate(r.lastOrderAt)}</span> : <span className="text-subtle">-</span>),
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
                <DropdownItem icon={Eye} onClick={() => navigate(`/partners/suppliers/${r.id}`)}>
                  {t('common:actions.view')}
                </DropdownItem>
                {canManage && (
                  <>
                    <DropdownItem
                      icon={Pencil}
                      onClick={() => {
                        close();
                        setForm({ supplier: r });
                      }}
                    >
                      {t('common:actions.edit')}
                    </DropdownItem>
                    <DropdownItem
                      icon={r.active ? PowerOff : Power}
                      onClick={() => {
                        close();
                        toggleActive(r);
                      }}
                    >
                      {r.active ? t('actions.deactivate') : t('actions.activate')}
                    </DropdownItem>
                    {!r.hasTransactions && (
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
        title={t('suppliers.title')}
        subtitle={t('suppliers.subtitle')}
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={exportCsv}>
              {t('common:actions.exportCsv')}
            </Button>
            {canManage && (
              <Button icon={Plus} onClick={() => setForm({})}>
                {t('suppliers.add')}
              </Button>
            )}
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t('suppliers.stats.total')}
          icon={Truck}
          tone="brand"
          loading={loadingAll}
          value={<span className="num">{formatNumber(stats.total)}</span>}
          hint={t('suppliers.stats.activeCount', { n: formatNumber(stats.active) })}
        />
        <StatCard
          label={t('suppliers.stats.payables')}
          icon={HandCoins}
          tone="danger"
          loading={loadingAll}
          value={<Money value={stats.payables} decimals={0} />}
          hint={t('suppliers.stats.withBalance', { n: formatNumber(stats.withBalance) })}
          onClick={() => setParams({ withBalance: 'true', sort: 'balance', order: 'desc' })}
        />
        <StatCard
          label={t('suppliers.stats.purchases')}
          icon={ShoppingBag}
          tone="purple"
          loading={loadingAll}
          value={<Money value={stats.purchases} decimals={0} />}
          hint={t('suppliers.stats.purchasesHint')}
        />
        <StatCard
          label={t('suppliers.stats.avgTerms')}
          icon={CalendarClock}
          tone="info"
          loading={loadingAll}
          value={<span className="num">{t('suppliers.termsDays', { n: formatNumber(stats.avgTerms) })}</span>}
          hint={t('suppliers.stats.avgTermsHint')}
        />
      </div>

      <Card>
        <div className="flex flex-col gap-3 p-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <SearchInput value={params.search ?? ''} onChange={(search) => setParams({ search })} placeholder={t('suppliers.search')} />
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
              label={t('suppliers.withBalance')}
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
          onRowClick={(r) => navigate(`/partners/suppliers/${r.id}`)}
          meta={data?.meta}
          onPageChange={(page) => setParams({ page })}
          onPageSizeChange={(pageSize) => setParams({ pageSize })}
          className={isFetching && !isLoading ? 'opacity-70 transition-opacity' : ''}
          emptyState={
            activeFilters === 0 ? (
              <EmptyState
                icon={Truck}
                title={t('suppliers.empty')}
                description={t('suppliers.emptyHint')}
                action={
                  canManage && (
                    <Button icon={Plus} onClick={() => setForm({})}>
                      {t('suppliers.add')}
                    </Button>
                  )
                }
              />
            ) : undefined
          }
        />
      </Card>

      <SupplierFormModal open={!!form} supplier={form?.supplier} onClose={() => setForm(null)} />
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
