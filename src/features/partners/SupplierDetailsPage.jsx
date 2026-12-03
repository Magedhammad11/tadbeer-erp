import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Pencil, ShoppingBag, HandCoins, ClipboardList, CalendarClock, ScrollText, Wallet, Phone, Mail, MapPin, Hash, UserRound, Contact, Info } from 'lucide-react';
import { PERMISSIONS as P } from '@/config/permissions';
import { useAuth } from '@/contexts/AuthContext';
import { useCategories } from '@/hooks/useLookups';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { Avatar, Button, Card, CardBody, CardHeader, DataTable, DetailItem, EmptyState, Money, PageHeader, StatCard, StatusBadge, Tabs } from '@/components/ui';
import { formatDate, formatNumber } from '@/lib/format';
import { cn, localizedName } from '@/lib/utils';
import NotFoundPage from '@/features/errors/NotFoundPage';
import { RecordPaymentModal } from '@/features/finance/RecordPaymentModal';
import { supplierHooks, useSupplierOrders, useTabParam } from './hooks';
import { AccountStatement } from './AccountStatement';
import { SupplierFormModal } from './SupplierFormModal';
import { BalanceAmount, CategoryChips, ContactRow, DetailsSkeleton, PartyPayments } from './components';

export default function SupplierDetailsPage() {
  const { id } = useParams();
  const { t, i18n } = useTranslation('partners');
  const lang = i18n.language;
  const { can } = useAuth();
  const { data: supplier, isLoading, error } = supplierHooks.useOne(id);
  const { rows: categories } = useCategories();
  const [editOpen, setEditOpen] = useState(false);
  useDocumentTitle(localizedName(supplier, lang) || t('suppliers.title'));

  const tabs = [
    { value: 'statement', label: t('tabs.statement'), icon: ScrollText },
    can(P.PURCHASES_VIEW) && { value: 'orders', label: t('tabs.orders'), icon: ClipboardList },
    can(P.PAYMENTS_VIEW) && { value: 'payments', label: t('tabs.payments'), icon: Wallet },
  ].filter(Boolean);
  const [tab, setTab] = useTabParam(
    tabs.map((x) => x.value),
    'statement',
  );

  if (isLoading) return <DetailsSkeleton />;
  if (error?.status === 404 || !supplier) return <NotFoundPage />;

  const name = localizedName(supplier, lang);
  const secondaryName = lang === 'en' ? supplier.name : supplier.nameEn;
  const city = supplier.city ? t(`common:cities.${supplier.city}`, { defaultValue: supplier.city }) : '';
  const location = [city, supplier.address].filter(Boolean).join(' - ');
  const terms = Number(supplier.paymentTermsDays) || 0;

  return (
    <div>
      <PageHeader
        backTo="/partners/suppliers"
        title={name}
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span className="num">{supplier.code}</span>
            {secondaryName && secondaryName !== name && <span className="text-subtle">·</span>}
            {secondaryName && secondaryName !== name && <span>{secondaryName}</span>}
          </span>
        }
        badge={<StatusBadge type="active" status={supplier.active} />}
        actions={
          can(P.SUPPLIERS_MANAGE) && (
            <Button icon={Pencil} onClick={() => setEditOpen(true)}>
              {t('common:actions.edit')}
            </Button>
          )
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t('suppliers.totalPurchases')}
          icon={ShoppingBag}
          tone="purple"
          value={<Money value={supplier.totalPurchases} decimals={0} />}
          hint={t('suppliers.details.purchasesHint')}
        />
        <StatCard
          label={t('suppliers.details.balance')}
          icon={HandCoins}
          tone={supplier.balance > 0 ? 'danger' : 'teal'}
          value={<Money value={supplier.balance} />}
          hint={supplier.balance > 0 ? t('suppliers.details.balanceHint') : t('suppliers.details.settled')}
        />
        <StatCard
          label={t('suppliers.ordersCount')}
          icon={ClipboardList}
          tone="brand"
          value={<span className="num">{formatNumber(supplier.ordersCount)}</span>}
          hint={supplier.lastOrderAt ? t('suppliers.details.lastOrderHint', { date: formatDate(supplier.lastOrderAt) }) : t('suppliers.details.noOrdersYet')}
        />
        <StatCard
          label={t('form.fields.paymentTerms')}
          icon={CalendarClock}
          tone="info"
          value={<span className="num">{t('suppliers.termsDays', { n: formatNumber(terms) })}</span>}
          hint={terms > 0 ? t('suppliers.details.termsHint', { n: formatNumber(terms) }) : t('suppliers.details.termsImmediate')}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="self-start">
          <CardHeader title={t('details.contact')} icon={Contact} />
          <CardBody className="flex flex-col gap-5">
            <div className="flex items-center gap-3 rounded-xl bg-surface-2 p-3">
              <Avatar name={name} size="lg" />
              <div className="min-w-0">
                <div className="truncate font-semibold text-fg">{name}</div>
                <div className="text-xs text-muted">{t('details.supplierSince', { date: formatDate(supplier.createdAt, { month: 'long' }) })}</div>
              </div>
            </div>
            <ul className="flex flex-col gap-3.5">
              <ContactRow icon={UserRound} label={t('form.fields.contactPerson')} value={supplier.contactPerson} />
              <ContactRow icon={Phone} label={t('common:labels.phone')} value={supplier.phone} href={supplier.phone ? `tel:${supplier.phone}` : undefined} ltr />
              <ContactRow icon={Mail} label={t('common:labels.email')} value={supplier.email} href={supplier.email ? `mailto:${supplier.email}` : undefined} ltr />
              <ContactRow icon={MapPin} label={t('common:labels.address')} value={location} />
              <ContactRow icon={Hash} label={t('common:labels.taxNumber')} value={supplier.taxNumber} ltr />
            </ul>
            <div className="border-t border-line pt-4">
              <div className="mb-2 text-xs text-muted">{t('form.fields.categories')}</div>
              <CategoryChips ids={supplier.categoryIds} categories={categories} max={0} />
            </div>
            <dl className="grid grid-cols-2 gap-4 border-t border-line pt-4">
              <DetailItem label={t('form.fields.paymentTerms')}>
                <span className="num">{t('suppliers.termsDays', { n: formatNumber(terms) })}</span>
              </DetailItem>
              <DetailItem label={t('common:labels.balance')}>
                <BalanceAmount value={supplier.balance} className="-ms-2" />
              </DetailItem>
            </dl>
            {supplier.notes && (
              <div className="rounded-xl border border-dashed border-line-strong p-3">
                <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-muted">
                  <Info size={13} />
                  {t('common:labels.notes')}
                </div>
                <p className="whitespace-pre-line text-sm text-fg">{supplier.notes}</p>
              </div>
            )}
          </CardBody>
        </Card>

        <Card className="min-w-0 xl:col-span-2">
          <div className="px-3 pt-1">
            <Tabs value={tab} onChange={setTab} tabs={tabs} />
          </div>
          {tab === 'statement' && <AccountStatement key={supplier.id} kind="supplier" party={supplier} />}
          {tab === 'orders' && <SupplierOrders key={supplier.id} supplier={supplier} />}
          {tab === 'payments' && (
            <div className="pt-2">
              <PartyPayments key={supplier.id} partyType="supplier" partyId={supplier.id} />
            </div>
          )}
        </Card>
      </div>

      <SupplierFormModal open={editOpen} supplier={supplier} onClose={() => setEditOpen(false)} />
    </div>
  );
}

