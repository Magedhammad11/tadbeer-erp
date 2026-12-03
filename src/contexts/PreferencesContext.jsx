import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import i18n from '@/i18n';
import { storage } from '@/lib/storage';

/**
 * UI preferences (Context API): language + direction, theme, sidebar state.
 * Persisted in localStorage under "tadbeer.preferences".
 */
const KEY = 'tadbeer.preferences';
const PreferencesContext = createContext(null);

function applyLanguage(language) {
  const html = document.documentElement;
  html.lang = language;
  html.dir = language === 'ar' ? 'rtl' : 'ltr';
}

export function PreferencesProvider({ children }) {
  const [prefs, setPrefs] = useState(() => ({
    language: 'ar',
    theme: 'light',
    sidebarCollapsed: false,
    ...storage.get(KEY, {}),
  }));

  useEffect(() => {
    storage.set(KEY, prefs);
  }, [prefs]);

  useEffect(() => {
    applyLanguage(prefs.language);
    if (i18n.language !== prefs.language) i18n.changeLanguage(prefs.language);
  }, [prefs.language]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = prefs.theme === 'dark' || (prefs.theme === 'system' && mq.matches);
      document.documentElement.classList.toggle('dark', dark);
    };
    apply();
    if (prefs.theme !== 'system') return undefined;
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [prefs.theme]);

  const setLanguage = useCallback((language) => {
    applyLanguage(language);
    setPrefs((p) => ({ ...p, language }));
  }, []);
  const setTheme = useCallback((theme) => setPrefs((p) => ({ ...p, theme })), []);
  const setSidebarCollapsed = useCallback((sidebarCollapsed) => setPrefs((p) => ({ ...p, sidebarCollapsed })), []);

  const value = useMemo(
    () => ({
      ...prefs,
      isRtl: prefs.language === 'ar',
      isDark: prefs.theme === 'dark' || (prefs.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches),
      setLanguage,
      toggleLanguage: () => setLanguage(prefs.language === 'ar' ? 'en' : 'ar'),
      setTheme,
      toggleTheme: () => setTheme(document.documentElement.classList.contains('dark') ? 'light' : 'dark'),
      setSidebarCollapsed,
      toggleSidebar: () => setSidebarCollapsed(!prefs.sidebarCollapsed),
    }),
    [prefs, setLanguage, setTheme, setSidebarCollapsed],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used inside <PreferencesProvider>');
  return ctx;
}
