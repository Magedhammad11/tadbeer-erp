/**
 * ============================================================
 *  ALL API ENDPOINTS - the single place to change when the
 *  real backend / database is connected.
 * ============================================================
 *
 * - Paths are relative to VITE_API_BASE_URL (see .env).
 * - ":param" segments are filled by buildUrl(ENDPOINTS.x.detail, { id }).
 * - The mock API (src/mocks/handlers) registers exactly these paths, so the
 *   frontend and the mock server can never drift apart.
 *
 * Conventions expected from the backend:
 *   List      GET    /resource?page=1&pageSize=10&search=&sort=field&order=asc|desc
 *             -> { data: [...], meta: { page, pageSize, total, totalPages } }
 *   Detail    GET    /resource/:id          -> { data: {...} }
 *   Create    POST   /resource              -> { data: {...} }   (201)
 *   Update    PUT    /resource/:id          -> { data: {...} }
 *   Delete    DELETE /resource/:id          -> { ok: true }
 *   Errors    4xx/5xx -> { code, message, errors?: { field: 'rule' } }
 *   Auth      Authorization: Bearer <token>
 */
export const ENDPOINTS = {
  auth: {
    login: '/auth/login',
    me: '/auth/me',
    logout: '/auth/logout',
    changePassword: '/auth/change-password',
  },

  dashboard: {
    summary: '/dashboard/summary',
  },

  // Inventory
  products: { list: '/products', detail: '/products/:id', lookup: '/products/lookup/:code' },
  categories: { list: '/categories', detail: '/categories/:id' },
  warehouses: { list: '/warehouses', detail: '/warehouses/:id' },
  stockMovements: {
    list: '/stock-movements',
    adjust: '/stock-movements/adjust',
    transfer: '/stock-movements/transfer',
  },

  // Sales & POS
  salesInvoices: {
    list: '/sales-invoices',
    detail: '/sales-invoices/:id',
    cancel: '/sales-invoices/:id/cancel',
  },
  pos: {
    checkout: '/pos/checkout',
  },

  // Purchases
  purchaseOrders: {
    list: '/purchase-orders',
    detail: '/purchase-orders/:id',
    receive: '/purchase-orders/:id/receive',
    cancel: '/purchase-orders/:id/cancel',
  },

  // Customers & suppliers
  customers: { list: '/customers', detail: '/customers/:id', statement: '/customers/:id/statement' },
  suppliers: { list: '/suppliers', detail: '/suppliers/:id', statement: '/suppliers/:id/statement' },

  // Invoices & payments
  invoices: { list: '/invoices' },
  payments: { list: '/payments', detail: '/payments/:id' },

  // HR & access control
  employees: { list: '/employees', detail: '/employees/:id' },
  users: { list: '/users', detail: '/users/:id' },
  roles: { list: '/roles', detail: '/roles/:id' },

  // Reports
  reports: {
    sales: '/reports/sales',
    inventory: '/reports/inventory',
    purchases: '/reports/purchases',
    profitLoss: '/reports/profit-loss',
    customers: '/reports/customers',
  },

  // Notifications & activity
  notifications: {
    list: '/notifications',
    unreadCount: '/notifications/unread-count',
    markRead: '/notifications/:id/read',
    markAllRead: '/notifications/read-all',
  },
  activities: { list: '/activities' },

  // Settings
  settings: { get: '/settings', update: '/settings' },
  system: { reset: '/system/reset' },
};

/** Fills ":param" placeholders: buildUrl('/products/:id', { id: 5 }) -> '/products/5' */
export function buildUrl(pattern, params = {}) {
  return pattern.replace(/:(\w+)/g, (_, key) => {
    if (params[key] === undefined || params[key] === null) {
      throw new Error(`Missing URL param "${key}" for ${pattern}`);
    }
    return encodeURIComponent(params[key]);
  });
}
