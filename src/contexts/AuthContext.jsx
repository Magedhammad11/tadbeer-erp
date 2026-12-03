import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import i18n from '@/i18n';
import { authService } from '@/api/services';
import { tokenStorage } from '@/lib/storage';
import { hasPermission } from '@/config/permissions';

/**
 * Authentication state (Context API).
 * status: 'loading' (checking a saved token) | 'authenticated' | 'anonymous'
 */
const AuthContext = createContext(null);
const ANONYMOUS = { status: 'anonymous', user: null, permissions: [] };

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState(() => (tokenStorage.get() ? { ...ANONYMOUS, status: 'loading' } : ANONYMOUS));

  const loadMe = useCallback(async () => {
    const { user, permissions } = await authService.me();
    setState({ status: 'authenticated', user, permissions });
    return user;
  }, []);

  // Restore the session from a saved token on first load.
  useEffect(() => {
    if (!tokenStorage.get()) return;
    loadMe().catch(() => {
      tokenStorage.clear();
      setState(ANONYMOUS);
    });
  }, [loadMe]);

  // Any 401 from the API signs the user out.
  useEffect(() => {
    const onUnauthorized = () => {
      if (!tokenStorage.get()) return;
      tokenStorage.clear();
      queryClient.clear();
      setState(ANONYMOUS);
      toast.error(i18n.t('auth:sessionExpired'), { id: 'session-expired' });
    };
    window.addEventListener('auth:unauthorized', onUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', onUnauthorized);
  }, [queryClient]);

  const login = useCallback(
    async (credentials) => {
      const { token, user, permissions } = await authService.login(credentials);
      tokenStorage.set(token);
      queryClient.clear();
      setState({ status: 'authenticated', user, permissions });
      return user;
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // ignore - we sign out locally anyway
    }
    tokenStorage.clear();
    queryClient.clear();
    setState(ANONYMOUS);
  }, [queryClient]);

  const can = useCallback((permission) => hasPermission(state.permissions, permission), [state.permissions]);

  const value = useMemo(
    () => ({
      ...state,
      isAuthenticated: state.status === 'authenticated',
      login,
      logout,
      can,
      refreshUser: loadMe,
    }),
    [state, login, logout, can, loadMe],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

/** const canEdit = usePermission(PERMISSIONS.PRODUCTS_UPDATE) */
export function usePermission(permission) {
  return useAuth().can(permission);
}
