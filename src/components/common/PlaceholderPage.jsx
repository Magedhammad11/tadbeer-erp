import { useTranslation } from 'react-i18next';
import { Hammer } from 'lucide-react';
import { Card, EmptyState, PageHeader } from '@/components/ui';

/** Temporary page used while a module is being built. */
export default function PlaceholderPage({ navKey }) {
  const { t } = useTranslation('nav');
  return (
    <div>
      <PageHeader title={t(`items.${navKey}`)} />
      <Card>
        <EmptyState icon={Hammer} title={t('common:misc.comingSoon')} />
      </Card>
    </div>
  );
}
