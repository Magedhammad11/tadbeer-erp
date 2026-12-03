import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ShoppingCart, Boxes, Truck, Scale, Users } from 'lucide-react';
import { PageHeader, Tabs } from '@/components/ui';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import SalesReportTab from './tabs/SalesReportTab';
import InventoryReportTab from './tabs/InventoryReportTab';
import PurchasesReportTab from './tabs/PurchasesReportTab';
import ProfitLossTab from './tabs/ProfitLossTab';
import CustomersReportTab from './tabs/CustomersReportTab';

const TABS = [
  { value: 'sales', icon: ShoppingCart, Component: SalesReportTab },
  { value: 'inventory', icon: Boxes, Component: InventoryReportTab },
  { value: 'purchases', icon: Truck, Component: PurchasesReportTab },
  { value: 'profitLoss', icon: Scale, Component: ProfitLossTab },
  { value: 'customers', icon: Users, Component: CustomersReportTab },
];

export default function ReportsPage() {
  const { t } = useTranslation('reports');
  const [searchParams, setSearchParams] = useSearchParams();
  const active = TABS.find((tab) => tab.value === searchParams.get('tab')) ?? TABS[0];
  useDocumentTitle(`${t(`tabs.${active.value}`)} - ${t('title')}`);

  const setTab = (value) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('tab', value);
        return next;
      },
      { replace: true },
    );

  const ActiveTab = active.Component;

  return (
    <div>
      <PageHeader title={t('title')} subtitle={t('subtitle')} className="no-print" />
      <Tabs
        className="no-print mb-6"
        value={active.value}
        onChange={setTab}
        tabs={TABS.map((tab) => ({ value: tab.value, label: t(`tabs.${tab.value}`), icon: tab.icon }))}
      />
      <ActiveTab key={active.value} />
    </div>
  );
}
