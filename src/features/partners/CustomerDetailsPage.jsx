import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Pencil, TrendingUp, HandCoins, ReceiptText, ScrollText, Wallet, Phone, Mail, MapPin, Hash, Contact, Info } from 'lucide-react';
import { PERMISSIONS as P } from '@/config/permissions';
import { useAuth } from '@/contexts/AuthContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { Avatar, Badge, Button, Card, CardBody, CardHeader, DataTable, DetailItem, EmptyState, Money, PageHeader, StatCard, StatusBadge, Tabs } from '@/components/ui';
import { formatDate, formatNumber } from '@/lib/format';
import { cn, localizedName } from '@/lib/utils';
import NotFoundPage from '@/features/errors/NotFoundPage';
import { RecordPaymentModal } from '@/features/finance/RecordPaymentModal';
import { customerHooks, useCustomerInvoices, useTabParam } from './hooks';
import { AccountStatement } from './AccountStatement';
import { CustomerFormModal } from './CustomerFormModal';
import { BalanceAmount, ContactRow, CreditUsageCard, CustomerTypeBadge, DetailsSkeleton, PartyPayments } from './components';

export default function CustomerDetailsPage() {
  const { id } = useParams();
  const { t, i18n } = useTranslation('partners');
  const lang = i18n.language;
  const { can } = useAuth();
  const { data: customer, isLoading, error } = customerHooks.useOne(id);
  const [editOpen, setEditOpen] = useState(false);
  useDocumentTitle(localizedName(customer, lang) || t('customers.title'));

  const tabs = [
    { value: 'statement', label: t('tabs.statement'), icon: ScrollText },
    can(P.SALES_VIEW) && { value: 'invoices', label: t('tabs.invoices'), icon: ReceiptText },
    can(P.PAYMENTS_VIEW) && { value: 'payments', label: t('tabs.payments'), icon: Wallet },
  ].filter(Boolean);
  const [tab, setTab] = useTabParam(
    tabs.map((x) => x.value),
    'statement',
  );

  if (isLoading) return <DetailsSkeleton />;
  if (error?.status === 404 || !customer) return <NotFoundPage />;

  const name = localizedName(customer, lang);
  const secondaryName = lang === 'en' ? customer.name : customer.nameEn;
  const city = customer.city ? t(`common:cities.${customer.city}`, { defaultValue: customer.city }) : '';
  const location = [city, customer.address].filter(Boolean).join(' - ');

  return (
    <div>
      <PageHeader
        backTo="/partners/customers"
        title={name}
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2">
            <span className="num">{customer.code}</span>
            {secondaryName && secondaryName !== name && <span className="text-subtle">·</span>}
            {secondaryName && secondaryName !== name && <span>{secondaryName}</span>}
          </span>
        }
        badge={
          <>
            <CustomerTypeBadge type={customer.type} />
            {customer.isWalkIn && <Badge tone="info">{t('common:misc.walkIn')}</Badge>}
            <StatusBadge type="active" status={customer.active} />
          </>
        }
        actions={
          can(P.CUSTOMERS_MANAGE) && (
            <Button icon={Pencil} onClick={() => setEditOpen(true)}>
              {t('common:actions.edit')}
            </Button>
          )
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t('customers.totalSales')}
          icon={TrendingUp}
          tone="success"
          value={<Money value={customer.totalSales} decimals={0} />}
          hint={t('customers.details.salesHint')}
        />
        <StatCard
          label={t('customers.details.balance')}
          icon={HandCoins}
          tone={customer.balance > 0 ? 'warning' : 'teal'}
          value={<Money value={customer.balance} />}
          hint={customer.balance > 0 ? t('customers.details.balanceHint') : t('customers.details.settled')}
        />
        <StatCard
          label={t('customers.invoicesCount')}
          icon={ReceiptText}
          tone="brand"
          value={<span className="num">{formatNumber(customer.invoicesCount)}</span>}
          hint={customer.lastInvoiceAt ? t('customers.details.lastInvoiceHint', { date: formatDate(customer.lastInvoiceAt) }) : t('customers.details.noInvoicesYet')}
        />
        <CreditUsageCard balance={customer.balance} limit={customer.creditLimit} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="self-start">
          <CardHeader title={t('details.contact')} icon={Contact} />
          <CardBody className="flex flex-col gap-5">
            <div className="flex items-center gap-3 rounded-xl bg-surface-2 p-3">
              <Avatar name={name} size="lg" />
              <div className="min-w-0">
                <div className="truncate font-semibold text-fg">{name}</div>
                <div className="text-xs text-muted">{t('details.memberSince', { date: formatDate(customer.createdAt, { month: 'long' }) })}</div>
              </div>
            </div>
            <ul className="flex flex-col gap-3.5">
              <ContactRow icon={Phone} label={t('common:labels.phone')} value={customer.phone} href={customer.phone ? `tel:${customer.phone}` : undefined} ltr />
              <ContactRow icon={Mail} label={t('common:labels.email')} value={customer.email} href={customer.email ? `mailto:${customer.email}` : undefined} ltr />
              <ContactRow icon={MapPin} label={t('common:labels.address')} value={location} />
              <ContactRow icon={Hash} label={t('common:labels.taxNumber')} value={customer.taxNumber} ltr />
            </ul>
            <dl className="grid grid-cols-2 gap-4 border-t border-line pt-4">
              <DetailItem label={t('form.fields.creditLimit')}>
                {customer.creditLimit > 0 ? <Money value={customer.creditLimit} /> : <span className="text-muted">{t('customers.details.unlimited')}</span>}
              </DetailItem>
              <DetailItem label={t('common:labels.balance')}>
                <BalanceAmount value={customer.balance} limit={customer.creditLimit} className="-ms-2" />
              </DetailItem>
            </dl>
            {customer.notes && (
              <div className="rounded-xl border border-dashed border-line-strong p-3">
                <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-muted">
                  <Info size={13} />
                  {t('common:labels.notes')}
                </div>
                <p className="whitespace-pre-line text-sm text-fg">{customer.notes}</p>
              </div>
            )}
            {customer.isWalkIn && <p className="rounded-xl bg-sky-50 p-3 text-xs text-sky-800 dark:bg-sky-500/10 dark:text-sky-200">{t('customers.walkInHint')}</p>}
          </CardBody>
        </Card>

        <Card className="min-w-0 xl:col-span-2">
          <div className="px-3 pt-1">
            <Tabs value={tab} onChange={setTab} tabs={tabs} />
          </div>
          {tab === 'statement' && <AccountStatement key={customer.id} kind="customer" party={customer} />}
          {tab === 'invoices' && <CustomerInvoices key={customer.id} customer={customer} />}
          {tab === 'payments' && (
            <div className="pt-2">
              <PartyPayments key={customer.id} partyType="customer" partyId={customer.id} />
            </div>
          )}
        </Card>
      </div>

      <CustomerFormModal open={editOpen} customer={customer} onClose={() => setEditOpen(false)} />
    </div>
  );
}

