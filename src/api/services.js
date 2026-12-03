/**
 * API services - one object per resource. Components never call axios directly;
 * they use these functions through TanStack Query hooks.
 *
 * Every list function accepts a params object (page, pageSize, search, sort, order, filters...)
 * and returns { data, meta }. Detail/create/update return the "data" object directly.
 */
import { http } from './client';
import { ENDPOINTS, buildUrl } from './endpoints';

const unwrap = (res) => res.data;

/** Standard CRUD service for a resource defined in ENDPOINTS. */
function crud(resource) {
  return {
    list: (params) => http.get(resource.list, params),
    get: (id) => http.get(buildUrl(resource.detail, { id })).then(unwrap),
    create: (body) => http.post(resource.list, body).then(unwrap),
    update: (id, body) => http.put(buildUrl(resource.detail, { id }), body).then(unwrap),
    remove: (id) => http.delete(buildUrl(resource.detail, { id })),
  };
}

export const authService = {
  login: (credentials) => http.post(ENDPOINTS.auth.login, credentials).then(unwrap),
  me: () => http.get(ENDPOINTS.auth.me).then(unwrap),
  logout: () => http.post(ENDPOINTS.auth.logout),
  changePassword: (body) => http.post(ENDPOINTS.auth.changePassword, body),
};

export const dashboardService = {
  summary: (params) => http.get(ENDPOINTS.dashboard.summary, params).then(unwrap),
};

// ---------------- inventory
export const productsService = {
  ...crud(ENDPOINTS.products),
  lookup: (code, params) => http.get(buildUrl(ENDPOINTS.products.lookup, { code }), params).then(unwrap),
};
export const categoriesService = crud(ENDPOINTS.categories);
export const warehousesService = crud(ENDPOINTS.warehouses);
export const stockMovementsService = {
  list: (params) => http.get(ENDPOINTS.stockMovements.list, params),
  adjust: (body) => http.post(ENDPOINTS.stockMovements.adjust, body).then(unwrap),
  transfer: (body) => http.post(ENDPOINTS.stockMovements.transfer, body).then(unwrap),
};

// ---------------- sales & POS
export const salesInvoicesService = {
  list: (params) => http.get(ENDPOINTS.salesInvoices.list, params),
  get: (id) => http.get(buildUrl(ENDPOINTS.salesInvoices.detail, { id })).then(unwrap),
  create: (body) => http.post(ENDPOINTS.salesInvoices.list, body).then(unwrap),
  cancel: (id, reason) => http.post(buildUrl(ENDPOINTS.salesInvoices.cancel, { id }), { reason }).then(unwrap),
};
export const posService = {
  /** returns { data: invoice, change, tendered } */
  checkout: (body) => http.post(ENDPOINTS.pos.checkout, body),
};

// ---------------- purchases
export const purchaseOrdersService = {
  list: (params) => http.get(ENDPOINTS.purchaseOrders.list, params),
  get: (id) => http.get(buildUrl(ENDPOINTS.purchaseOrders.detail, { id })).then(unwrap),
  create: (body) => http.post(ENDPOINTS.purchaseOrders.list, body).then(unwrap),
  update: (id, body) => http.put(buildUrl(ENDPOINTS.purchaseOrders.detail, { id }), body).then(unwrap),
  receive: (id) => http.post(buildUrl(ENDPOINTS.purchaseOrders.receive, { id })).then(unwrap),
  cancel: (id, reason) => http.post(buildUrl(ENDPOINTS.purchaseOrders.cancel, { id }), { reason }).then(unwrap),
};

// ---------------- partners
export const customersService = {
  ...crud(ENDPOINTS.customers),
  statement: (id) => http.get(buildUrl(ENDPOINTS.customers.statement, { id })).then(unwrap),
};
export const suppliersService = {
  ...crud(ENDPOINTS.suppliers),
  statement: (id) => http.get(buildUrl(ENDPOINTS.suppliers.statement, { id })).then(unwrap),
};

// ---------------- finance
export const invoicesService = {
  list: (params) => http.get(ENDPOINTS.invoices.list, params),
};
export const paymentsService = {
  list: (params) => http.get(ENDPOINTS.payments.list, params),
  get: (id) => http.get(buildUrl(ENDPOINTS.payments.detail, { id })).then(unwrap),
  create: (body) => http.post(ENDPOINTS.payments.list, body).then(unwrap),
};

// ---------------- HR & access
export const employeesService = crud(ENDPOINTS.employees);
export const usersService = crud(ENDPOINTS.users);
export const rolesService = crud(ENDPOINTS.roles);

// ---------------- reports
export const reportsService = {
  sales: (params) => http.get(ENDPOINTS.reports.sales, params).then(unwrap),
  inventory: (params) => http.get(ENDPOINTS.reports.inventory, params).then(unwrap),
  purchases: (params) => http.get(ENDPOINTS.reports.purchases, params).then(unwrap),
  profitLoss: (params) => http.get(ENDPOINTS.reports.profitLoss, params).then(unwrap),
  customers: (params) => http.get(ENDPOINTS.reports.customers, params).then(unwrap),
};

// ---------------- notifications & activity
export const notificationsService = {
  list: (params) => http.get(ENDPOINTS.notifications.list, params),
  unreadCount: () => http.get(ENDPOINTS.notifications.unreadCount).then((r) => r.data.count),
  markRead: (id) => http.post(buildUrl(ENDPOINTS.notifications.markRead, { id })).then(unwrap),
  markAllRead: () => http.post(ENDPOINTS.notifications.markAllRead),
};
export const activitiesService = {
  list: (params) => http.get(ENDPOINTS.activities.list, params),
};

// ---------------- settings
export const settingsService = {
  get: () => http.get(ENDPOINTS.settings.get).then(unwrap),
  update: (body) => http.put(ENDPOINTS.settings.update, body).then(unwrap),
  resetDemoData: () => http.post(ENDPOINTS.system.reset),
};
