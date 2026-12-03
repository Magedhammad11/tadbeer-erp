import { useTranslation } from 'react-i18next';
import { ShieldCheck } from 'lucide-react';
import { LinkButton } from '@/components/ui';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export default function ForbiddenPage() {
  const { t } = useTranslation('errors');
  useDocumentTitle(t('pages.forbiddenTitle'));
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-amber-50 text-amber-600 dark:bg-amber-500/10">
        <ShieldCheck size={38} />
      </span>
      <div className="text-6xl font-black text-line-strong num">403</div>
      <h1 className="text-2xl font-bold text-fg">{t('pages.forbiddenTitle')}</h1>
      <p className="max-w-md text-muted">{t('pages.forbiddenText')}</p>
      <LinkButton to="/">{t('pages.goHome')}</LinkButton>
    </div>
  );
}
