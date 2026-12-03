/**
 * Single source of truth for Role-Based Access Control (RBAC).
 * Used by the UI (routes, sidebar, buttons) AND by the mock API (endpoint guards),
 * so a real backend should enforce the same permission keys.
 */
export const PERMISSIONS = {
  DASHBOARD_VIEW: 'dashboard.view',

  PRODUCTS_VIEW: 'products.view',
  PRODUCTS_CREATE: 'products.create',
  PRODUCTS_UPDATE: 'products.update',
  PRODUCTS_DELETE: 'products.delete',
  INVENTORY_ADJUST: 'inventory.adjust',
  WAREHOUSES_MANAGE: 'warehouses.manage',

  SALES_VIEW: 'sales.view',
  SALES_CREATE: 'sales.create',
  SALES_CANCEL: 'sales.cancel',
  POS_ACCESS: 'pos.access',

  PURCHASES_VIEW: 'purchases.view',
  PURCHASES_CREATE: 'purchases.create',
  PURCHASES_RECEIVE: 'purchases.receive',

  CUSTOMERS_VIEW: 'customers.view',
  CUSTOMERS_MANAGE: 'customers.manage',
  SUPPLIERS_VIEW: 'suppliers.view',
  SUPPLIERS_MANAGE: 'suppliers.manage',

  PAYMENTS_VIEW: 'payments.view',
  PAYMENTS_CREATE: 'payments.create',

  REPORTS_VIEW: 'reports.view',

  EMPLOYEES_VIEW: 'employees.view',
  EMPLOYEES_MANAGE: 'employees.manage',
  USERS_MANAGE: 'users.manage',
  ROLES_MANAGE: 'roles.manage',

  SETTINGS_MANAGE: 'settings.manage',
};

/** Wildcard granted to the super admin role. */
export const ALL_PERMISSIONS = '*';

/** Grouping used by the Roles & Permissions matrix screen. */
export const PERMISSION_GROUPS = [
  { key: 'dashboard', permissions: [PERMISSIONS.DASHBOARD_VIEW] },
  {
    key: 'inventory',
    permissions: [
      PERMISSIONS.PRODUCTS_VIEW,
      PERMISSIONS.PRODUCTS_CREATE,
      PERMISSIONS.PRODUCTS_UPDATE,
      PERMISSIONS.PRODUCTS_DELETE,
      PERMISSIONS.INVENTORY_ADJUST,
      PERMISSIONS.WAREHOUSES_MANAGE,
    ],
  },
  {
    key: 'sales',
    permissions: [PERMISSIONS.SALES_VIEW, PERMISSIONS.SALES_CREATE, PERMISSIONS.SALES_CANCEL, PERMISSIONS.POS_ACCESS],
  },
  {
    key: 'purchases',
    permissions: [PERMISSIONS.PURCHASES_VIEW, PERMISSIONS.PURCHASES_CREATE, PERMISSIONS.PURCHASES_RECEIVE],
  },
  {
    key: 'partners',
    permissions: [
      PERMISSIONS.CUSTOMERS_VIEW,
      PERMISSIONS.CUSTOMERS_MANAGE,
      PERMISSIONS.SUPPLIERS_VIEW,
      PERMISSIONS.SUPPLIERS_MANAGE,
    ],
  },
  { key: 'finance', permissions: [PERMISSIONS.PAYMENTS_VIEW, PERMISSIONS.PAYMENTS_CREATE] },
  { key: 'reports', permissions: [PERMISSIONS.REPORTS_VIEW] },
  {
    key: 'hr',
    permissions: [
      PERMISSIONS.EMPLOYEES_VIEW,
      PERMISSIONS.EMPLOYEES_MANAGE,
      PERMISSIONS.USERS_MANAGE,
      PERMISSIONS.ROLES_MANAGE,
    ],
  },
  { key: 'settings', permissions: [PERMISSIONS.SETTINGS_MANAGE] },
];

/**
 * @param {string[]} granted permissions of the current user (may contain '*')
 * @param {string | string[]} required one permission or a list (user needs ANY of them)
 */
export function hasPermission(granted = [], required) {
  if (!required || (Array.isArray(required) && required.length === 0)) return true;
  if (granted.includes(ALL_PERMISSIONS)) return true;
  const list = Array.isArray(required) ? required : [required];
  return list.some((p) => granted.includes(p));
}
