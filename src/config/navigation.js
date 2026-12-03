import {
  LayoutDashboard,
  Store,
  Package,
  Layers,
  Warehouse,
  ArrowLeftRight,
  ShoppingCart,
  Truck,
  Users,
  Building,
  FileText,
  Wallet,
  ChartColumn,
  UserRound,
  UserCog,
  ShieldCheck,
  Bell,
  Settings,
  Boxes,
} from 'lucide-react';
import { PERMISSIONS as P } from './permissions';

/**
 * Sidebar structure. Labels come from locales/<lang>/nav.json (items.<key>).
 * An item is shown only when the user has its permission; a parent with children is
 * shown when at least one child is visible.
 */
export const NAV_GROUPS = [
  {
    key: 'main',
    items: [
      { key: 'dashboard', path: '/dashboard', icon: LayoutDashboard, permission: P.DASHBOARD_VIEW },
      { key: 'pos', path: '/pos', icon: Store, permission: P.POS_ACCESS, highlight: true },
    ],
  },
  {
    key: 'operations',
    items: [
      {
        key: 'inventory',
        icon: Boxes,
        children: [
          { key: 'products', path: '/inventory/products', icon: Package, permission: P.PRODUCTS_VIEW },
          { key: 'categories', path: '/inventory/categories', icon: Layers, permission: P.PRODUCTS_VIEW },
          { key: 'warehouses', path: '/inventory/warehouses', icon: Warehouse, permission: P.PRODUCTS_VIEW },
          { key: 'stockMovements', path: '/inventory/movements', icon: ArrowLeftRight, permission: P.PRODUCTS_VIEW },
        ],
      },
      { key: 'salesInvoices', path: '/sales/invoices', icon: ShoppingCart, permission: P.SALES_VIEW },
      { key: 'purchaseOrders', path: '/purchases/orders', icon: Truck, permission: P.PURCHASES_VIEW },
      {
        key: 'partners',
        icon: Users,
        children: [
          { key: 'customers', path: '/partners/customers', icon: Users, permission: P.CUSTOMERS_VIEW },
          { key: 'suppliers', path: '/partners/suppliers', icon: Building, permission: P.SUPPLIERS_VIEW },
        ],
      },
    ],
  },
  {
    key: 'finance',
    items: [
      { key: 'invoices', path: '/finance/invoices', icon: FileText, permission: P.PAYMENTS_VIEW },
      { key: 'payments', path: '/finance/payments', icon: Wallet, permission: P.PAYMENTS_VIEW },
      { key: 'reports', path: '/reports', icon: ChartColumn, permission: P.REPORTS_VIEW },
    ],
  },
  {
    key: 'management',
    items: [
      {
        key: 'hr',
        icon: UserCog,
        children: [
          { key: 'employees', path: '/hr/employees', icon: UserRound, permission: P.EMPLOYEES_VIEW },
          { key: 'users', path: '/hr/users', icon: UserCog, permission: P.USERS_MANAGE },
          { key: 'roles', path: '/hr/roles', icon: ShieldCheck, permission: P.ROLES_MANAGE },
        ],
      },
      { key: 'notifications', path: '/notifications', icon: Bell, permission: null },
      { key: 'settings', path: '/settings', icon: Settings, permission: P.SETTINGS_MANAGE },
    ],
  },
];

/** Flat list of every navigable page in sidebar order (used for "home" redirect & quick search). */
export const NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items.flatMap((item) => (item.children ? item.children : [item])));
