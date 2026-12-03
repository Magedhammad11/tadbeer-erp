import { http, HttpResponse } from 'msw';
import { ENDPOINTS } from '@/api/endpoints';
import { PERMISSIONS as P } from '@/config/permissions';
import { computeTotals, round2 } from '@/lib/invoice-math';
import { db } from '../db';
import {
  api,
  route,
  paginate,
  matchesSearch,
  inDateRange,
  requireFields,
  validationError,
  notFound,
  badRequest,
  logActivity,
  adjustStock,
  checkLowStock,
  totalStock,
} from '../utils';
import { serializeSalesInvoice } from '../serializers';

const PAYMENT_METHODS = ['cash', 'card', 'bank_transfer', 'wallet', 'cheque'];

/**
 * Validates lines against stock, snapshots product data, decrements stock and
 * creates the invoice (+ optional payments). Shared by back-office invoices and the POS.
 */
function createSale({ user, customerId, warehouseId, items, discount = 0, notes = '', date, dueDate, payments = [], source }) {
  const customer = db.find('customers', customerId);
  if (!customer) throw validationError({ customerId: 'invalid' });
  const warehouse = db.find('warehouses', warehouseId);
  if (!warehouse) throw validationError({ warehouseId: 'invalid' });
  if (!Array.isArray(items) || items.length === 0) throw validationError({ items: 'required' });

  // Merge duplicate products and validate quantities against the warehouse stock.
  const merged = new Map();
  for (const raw of items) {
    const qty = Number(raw.qty);
    if (!(qty > 0)) throw validationError({ items: 'invalid_qty' });
    const prev = merged.get(raw.productId);
    merged.set(raw.productId, prev ? { ...prev, qty: prev.qty + qty, discount: Number(prev.discount || 0) + Number(raw.discount || 0) } : { ...raw, qty });
  }

  const lines = [];
  const shortages = [];
  for (const item of merged.values()) {
    const product = db.find('products', item.productId);
    if (!product || !product.active) throw validationError({ items: 'invalid_product' });
    const available = Number(product.stock?.[String(warehouseId)] ?? 0);
    if (available < item.qty) shortages.push({ productId: product.id, name: product.name, nameEn: product.nameEn, available, requested: item.qty });
    lines.push({
      productId: product.id,
      name: product.name,
      nameEn: product.nameEn,
      sku: product.sku,
      unit: product.unit,
      qty: item.qty,
      price: item.price !== undefined && item.price !== '' ? Number(item.price) : product.price,
      cost: product.cost,
      discount: round2(Number(item.discount) || 0),
    });
  }
  if (shortages.length) throw badRequest('INSUFFICIENT_STOCK', 'Insufficient stock', { shortages });

  const settings = db.getSettings();
  const totals = computeTotals(lines, { discount, taxRate: settings.taxRate });

  const validPayments = payments
    .map((p) => ({ method: p.method, amount: round2(Number(p.amount) || 0), reference: p.reference || '' }))
    .filter((p) => p.amount > 0);
  for (const p of validPayments) {
    if (!PAYMENT_METHODS.includes(p.method)) throw validationError({ payments: 'invalid_method' });
  }
  const tendered = round2(validPayments.reduce((s, p) => s + p.amount, 0));
  const change = round2(Math.max(tendered - totals.total, 0));
  if (change > 0 && !validPayments.some((p) => p.method === 'cash')) {
    throw badRequest('OVERPAYMENT', 'Only cash payments can exceed the total');
  }
  if (customer.isWalkIn && tendered + 0.009 < totals.total) {
    throw badRequest('WALKIN_MUST_PAY_FULL', 'Walk-in customers must pay the full amount');
  }
  const paid = round2(Math.min(tendered, totals.total));

  const now = new Date().toISOString();
  const invoiceDate = date ? new Date(date).toISOString() : now;
  const invoice = db.insert('salesInvoices', {
    number: db.nextNumber('salesInvoices', settings.invoicePrefix || 'INV'),
    source,
    customerId: customer.id,
    warehouseId: Number(warehouseId),
    date: invoiceDate,
    dueDate: dueDate ? new Date(dueDate).toISOString() : invoiceDate,
    items: lines,
    subtotal: totals.subtotal,
    discount: totals.discount,
    taxRate: settings.taxRate,
    tax: totals.tax,
    total: totals.total,
    paid,
    status: null,
    notes,
    createdBy: user.id,
  });

  // Stock out + movements + low stock alerts
  for (const line of lines) {
    const product = db.find('products', line.productId);
    const before = totalStock(product);
    adjustStock(product, warehouseId, -line.qty);
    db.update('products', product.id, { stock: product.stock });
    db.insert('stockMovements', {
      productId: product.id,
      warehouseId: Number(warehouseId),
      type: 'sale',
      qty: -line.qty,
      reference: invoice.number,
      referenceType: 'sales_invoice',
      referenceId: invoice.id,
      note: '',
      userId: user.id,
      date: now,
    });
    checkLowStock(product, before);
  }

  // Payments (cash is reduced by the change given back)
  let remainingChange = change;
  for (const p of validPayments) {
    let amount = p.amount;
    if (p.method === 'cash' && remainingChange > 0) {
      const used = Math.min(amount, remainingChange);
      amount = round2(amount - used);
      remainingChange = round2(remainingChange - used);
    }
    if (amount <= 0) continue;
    db.insert('payments', {
      number: db.nextNumber('payments', 'RCV'),
      type: 'receipt',
      partyType: 'customer',
      partyId: customer.id,
      invoiceType: 'sale',
      invoiceId: invoice.id,
      invoiceNumber: invoice.number,
      amount,
      method: p.method,
      reference: p.reference,
      notes: '',
      date: now,
      createdBy: user.id,
    });
  }

  logActivity(user, source === 'pos' ? 'pos_sale' : 'created', 'sales_invoice', invoice.id, invoice.number);
  return { invoice, change, tendered };
}

