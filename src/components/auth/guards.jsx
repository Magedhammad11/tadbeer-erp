import { Navigate, Outlet, useLocation, useMatches } from 'react-router';
import { useAuth } from '@/contexts/AuthContext';
import { FullPageLoader } from '@/components/ui';
import { NAV_ITEMS } from '@/config/navigation';
import ForbiddenPage from '@/features/errors/ForbiddenPage';

/** Requires a signed-in user; otherwise redirects to /login and comes back afterwards. */
export function ProtectedRoute({ children }) {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <FullPageLoader />;
  if (status !== 'authenticated') return <Navigate to="/login" replace state={{ from: location }} />;
  return children ?? <Outlet />;
}

/** Only for signed-out users (login page). */
export function GuestRoute({ children }) {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <FullPageLoader />;
  if (status === 'authenticated') return <Navigate to={location.state?.from?.pathname ?? '/'} replace />;
  return children ?? <Outlet />;
}

/**
 * Role-Based Access Control at route level.
 * Routes declare `handle: { permission: 'products.view' }` (string or list = any of).
 * Every matched route is checked, so nested routes can add stricter permissions.
 */
export function PermissionGate({ children }) {
  const { can } = useAuth();
  const matches = useMatches();
  const allowed = matches.every((m) => !m.handle?.permission || can(m.handle.permission));
  if (!allowed) return <ForbiddenPage />;
  return children ?? <Outlet />;
}

/** <Can permission="products.create">…</Can> - hides UI the user may not use. */
export function Can({ permission, fallback = null, children }) {
  const { can } = useAuth();
  return can(permission) ? children : fallback;
}

/** "/" sends each user to the first page their role can open (cashiers go straight to the POS). */
export function HomeRedirect() {
  const { can } = useAuth();
  const first = NAV_ITEMS.find((item) => can(item.permission));
  return <Navigate to={first?.path ?? '/profile'} replace />;
}
