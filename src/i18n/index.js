/**
 * i18n setup. Every JSON file in src/locales/<lang>/<namespace>.json is loaded
 * automatically - to add a namespace just create the file in both languages.
 *
 *   const { t } = useTranslation('inventory');   t('products.title')
 *   t('common:actions.save')                      // other namespace
 */
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { storage } from '@/lib/storage';

const modules = import.meta.glob('../locales/*/*.json', { eager: true });

const resources = {};
for (const [path, mod] of Object.entries(modules)) {
  const match = path.match(/locales\/([\w-]+)\/([\w-]+)\.json$/);
  if (!match) continue;
  const [, lang, ns] = match;
  resources[lang] ??= {};
  resources[lang][ns] = mod.default ?? mod;
}

export const SUPPORTED_LANGUAGES = ['ar', 'en'];
const saved = storage.get('tadbeer.preferences', {});

i18n.use(initReactI18next).init({
  resources,
  lng: SUPPORTED_LANGUAGES.includes(saved.language) ? saved.language : 'ar',
  fallbackLng: 'ar',
  defaultNS: 'common',
  ns: Object.keys(resources.ar ?? {}),
  interpolation: { escapeValue: false },
  returnNull: false,
});

export default i18n;
