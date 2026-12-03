import { useTranslation } from 'react-i18next';
import { Search } from 'lucide-react';
import { LinkButton } from '@/components/ui';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export default function NotFoundPage() {
  const { t } = useTranslation('errors');
  useDocumentTitle(t('pages.notFoundTitle'));
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-brand-50 text-brand-600 dark:bg-brand-500/10">
        <Search size={38} />
      </span>
      <div className="text-6xl font-black text-line-strong num">404</div>
      <h1 className="text-2xl font-bold text-fg">{t('pages.notFoundTitle')}</h1>
      <p className="max-w-md text-muted">{t('pages.notFoundText')}</p>
      <LinkButton to="/">{t('pages.goHome')}</LinkButton>
    </div>
  );
}