/** Sales invoices of the customer, with a quick "record payment" for open ones. */
function CustomerInvoices({ customer }) {
  const { t, i18n } = useTranslation('partners');
  const navigate = useNavigate();
  const { can } = useAuth();
  const [page, setPage] = useState(1);
  const [paying, setPaying] = useState(null);
  const params = { customerId: customer.id, page, pageSize: 10, sort: 'date', order: 'desc' };
  const { data, isLoading, isFetching, error, refetch } = useCustomerInvoices(params);
  const canPay = can(P.PAYMENTS_CREATE);

  const columns = [
    { key: 'number', header: t('common:labels.number'), cell: (r) => <span className="num font-medium text-brand-600 dark:text-brand-400">{r.number}</span> },
    { key: 'date', header: t('common:labels.date'), cell: (r) => <span className="whitespace-nowrap text-muted">{formatDate(r.date)}</span> },
    {
      key: 'dueDate',
      header: t('common:labels.dueDate'),
      cell: (r) => <span className={cn('whitespace-nowrap', r.status === 'overdue' ? 'font-medium text-red-600 dark:text-red-400' : 'text-muted')}>{formatDate(r.dueDate)}</span>,
    },
    { key: 'total', header: t('common:labels.total'), align: 'end', cell: (r) => <Money value={r.total} className="font-medium" /> },
    { key: 'paid', header: t('common:labels.paid'), align: 'end', cell: (r) => <Money value={r.paid} className="text-muted" /> },
    {
      key: 'remaining',
      header: t('common:labels.remaining'),
      align: 'end',
      cell: (r) => <Money value={r.remaining} className={r.remaining > 0 ? 'font-semibold text-fg' : 'text-subtle'} />,
    },
    { key: 'status', header: t('common:labels.status'), cell: (r) => <StatusBadge type="invoice" status={r.status} /> },
    canPay && {
      key: 'actions',
      header: '',
      align: 'end',
      cell: (r) =>
        r.remaining > 0 && r.status !== 'cancelled' ? (
          <Button
            size="xs"
            variant="soft"
            icon={Wallet}
            onClick={(e) => {
              e.stopPropagation();
              setPaying(r);
            }}
          >
            {t('actions.collect')}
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
        onRowClick={(r) => navigate(`/sales/invoices/${r.id}`)}
        className={isFetching && !isLoading ? 'opacity-70 transition-opacity' : ''}
        emptyState={<EmptyState icon={ReceiptText} title={t('details.noInvoices')} description={t('details.noInvoicesHint')} />}
      />
      <RecordPaymentModal
        open={!!paying}
        onClose={() => setPaying(null)}
        invoice={paying ? { type: 'sale', id: paying.id, number: paying.number, remaining: paying.remaining, partyName: localizedName(customer, i18n.language) } : undefined}
      />
    </div>
  );
}
