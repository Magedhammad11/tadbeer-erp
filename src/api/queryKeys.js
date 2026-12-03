/**
 * TanStack Query keys. Keep keys hierarchical so a mutation can invalidate
 * everything of a resource with queryClient.invalidateQueries({ queryKey: qk.products.all }).
 */
const resource = (name) => ({
  all: [name],
  lists: () => [name, 'list'],
  list: (params = {}) => [name, 'list', params],
  details: () => [name, 'detail'],
  detail: (id) => [name, 'detail', String(id)],
});

export const qk = {
  auth: { me: ['auth', 'me'] },
  dashboard: { all: ['dashboard'], summary: (params = {}) => ['dashboard', 'summary', params] },
  products: { ...resource('products'), lookup: (code) => ['products', 'lookup', code] },
  categories: resource('categories'),
  warehouses: resource('warehouses'),
  stockMovements: resource('stockMovements'),
  salesInvoices: resource('salesInvoices'),
  purchaseOrders: resource('purchaseOrders'),
  customers: { ...resource('customers'), statement: (id) => ['customers', 'statement', String(id)] },
  suppliers: { ...resource('suppliers'), statement: (id) => ['suppliers', 'statement', String(id)] },
  invoices: resource('invoices'),
  payments: resource('payments'),
  employees: resource('employees'),
  users: resource('users'),
  roles: resource('roles'),
  reports: { all: ['reports'], report: (type, params = {}) => ['reports', type, params] },
  notifications: { ...resource('notifications'), unreadCount: ['notifications', 'unread-count'] },
  activities: resource('activities'),
  settings: { all: ['settings'] },
};

/**
 * Data that changes after a sale / purchase / payment. Invalidate these after any
 * transaction so dashboards, stock levels and balances refresh everywhere.
 */
export const TRANSACTION_KEYS = [
  qk.products.all,
  qk.stockMovements.all,
  qk.salesInvoices.all,
  qk.purchaseOrders.all,
  qk.customers.all,
  qk.suppliers.all,
  qk.invoices.all,
  qk.payments.all,
  qk.dashboard.all,
  qk.reports.all,
  qk.notifications.all,
  qk.activities.all,
  qk.warehouses.all,
];