export const salesHandlers = [
  // GET /sales-invoices?search=&status=&source=&customerId=&from=&to=
  http.get(
    api(ENDPOINTS.salesInvoices.list),
    route(P.SALES_VIEW, ({ query }) => {
      const rows = db
        .all('salesInvoices')
        .filter(
          (i) =>
            (!query.customerId || String(i.customerId) === String(query.customerId)) &&
            (!query.source || i.source === query.source) &&
            (!query.createdBy || String(i.createdBy) === String(query.createdBy)) &&
            inDateRange(i.date, query.from, query.to),
        )
        .map((i) => serializeSalesInvoice(i))
        .filter(
          (i) =>
            (!query.status || i.status === query.status) &&
            matchesSearch(i, query.search, ['number', (x) => x.customer?.name, (x) => x.customer?.nameEn]),
        );
      return paginate(rows, query, { defaultSort: 'date', defaultOrder: 'desc' });
    }),
  ),

  http.get(
    api(ENDPOINTS.salesInvoices.detail),
    route([P.SALES_VIEW, P.POS_ACCESS], ({ params }) => {
      const inv = db.find('salesInvoices', params.id);
      if (!inv) throw notFound('Invoice not found');
      return { data: serializeSalesInvoice(inv, { detail: true }) };
    }),
  ),

  // POST /sales-invoices { customerId, warehouseId, date, dueDate, items[], discount, notes, payment?: { amount, method, reference } }
  http.post(
    api(ENDPOINTS.salesInvoices.list),
    route(P.SALES_CREATE, ({ body, user }) => {
      requireFields(body, ['customerId', 'warehouseId']);
      const payments = body.payment && Number(body.payment.amount) > 0 ? [body.payment] : [];
      const { invoice } = createSale({ user, ...body, payments, source: 'backoffice' });
      return HttpResponse.json({ data: serializeSalesInvoice(invoice, { detail: true }) }, { status: 201 });
    }),
  ),

  // POST /sales-invoices/:id/cancel  -> returns stock, only when no payments were made
  http.post(
    api(ENDPOINTS.salesInvoices.cancel),
    route(P.SALES_CANCEL, ({ params, body, user }) => {
      const inv = db.find('salesInvoices', params.id);
      if (!inv) throw notFound('Invoice not found');
      if (inv.status === 'cancelled') throw badRequest('ALREADY_CANCELLED', 'Invoice is already cancelled');
      if (inv.paid > 0) throw badRequest('INVOICE_HAS_PAYMENTS', 'Invoices with payments cannot be cancelled');
      const now = new Date().toISOString();
      for (const line of inv.items) {
        const product = db.find('products', line.productId);
        if (!product) continue;
        adjustStock(product, inv.warehouseId, line.qty);
        db.update('products', product.id, { stock: product.stock });
        db.insert('stockMovements', {
          productId: product.id,
          warehouseId: inv.warehouseId,
          type: 'sale_cancel',
          qty: line.qty,
          reference: inv.number,
          referenceType: 'sales_invoice',
          referenceId: inv.id,
          note: body?.reason || '',
          userId: user.id,
          date: now,
        });
      }
      db.update('salesInvoices', inv.id, { status: 'cancelled', cancelReason: body?.reason || '', cancelledAt: now });
      logActivity(user, 'cancelled', 'sales_invoice', inv.id, inv.number);
      return { data: serializeSalesInvoice(inv, { detail: true }) };
    }),
  ),

  // POST /pos/checkout { customerId?, warehouseId, items[], discount, payments: [{ method, amount, reference }], notes }
  //   -> { data: invoice, change, tendered }
  http.post(
    api(ENDPOINTS.pos.checkout),
    route(P.POS_ACCESS, ({ body, user }) => {
      requireFields(body, ['warehouseId']);
      const walkIn = db.all('customers').find((c) => c.isWalkIn);
      const { invoice, change, tendered } = createSale({
        user,
        customerId: body.customerId || walkIn?.id,
        warehouseId: body.warehouseId,
        items: body.items,
        discount: body.discount,
        notes: body.notes,
        payments: body.payments || [],
        source: 'pos',
      });
      return HttpResponse.json(
        { data: serializeSalesInvoice(invoice, { detail: true }), change, tendered },
        { status: 201 },
      );
    }),
  ),
];
