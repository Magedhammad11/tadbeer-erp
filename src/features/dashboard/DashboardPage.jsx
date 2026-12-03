import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { CalendarDays, ChartColumn, Plus, RefreshCw, Truck, CircleExclamationPoint } from 'lucide-react';
import { PERMISSIONS as P } from '@/config/permissions';
import { useAuth } from '@/contexts/AuthContext';
import { dashboardService } from '@/api/services';
import { qk } from '@/api/queryKeys';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { Button, Card, EmptyState, LinkButton } from '@/components/ui';
import { cn, localizedName } from '@/lib/utils';
import { KpiGrid } from './KpiGrid';
import { RevenueTrendCard, CategoryDonutCard, TopProductsCard, PaymentMethodsCard } from './DashboardCharts';
import { RecentInvoicesCard, LowStockCard, ActivityFeedCard } from './DashboardLists';

function greetingKey(date = new Date()) {
  const h = date.getHours();
  if (h < 12) return 'greeting.morning';
  if (h < 17) return 'greeting.afternoon';
  return 'greeting.evening';
}

function longToday(lang) {
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
}

function DashboardHeader({ onRefresh, refreshing }) {
  const { t, i18n } = useTranslation('dashboard');
  const { user, can } = useAuth();
  const firstName = localizedName(user, i18n.language).split(/\s+/)[0] ?? '';

  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-medium text-muted shadow-card">
          <CalendarDays size={13} className="text-brand-600 dark:text-brand-300" />
          {longToday(i18n.language)}
        </span>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-fg sm:text-[1.75rem]">{t(greetingKey(), { name: firstName })}</h1>
        <p className="mt-1 text-sm text-muted">{t('subtitle')}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="icon" onClick={onRefresh} aria-label={t('actions.refresh')} title={t('actions.refresh')}>
          <RefreshCw size={16} className={cn(refreshing && 'animate-spin')} />
        </Button>
        {can(P.REPORTS_VIEW) && (
          <LinkButton to="/reports" variant="secondary" icon={ChartColumn}>
            {t('actions.reports')}
          </LinkButton>
        )}
        {can(P.PURCHASES_CREATE) && (
          <LinkButton to="/purchases/orders/new" variant="secondary" icon={Truck}>
            {t('actions.newPurchase')}
          </LinkButton>
        )}
        {can(P.SALES_CREATE) && (
          <LinkButton to="/sales/invoices/new" icon={Plus}>
            {t('actions.newInvoice')}
          </LinkButton>
        )}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { t } = useTranslation('dashboard');
  useDocumentTitle(t('title'));
  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: qk.dashboard.summary(),
    queryFn: () => dashboardService.summary(),
    staleTime: 60_000,
  });
  const loading = isLoading;

  return (
    <div>
      <DashboardHeader onRefresh={() => refetch()} refreshing={isFetching && !isLoading} />

      {error && !data ? (
        <Card>
          <EmptyState
            icon={CircleExclamationPoint}
            title={t('loadFailed')}
            description={error.message}
            action={
              <Button variant="secondary" size="sm" onClick={() => refetch()}>
                {t('common:actions.retry')}
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-6">
          <KpiGrid data={data} loading={loading} />

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <RevenueTrendCard data={data} loading={loading} className="xl:col-span-2" />
            <CategoryDonutCard data={data} loading={loading} />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-3">
            <TopProductsCard data={data} loading={loading} />
            <PaymentMethodsCard data={data} loading={loading} />
            <LowStockCard data={data} loading={loading} className="lg:col-span-2 xl:col-span-1" />
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <RecentInvoicesCard data={data} loading={loading} className="xl:col-span-2" />
            <ActivityFeedCard data={data} loading={loading} />
          </div>
        </div>
      )}
    </div>
  );
}