/** Purchase orders of the supplier, with a quick "record payment" for received, unpaid ones. */
function SupplierOrders({ supplier }) {
  const { t, i18n } = useTranslation('partners');
  const navigate = useNavigate();
  const { can } = useAuth();
  const [page, setPage] = useState(1);
  const [paying, setPaying] = useState(null);
  const params = { supplierId: supplier.id, page, pageSize: 10, sort: 'date', order: 'desc' };
  const { data, isLoading, isFetching, error, refetch } = useSupplierOrders(params);
  const canPay = can(P.PAYMENTS_CREATE);

  const columns = [
    { key: 'number', header: t('common:labels.number'), cell: (r) => <span className="num font-medium text-brand-600 dark:text-brand-400">{r.number}</span> },
    { key: 'date', header: t('common:labels.date'), cell: (r) => <span className="whitespace-nowrap text-muted">{formatDate(r.date)}</span> },
    { key: 'status', header: t('details.orderStatus'), cell: (r) => <StatusBadge type="po" status={r.status} /> },
    { key: 'total', header: t('common:labels.total'), align: 'end', cell: (r) => <Money value={r.total} className="font-medium" /> },
    { key: 'paid', header: t('common:labels.paid'), align: 'end', cell: (r) => <Money value={r.paid} className="text-muted" /> },
    {
      key: 'remaining',
      header: t('common:labels.remaining'),
      align: 'end',
      cell: (r) => <Money value={r.remaining} className={r.remaining > 0 ? 'font-semibold text-fg' : 'text-subtle'} />,
    },
    {
      key: 'paymentStatus',
      header: t('details.paymentStatus'),
      cell: (r) => (
        <div className="flex flex-col items-start gap-0.5">
          <StatusBadge type="invoice" status={r.paymentStatus} />
          {r.status === 'received' && r.dueDate && r.remaining > 0 && (
            <span className={cn('text-[11px]', r.paymentStatus === 'overdue' ? 'text-red-600 dark:text-red-400' : 'text-muted')}>
              {t('details.dueOn', { date: formatDate(r.dueDate) })}
            </span>
          )}
        </div>
      ),
    },
    canPay && {
      key: 'actions',
      header: '',
      align: 'end',
      cell: (r) =>
        r.status === 'received' && r.remaining > 0 ? (
          <Button
            size="xs"
            variant="soft"
            icon={Wallet}
            onClick={(e) => {
              e.stopPropagation();
              setPaying(r);
            }}
          >
            {t('actions.pay')}
          </Button>
        ) : null,
    },
  ].filter(Boolean);

  return (
    <div className="pt-2">
      <DataTable
        dense
        columns={columns}
        rows={data?.data}
        loading={isLoading}
        error={error}
        onRetry={refetch}
        skeletonRows={5}
        meta={data?.meta}
        onPageChange={setPage}
        onRowClick={(r) => navigate(`/purchases/orders/${r.id}`)}
        className={isFetching && !isLoading ? 'opacity-70 transition-opacity' : ''}
        emptyState={<EmptyState icon={ClipboardList} title={t('details.noOrders')} description={t('details.noOrdersHint')} />}
      />
      <RecordPaymentModal
        open={!!paying}
        onClose={() => setPaying(null)}
        invoice={paying ? { type: 'purchase', id: paying.id, number: paying.number, remaining: paying.remaining, partyName: localizedName(supplier, i18n.language) } : undefined}
      />
    </div>
  );
}
