/**
 * Dashboard + reports endpoints (read-only aggregations over the JSON data).
 */
import { http } from 'msw';
import { ENDPOINTS } from '@/api/endpoints';
import { PERMISSIONS as P } from '@/config/permissions';
import { round2 } from '@/lib/invoice-math';
import { db } from '../db';
import { api, route, inDateRange, totalStock } from '../utils';
import { serializeSalesInvoice, stockStatus, pickName, userName, salesInvoiceStatus, purchasePaymentStatus } from '../serializers';

const DAY = 86400000;
const pad = (n) => String(n).padStart(2, '0');
const monthKey = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}`;
};
const dayKey = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
};
const pct = (current, previous) => (previous ? round2(((current - previous) / previous) * 100) : null);

const activeSales = () => db.all('salesInvoices').filter((i) => i.status !== 'cancelled');
const invoiceCost = (inv) => inv.items.reduce((s, it) => s + it.qty * (it.cost ?? 0), 0);
/** Revenue excluding tax (what the business earns before VAT). */
const netRevenue = (inv) => inv.total - inv.tax;
/** A line's share of net revenue: line discount applied, invoice discount spread proportionally. */
const lineRevenue = (inv, it) => {
  const gross = it.qty * it.price - (it.discount || 0);
  return inv.subtotal > 0 ? gross * ((inv.subtotal - inv.discount) / inv.subtotal) : gross;
};

function lastMonths(count) {
  const now = new Date();
  const months = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(monthKey(d));
  }
  return months;
}

function periodKeys(from, to, groupBy) {
  const keys = [];
  const start = new Date(from);
  const end = new Date(to);
  if (groupBy === 'day') {
    for (let d = new Date(start.getFullYear(), start.getMonth(), start.getDate()); d <= end; d = new Date(d.getTime() + DAY)) keys.push(dayKey(d));
  } else {
    for (let d = new Date(start.getFullYear(), start.getMonth(), 1); d <= end; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) keys.push(monthKey(d));
  }
  return keys;
}

/** Default range: last 30 days */
function rangeOf(query, defaultDays = 30) {
  const to = query.to ? new Date(query.to) : new Date();
  const from = query.from ? new Date(query.from) : new Date(to.getTime() - (defaultDays - 1) * DAY);
  return { from: dayKey(from), to: dayKey(to) };
}

function groupSum(rows, keyFn, valueFn) {
  const map = new Map();
  for (const r of rows) {
    const k = keyFn(r);
    map.set(k, (map.get(k) ?? 0) + valueFn(r));
  }
  return map;
}

function inventoryValue() {
  return round2(db.all('products').reduce((s, p) => s + totalStock(p) * p.cost, 0));
}

// ---------------------------------------------------------------- dashboard
function dashboardSummary() {
  const now = Date.now();
  const sales = activeSales();
  const last30 = sales.filter((i) => now - new Date(i.date) <= 30 * DAY);
  const prev30 = sales.filter((i) => now - new Date(i.date) > 30 * DAY && now - new Date(i.date) <= 60 * DAY);
  const sum = (rows, fn) => round2(rows.reduce((s, r) => s + fn(r), 0));

  const revenue = sum(last30, netRevenue);
  const prevRevenue = sum(prev30, netRevenue);
  const profit = sum(last30, (i) => netRevenue(i) - invoiceCost(i));
  const prevProfit = sum(prev30, (i) => netRevenue(i) - invoiceCost(i));
  const receivables = sum(sales, (i) => i.total - i.paid);
  const payables = round2(db.all('purchaseOrders').filter((o) => o.status === 'received').reduce((s, o) => s + (o.total - o.paid), 0));
  const products = db.all('products');
  const low = products.filter((p) => stockStatus(p) !== 'in');

  const months = lastMonths(12);
  const byMonth = new Map(months.map((m) => [m, { month: m, revenue: 0, cost: 0, profit: 0, orders: 0 }]));
  for (const inv of sales) {
    const row = byMonth.get(monthKey(inv.date));
    if (!row) continue;
    row.revenue += netRevenue(inv);
    row.cost += invoiceCost(inv);
    row.orders += 1;
  }
  const revenueTrend = [...byMonth.values()].map((r) => ({ ...r, revenue: round2(r.revenue), cost: round2(r.cost), profit: round2(r.revenue - r.cost) }));

  const catMap = new Map();
  const prodMap = new Map();
  for (const inv of last30) {
    for (const it of inv.items) {
      const product = db.find('products', it.productId);
      const catId = product?.categoryId;
      const value = lineRevenue(inv, it);
      catMap.set(catId, (catMap.get(catId) ?? 0) + value);
      const p = prodMap.get(it.productId) ?? { productId: it.productId, name: it.name, nameEn: it.nameEn, qty: 0, revenue: 0 };
      p.qty += it.qty;
      p.revenue += value;
      prodMap.set(it.productId, p);
    }
  }
  const salesByCategory = [...catMap.entries()]
    .map(([id, value]) => {
      const c = db.find('categories', id);
      return { categoryId: id, name: c?.name, nameEn: c?.nameEn, color: c?.color, value: round2(value) };
    })
    .sort((a, b) => b.value - a.value);
  const topProducts = [...prodMap.values()]
    .map((p) => ({ ...p, revenue: round2(p.revenue) }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  const methodMap = groupSum(
    db.all('payments').filter((p) => p.type === 'receipt' && now - new Date(p.date) <= 30 * DAY),
    (p) => p.method,
    (p) => p.amount,
  );
  const paymentMethods = [...methodMap.entries()].map(([method, amount]) => ({ method, amount: round2(amount) })).sort((a, b) => b.amount - a.amount);

  const recentInvoices = [...db.all('salesInvoices')]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 6)
    .map((i) => serializeSalesInvoice(i));

  const lowStock = low
    .sort((a, b) => totalStock(a) / (a.minStock || 1) - totalStock(b) / (b.minStock || 1))
    .slice(0, 6)
    .map((p) => ({ id: p.id, sku: p.sku, name: p.name, nameEn: p.nameEn, unit: p.unit, totalStock: totalStock(p), minStock: p.minStock, stockStatus: stockStatus(p) }));

  const recentActivities = [...db.all('activities')]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 8)
    .map((a) => ({ ...a, user: userName(a.userId) }));

  const today = dayKey(new Date());
  const todaySales = sales.filter((i) => dayKey(i.date) === today);

  return {
    kpis: {
      revenue: { value: revenue, change: pct(revenue, prevRevenue) },
      grossProfit: { value: profit, change: pct(profit, prevProfit) },
      orders: { value: last30.length, change: pct(last30.length, prev30.length) },
      avgOrderValue: { value: last30.length ? round2(revenue / last30.length) : 0, change: pct(last30.length ? revenue / last30.length : 0, prev30.length ? prevRevenue / prev30.length : 0) },
      receivables: { value: receivables, overdueCount: sales.filter((i) => salesInvoiceStatus(i) === 'overdue').length },
      payables: { value: payables },
      inventoryValue: { value: inventoryValue(), productsCount: products.length },
      lowStock: { value: low.length, outOfStock: low.filter((p) => stockStatus(p) === 'out').length },
      todaySales: { value: round2(todaySales.reduce((s, i) => s + netRevenue(i), 0)), count: todaySales.length },
      customers: { value: db.all('customers').filter((c) => !c.isWalkIn).length },
    },
    revenueTrend,
    salesByCategory,
    topProducts,
    paymentMethods,
    recentInvoices,
    lowStock,
    recentActivities,
  };
}

// ---------------------------------------------------------------- reports
function salesReport(query) {
  const { from, to } = rangeOf(query, 30);
  const groupBy = query.groupBy === 'month' ? 'month' : 'day';
  const rows = activeSales().filter(
    (i) =>
      inDateRange(i.date, from, to) &&
      (!query.warehouseId || String(i.warehouseId) === String(query.warehouseId)) &&
      (!query.source || i.source === query.source),
  );
  const keyFn = groupBy === 'day' ? dayKey : monthKey;
  const series = new Map(periodKeys(from, to, groupBy).map((k) => [k, { period: k, revenue: 0, profit: 0, invoices: 0 }]));
  const cat = new Map();
  const prod = new Map();
  const cashier = new Map();
  let itemsSold = 0;
  for (const inv of rows) {
    const s = series.get(keyFn(inv.date));
    const rev = netRevenue(inv);
    const cost = invoiceCost(inv);
    if (s) {
      s.revenue += rev;
      s.profit += rev - cost;
      s.invoices += 1;
    }
    const u = cashier.get(inv.createdBy) ?? { userId: inv.createdBy, user: userName(inv.createdBy), invoices: 0, revenue: 0 };
    u.invoices += 1;
    u.revenue += rev;
    cashier.set(inv.createdBy, u);
    for (const it of inv.items) {
      itemsSold += it.qty;
      const value = lineRevenue(inv, it);
      const product = db.find('products', it.productId);
      const c = cat.get(product?.categoryId) ?? { category: pickName(db.find('categories', product?.categoryId)), qty: 0, revenue: 0 };
      c.qty += it.qty;
      c.revenue += value;
      cat.set(product?.categoryId, c);
      const p = prod.get(it.productId) ?? { productId: it.productId, name: it.name, nameEn: it.nameEn, sku: it.sku, qty: 0, revenue: 0, profit: 0 };
      p.qty += it.qty;
      p.revenue += value;
      p.profit += value - it.qty * (it.cost ?? 0);
      prod.set(it.productId, p);
    }
  }
  const revenue = round2(rows.reduce((s, i) => s + netRevenue(i), 0));
  const cost = round2(rows.reduce((s, i) => s + invoiceCost(i), 0));
  const r2 = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? round2(v) : v]));
  const methodMap = groupSum(
    db.all('payments').filter((p) => p.type === 'receipt' && inDateRange(p.date, from, to)),
    (p) => p.method,
    (p) => p.amount,
  );
  return {
    range: { from, to, groupBy },
    summary: {
      revenue,
      grossProfit: round2(revenue - cost),
      tax: round2(rows.reduce((s, i) => s + i.tax, 0)),
      discount: round2(rows.reduce((s, i) => s + i.discount + i.items.reduce((d, it) => d + (it.discount || 0), 0), 0)),
      invoices: rows.length,
      avgOrderValue: rows.length ? round2(revenue / rows.length) : 0,
      itemsSold,
      posShare: rows.length ? round2((rows.filter((i) => i.source === 'pos').length / rows.length) * 100) : 0,
    },
    series: [...series.values()].map(r2),
    byCategory: [...cat.values()].map(r2).sort((a, b) => b.revenue - a.revenue),
    topProducts: [...prod.values()].map(r2).sort((a, b) => b.revenue - a.revenue).slice(0, 10),
    byUser: [...cashier.values()].map(r2).sort((a, b) => b.revenue - a.revenue),
    byPaymentMethod: [...methodMap.entries()].map(([method, amount]) => ({ method, amount: round2(amount) })).sort((a, b) => b.amount - a.amount),
  };
}

function inventoryReport(query) {
  const products = db
    .all('products')
    .filter((p) => !query.categoryId || String(p.categoryId) === String(query.categoryId));
  const qtyOf = (p) => (query.warehouseId ? Number(p.stock?.[String(query.warehouseId)] ?? 0) : totalStock(p));
  const items = products.map((p) => {
    const qty = qtyOf(p);
    return {
      id: p.id,
      sku: p.sku,
      name: p.name,
      nameEn: p.nameEn,
      unit: p.unit,
      category: pickName(db.find('categories', p.categoryId)),
      qty,
      minStock: p.minStock,
      cost: p.cost,
      price: p.price,
      stockValue: round2(qty * p.cost),
      retailValue: round2(qty * p.price),
      stockStatus: qty <= 0 ? 'out' : qty <= p.minStock ? 'low' : 'in',
    };
  });
  const byCategory = new Map();
  for (const it of items) {
    const key = it.category?.id;
    const c = byCategory.get(key) ?? { category: it.category, qty: 0, stockValue: 0, products: 0 };
    c.qty += it.qty;
    c.stockValue = round2(c.stockValue + it.stockValue);
    c.products += 1;
    byCategory.set(key, c);
  }
  const byWarehouse = db.all('warehouses').map((w) => {
    let qty = 0;
    let value = 0;
    for (const p of products) {
      const q = Number(p.stock?.[String(w.id)] ?? 0);
      qty += q;
      value += q * p.cost;
    }
    return { warehouse: pickName(w), qty, stockValue: round2(value) };
  });
  return {
    summary: {
      products: items.length,
      totalQty: items.reduce((s, i) => s + i.qty, 0),
      stockValue: round2(items.reduce((s, i) => s + i.stockValue, 0)),
      retailValue: round2(items.reduce((s, i) => s + i.retailValue, 0)),
      lowStock: items.filter((i) => i.stockStatus === 'low').length,
      outOfStock: items.filter((i) => i.stockStatus === 'out').length,
    },
    byCategory: [...byCategory.values()].sort((a, b) => b.stockValue - a.stockValue),
    byWarehouse,
    items: items.sort((a, b) => b.stockValue - a.stockValue),
  };
}

function purchasesReport(query) {
  const { from, to } = rangeOf(query, 90);
  const groupBy = query.groupBy === 'day' ? 'day' : 'month';
  const keyFn = groupBy === 'day' ? dayKey : monthKey;
  const orders = db.all('purchaseOrders').filter((o) => o.status !== 'cancelled' && o.status !== 'draft' && inDateRange(o.date, from, to));
  const series = new Map(periodKeys(from, to, groupBy).map((k) => [k, { period: k, total: 0, orders: 0 }]));
  const bySupplier = new Map();
  for (const o of orders) {
    const s = series.get(keyFn(o.date));
    if (s) {
      s.total = round2(s.total + o.total);
      s.orders += 1;
    }
    const sup = bySupplier.get(o.supplierId) ?? { supplier: pickName(db.find('suppliers', o.supplierId)), orders: 0, total: 0, paid: 0, balance: 0 };
    sup.orders += 1;
    sup.total = round2(sup.total + o.total);
    if (o.status === 'received') {
      sup.paid = round2(sup.paid + o.paid);
      sup.balance = round2(sup.balance + o.total - o.paid);
    }
    bySupplier.set(o.supplierId, sup);
  }
  const received = orders.filter((o) => o.status === 'received');
  return {
    range: { from, to, groupBy },
    summary: {
      total: round2(orders.reduce((s, o) => s + o.total, 0)),
      orders: orders.length,
      received: received.length,
      pending: orders.filter((o) => o.status === 'ordered').length,
      paid: round2(received.reduce((s, o) => s + o.paid, 0)),
      outstanding: round2(received.reduce((s, o) => s + o.total - o.paid, 0)),
      overdue: received.filter((o) => purchasePaymentStatus(o) === 'overdue').length,
    },
    series: [...series.values()],
    bySupplier: [...bySupplier.values()].sort((a, b) => b.total - a.total),
  };
}

function profitLossReport(query) {
  const now = new Date();
  const defaultFrom = dayKey(new Date(now.getFullYear(), now.getMonth() - 11, 1));
  const from = query.from || defaultFrom;
  const to = query.to || dayKey(now);
  const sales = activeSales().filter((i) => inDateRange(i.date, from, to));
  const monthlyPayroll = db.all('employees').filter((e) => e.status !== 'terminated').reduce((s, e) => s + e.salary, 0);
  const monthly = new Map(periodKeys(from, to, 'month').map((k) => [k, { period: k, revenue: 0, cogs: 0, discounts: 0 }]));
  for (const inv of sales) {
    const m = monthly.get(monthKey(inv.date));
    if (!m) continue;
    m.revenue += netRevenue(inv);
    m.cogs += invoiceCost(inv);
    m.discounts += inv.discount + inv.items.reduce((d, it) => d + (it.discount || 0), 0);
  }
  // Payroll is prorated for partial months at the edges of the range (e.g. the current month).
  const rangeStart = new Date(`${from}T00:00:00`);
  const rangeEnd = new Date(`${to}T23:59:59`);
  const monthShare = (period) => {
    const [y, mo] = period.split('-').map(Number);
    const start = new Date(y, mo - 1, 1);
    const end = new Date(y, mo, 0, 23, 59, 59);
    const days = end.getDate();
    const covered = (Math.min(end, rangeEnd) - Math.max(start, rangeStart)) / DAY;
    return Math.min(Math.max(Math.round(covered) / days, 0), 1);
  };
  const rows = [...monthly.values()].map((m) => {
    const grossProfit = m.revenue - m.cogs;
    const expenses = monthlyPayroll * monthShare(m.period);
    return {
      period: m.period,
      revenue: round2(m.revenue),
      cogs: round2(m.cogs),
      discounts: round2(m.discounts),
      grossProfit: round2(grossProfit),
      expenses: round2(expenses),
      netProfit: round2(grossProfit - expenses),
    };
  });
  const total = (k) => round2(rows.reduce((s, r) => s + r[k], 0));
  const revenue = total('revenue');
  const grossProfit = total('grossProfit');
  const netProfit = total('netProfit');
  return {
    range: { from, to },
    summary: {
      revenue,
      cogs: total('cogs'),
      grossProfit,
      grossMargin: revenue ? round2((grossProfit / revenue) * 100) : 0,
      expenses: total('expenses'),
      discounts: total('discounts'),
      payrollMonthly: round2(monthlyPayroll),
      netProfit,
      netMargin: revenue ? round2((netProfit / revenue) * 100) : 0,
      taxCollected: round2(sales.reduce((s, i) => s + i.tax, 0)),
    },
    monthly: rows,
  };
}

function customersReport(query) {
  const { from, to } = rangeOf(query, 365);
  const map = new Map();
  for (const inv of activeSales().filter((i) => inDateRange(i.date, from, to))) {
    const c = map.get(inv.customerId) ?? { customer: { ...pickName(db.find('customers', inv.customerId)), isWalkIn: !!db.find('customers', inv.customerId)?.isWalkIn }, invoices: 0, revenue: 0, paid: 0, balance: 0, lastInvoiceAt: null };
    c.invoices += 1;
    c.revenue = round2(c.revenue + inv.total);
    c.paid = round2(c.paid + inv.paid);
    c.balance = round2(c.balance + inv.total - inv.paid);
    c.lastInvoiceAt = !c.lastInvoiceAt || inv.date > c.lastInvoiceAt ? inv.date : c.lastInvoiceAt;
    map.set(inv.customerId, c);
  }
  const rows = [...map.values()].sort((a, b) => b.revenue - a.revenue);
  return {
    range: { from, to },
    summary: {
      activeCustomers: rows.filter((r) => !r.customer.isWalkIn).length,
      revenue: round2(rows.reduce((s, r) => s + r.revenue, 0)),
      balance: round2(rows.reduce((s, r) => s + r.balance, 0)),
      walkInShare: rows.length ? round2(((rows.find((r) => r.customer.isWalkIn)?.revenue ?? 0) / (rows.reduce((s, r) => s + r.revenue, 0) || 1)) * 100) : 0,
    },
    customers: rows,
  };
}

export const analyticsHandlers = [
  http.get(api(ENDPOINTS.dashboard.summary), route(P.DASHBOARD_VIEW, () => ({ data: dashboardSummary() }))),
  http.get(api(ENDPOINTS.reports.sales), route(P.REPORTS_VIEW, ({ query }) => ({ data: salesReport(query) }))),
  http.get(api(ENDPOINTS.reports.inventory), route(P.REPORTS_VIEW, ({ query }) => ({ data: inventoryReport(query) }))),
  http.get(api(ENDPOINTS.reports.purchases), route(P.REPORTS_VIEW, ({ query }) => ({ data: purchasesReport(query) }))),
  http.get(api(ENDPOINTS.reports.profitLoss), route(P.REPORTS_VIEW, ({ query }) => ({ data: profitLossReport(query) }))),
  http.get(api(ENDPOINTS.reports.customers), route(P.REPORTS_VIEW, ({ query }) => ({ data: customersReport(query) }))),
];
