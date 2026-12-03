import { useRouteError, isRouteErrorResponse } from 'react-router';
import { useTranslation } from 'react-i18next';
import { TriangleExclamationPoint, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui';
import NotFoundPage from './NotFoundPage';

/** Shown when a page throws while rendering or a lazy chunk fails to load. */
export default function RouteErrorPage() {
  const error = useRouteError();
  const { t } = useTranslation('errors');
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;
  if (import.meta.env.DEV) console.error(error);
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-app p-6 text-center">
      <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-red-50 text-red-600 dark:bg-red-500/10">
        <TriangleExclamationPoint size={38} />
      </span>
      <h1 className="text-2xl font-bold text-fg">{t('pages.crashTitle')}</h1>
      <p className="max-w-md text-muted">{t('pages.crashText')}</p>
      {import.meta.env.DEV && error?.message && (
        <pre className="max-w-2xl overflow-auto rounded-lg bg-surface-3 p-3 text-start text-xs text-red-600" dir="ltr">
          {error.message}
        </pre>
      )}
      <div className="flex gap-2">
        <Button icon={RotateCcw} onClick={() => window.location.reload()}>
          {t('common:actions.retry')}
        </Button>
        <Button variant="secondary" onClick={() => (window.location.href = import.meta.env.BASE_URL)}>
          {t('pages.goHome')}
        </Button>
      </div>
    </div>
  );
}
