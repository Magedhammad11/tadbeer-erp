import { createBrowserRouter } from 'react-router';
import { PERMISSIONS as P } from '@/config/permissions';
import { ProtectedRoute, GuestRoute, PermissionGate, HomeRedirect } from '@/components/auth/guards';
import AppLayout from '@/components/layout/AppLayout';
import { FullPageLoader } from '@/components/ui';
import RouteErrorPage from '@/features/errors/RouteErrorPage';
import NotFoundPage from '@/features/errors/NotFoundPage';

/** Code-splitting: each page is downloaded only when first visited. */
const page = (importer) => async () => ({ Component: (await importer()).default });

/**
 * Route permissions are declared with `handle.permission` and enforced by <PermissionGate>
 * (inside AppLayout). A string means that permission; an array means ANY of them.
 */
export const router = createBrowserRouter([
  {
    path: '/login',
    element: <GuestRoute />,
    HydrateFallback: FullPageLoader,
    errorElement: <RouteErrorPage />,
    children: [{ index: true, lazy: page(() => import('@/features/auth/LoginPage')) }],
  },
  {
    // Full-screen POS (no sidebar)
    path: '/pos',
    element: (
      <ProtectedRoute>
        <PermissionGate />
      </ProtectedRoute>
    ),
    handle: { permission: P.POS_ACCESS },
    HydrateFallback: FullPageLoader,
    errorElement: <RouteErrorPage />,
    children: [{ index: true, lazy: page(() => import('@/features/pos/PosPage')) }],
  },
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    HydrateFallback: FullPageLoader,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <HomeRedirect /> },
      { path: 'dashboard', handle: { permission: P.DASHBOARD_VIEW }, lazy: page(() => import('@/features/dashboard/DashboardPage')) },

      // Inventory
      {
        path: 'inventory',
        handle: { permission: P.PRODUCTS_VIEW },
        children: [
          { path: 'products', lazy: page(() => import('@/features/inventory/ProductsPage')) },
          { path: 'products/new', handle: { permission: P.PRODUCTS_CREATE }, lazy: page(() => import('@/features/inventory/ProductFormPage')) },
          { path: 'products/:id/edit', handle: { permission: P.PRODUCTS_UPDATE }, lazy: page(() => import('@/features/inventory/ProductFormPage')) },
          { path: 'products/:id', lazy: page(() => import('@/features/inventory/ProductDetailsPage')) },
          { path: 'categories', lazy: page(() => import('@/features/inventory/CategoriesPage')) },
          { path: 'warehouses', lazy: page(() => import('@/features/inventory/WarehousesPage')) },
          { path: 'movements', lazy: page(() => import('@/features/inventory/StockMovementsPage')) },
        ],
      },

      // Sales
      {
        path: 'sales/invoices',
        handle: { permission: P.SALES_VIEW },
        children: [
          { index: true, lazy: page(() => import('@/features/sales/SalesInvoicesPage')) },
          { path: 'new', handle: { permission: P.SALES_CREATE }, lazy: page(() => import('@/features/sales/SalesInvoiceFormPage')) },
          { path: ':id', lazy: page(() => import('@/features/sales/SalesInvoiceDetailsPage')) },
        ],
      },

      // Purchases
      {
        path: 'purchases/orders',
        handle: { permission: P.PURCHASES_VIEW },
        children: [
          { index: true, lazy: page(() => import('@/features/purchases/PurchaseOrdersPage')) },
          { path: 'new', handle: { permission: P.PURCHASES_CREATE }, lazy: page(() => import('@/features/purchases/PurchaseOrderFormPage')) },
          { path: ':id/edit', handle: { permission: P.PURCHASES_CREATE }, lazy: page(() => import('@/features/purchases/PurchaseOrderFormPage')) },
          { path: ':id', lazy: page(() => import('@/features/purchases/PurchaseOrderDetailsPage')) },
        ],
      },

      // Customers & suppliers
      { path: 'partners/customers', handle: { permission: P.CUSTOMERS_VIEW }, lazy: page(() => import('@/features/partners/CustomersPage')) },
      { path: 'partners/customers/:id', handle: { permission: P.CUSTOMERS_VIEW }, lazy: page(() => import('@/features/partners/CustomerDetailsPage')) },
      { path: 'partners/suppliers', handle: { permission: P.SUPPLIERS_VIEW }, lazy: page(() => import('@/features/partners/SuppliersPage')) },
      { path: 'partners/suppliers/:id', handle: { permission: P.SUPPLIERS_VIEW }, lazy: page(() => import('@/features/partners/SupplierDetailsPage')) },

      // Invoices & payments
      { path: 'finance/invoices', handle: { permission: P.PAYMENTS_VIEW }, lazy: page(() => import('@/features/finance/InvoicesPage')) },
      { path: 'finance/payments', handle: { permission: P.PAYMENTS_VIEW }, lazy: page(() => import('@/features/finance/PaymentsPage')) },

      // Reports
      { path: 'reports', handle: { permission: P.REPORTS_VIEW }, lazy: page(() => import('@/features/reports/ReportsPage')) },

      // HR & access control
      { path: 'hr/employees', handle: { permission: P.EMPLOYEES_VIEW }, lazy: page(() => import('@/features/hr/EmployeesPage')) },
      { path: 'hr/users', handle: { permission: P.USERS_MANAGE }, lazy: page(() => import('@/features/hr/UsersPage')) },
      { path: 'hr/roles', handle: { permission: P.ROLES_MANAGE }, lazy: page(() => import('@/features/hr/RolesPage')) },

      // System
      { path: 'notifications', lazy: page(() => import('@/features/notifications/NotificationsPage')) },
      { path: 'settings', handle: { permission: P.SETTINGS_MANAGE }, lazy: page(() => import('@/features/settings/SettingsPage')) },
      { path: 'profile', lazy: page(() => import('@/features/auth/ProfilePage')) },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
], {
  // '/' in development; '/tadbeer-erp' when built for GitHub Pages (vite build --base=/tadbeer-erp/).
  basename: import.meta.env.BASE_URL.replace(/\/+$/, '') || '/',
});
