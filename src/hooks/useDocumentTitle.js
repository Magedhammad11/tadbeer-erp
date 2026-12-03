import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

/** Sets the browser tab title: "Products | Tadbeer ERP" */
export function useDocumentTitle(title) {
  const { t } = useTranslation();
  useEffect(() => {
    const app = t('common:app.fullName');
    document.title = title ? `${title} | ${app}` : app;
  }, [title, t]);
}
