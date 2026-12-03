import { LayoutDashboard, Boxes, ShoppingCart, Truck, Handshake, Wallet, ChartColumn, UserCog, Settings } from 'lucide-react';
import { PERMISSIONS as P, PERMISSION_GROUPS, ALL_PERMISSIONS } from '@/config/permissions';

/** Department keys (labels in common:departments). */
export const DEPARTMENTS = ['management', 'sales', 'accounting', 'warehouse', 'hr', 'it'];

/** Positions that naturally belong to each department (labels in common:positions). */
export const DEPARTMENT_POSITIONS = {
  management: ['general_manager', 'executive_assistant'],
  sales: ['sales_manager', 'sales_rep', 'cashier'],
  accounting: ['chief_accountant', 'accountant'],
  warehouse: ['warehouse_manager', 'storekeeper', 'driver'],
  hr: ['hr_manager', 'hr_specialist'],
  it: ['it_specialist'],
};

export const POSITIONS = Object.values(DEPARTMENT_POSITIONS).flat();
export const EMPLOYEE_STATUSES = ['active', 'on_leave', 'terminated'];
export const GENDERS = ['male', 'female'];

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PHONE_RE = /^\+?\d{8,15}$/;

/** '' / null -> undefined so z.coerce.number() reports "required" instead of silently becoming 0. */
export const emptyToUndefined = (v) => (v === '' || v === null ? undefined : v);

// ---------------------------------------------------------------- permissions

/** Every concrete permission, in matrix order. */
export const ALL_PERMISSION_LIST = PERMISSION_GROUPS.flatMap((g) => g.permissions);

/** i18n key suffix used by hr:permissions.* / hr:permissionHints.* */
export const permissionKey = (p) => p.replace('.', '_');

export const GROUP_ICONS = {
  dashboard: LayoutDashboard,
  inventory: Boxes,
  sales: ShoppingCart,
  purchases: Truck,
  partners: Handshake,
  finance: Wallet,
  reports: ChartColumn,
  hr: UserCog,
  settings: Settings,
};

/**
 * Action permission -> the view permission it needs to be useful.
 * Checking an action grants its view; removing a view removes the actions that depend on it.
 */
export const REQUIRES_VIEW = (() => {
  const map = {};
  for (const p of ALL_PERMISSION_LIST) {
    const [resource, action] = p.split('.');
    const view = `${resource}.view`;
    if (action !== 'view' && ALL_PERMISSION_LIST.includes(view)) map[p] = view;
  }
  map[P.INVENTORY_ADJUST] = P.PRODUCTS_VIEW;
  map[P.WAREHOUSES_MANAGE] = P.PRODUCTS_VIEW;
  return map;
})();

export const isFullAccess = (role) => !!role?.permissions?.includes(ALL_PERMISSIONS);

/** Number of concrete permissions a role grants ('*' counts as all). */
export function grantedCount(role) {
  if (!role) return 0;
  if (isFullAccess(role)) return ALL_PERMISSION_LIST.length;
  return (role.permissions ?? []).filter((p) => ALL_PERMISSION_LIST.includes(p)).length;
}

export const localizedDescription = (entity, lang) => (lang === 'en' && entity?.descriptionEn ? entity.descriptionEn : entity?.description ?? '');
