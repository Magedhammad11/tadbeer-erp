import { useTranslation } from 'react-i18next';
import { Monitor, FileText } from 'lucide-react';
import { Badge } from '@/components/ui';

/** Where a sales invoice came from: the POS or the back office. */
export function SourceBadge({ source, className }) {
  const { t } = useTranslation();
  const Icon = source === 'pos' ? Monitor : FileText;
  return (
    <Badge tone={source === 'pos' ? 'purple' : 'brand'} className={className}>
      <Icon size={12} />
      {t(`common:sources.${source}`, { defaultValue: source })}
    </Badge>
  );
}
