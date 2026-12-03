import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { Provider as ReduxProvider } from 'react-redux';
import { RouterProvider } from 'react-router/dom';
import { Toaster } from 'sonner';
import { queryClient } from '@/app/queryClient';
import { store } from '@/app/store';
import { router } from '@/app/router';
import { AuthProvider } from '@/contexts/AuthContext';
import { PreferencesProvider, usePreferences } from '@/contexts/PreferencesContext';

function ThemedToaster() {
  const { isRtl, isDark } = usePreferences();
  return <Toaster position="top-center" richColors closeButton dir={isRtl ? 'rtl' : 'ltr'} theme={isDark ? 'dark' : 'light'} toastOptions={{ style: { fontFamily: 'inherit' } }} />;
}

/**
 * Provider order:
 *  TanStack Query (server state) -> Redux (POS cart) -> Preferences (lang/theme) -> Auth -> Router
 */
export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ReduxProvider store={store}>
        <PreferencesProvider>
          <AuthProvider>
            <RouterProvider router={router} />
            <ThemedToaster />
          </AuthProvider>
        </PreferencesProvider>
      </ReduxProvider>
      {import.meta.env.DEV && <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-right" />}
    </QueryClientProvider>
  );
}
