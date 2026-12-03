import { http } from 'msw';
import { ENDPOINTS } from '@/api/endpoints';
import { PERMISSIONS as P } from '@/config/permissions';
import { round2 } from '@/lib/invoice-math';
import { db } from '../db';
import { api, route, requireFields, ensureUnique, notFound, validationError } from '../utils';
import { crudHandlers } from './crud';
import { customerStats, supplierStats, salesInvoiceStatus, purchasePaymentStatus } from '../serializers';

const isEmail = (v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

function validateParty(table) {
  return (body, existing) => {
    requireFields(body, ['name']);
    ensureUnique(table, 'code', body.code, existing?.id);
    if (!isEmail(body.email)) throw validationError({ email: 'email' });
  };
}

function nextCode(table, prefix) {
  return `${prefix}-${String(db.nextId(table)).padStart(4, '0')}`;
}

const customerHandlers = crudHandlers({
  table: 'customers',
  endpoints: ENDPOINTS.customers,
  entity: 'customer',
  permissions: {
    view: [P.CUSTOMERS_VIEW, P.POS_ACCESS, P.SALES_CREATE, P.PAYMENTS_VIEW],
    create: [P.CUSTOMERS_MANAGE, P.POS_ACCESS],
    update: P.CUSTOMERS_MANAGE,
    remove: P.CUSTOMERS_MANAGE,
  },
  search: ['name', 'nameEn', 'code', 'phone', 'email'],
  // ?type=company|individual &city= &active= &withBalance=true
  filter: (c, q) =>
    (!q.type || c.type === q.type) &&
    (!q.city || c.city === q.city) &&
    (q.active === undefined || String(c.active) === q.active) &&
    (q.withBalance !== 'true' || customerStats(c.id).balance > 0),
  // hasTransactions = any invoice (even cancelled) -> the record can no longer be deleted
  serialize: (c) => ({ ...c, ...customerStats(c.id), hasTransactions: db.all('salesInvoices').some((i) => i.customerId === c.id) }),
  validate: validateParty('customers'),
  prepare: (body, existing) => ({
    code: body.code?.trim() || existing?.code || nextCode('customers', 'CUS'),
    name: body.name.trim(),
    nameEn: body.nameEn?.trim() || '',
    type: body.type === 'company' ? 'company' : 'individual',
    phone: body.phone || '',
    email: body.email || '',
    city: body.city || '',
    address: body.address || '',
    taxNumber: body.taxNumber || '',
    creditLimit: Number(body.creditLimit) || 0,
    notes: body.notes || '',
    active: body.active ?? true,
    isWalkIn: existing?.isWalkIn ?? false,
  }),
  canDelete: (c) => {
    if (c.isWalkIn) return { code: 'WALKIN_PROTECTED', message: 'The walk-in customer cannot be deleted' };
    return db.all('salesInvoices').some((i) => i.customerId === c.id)
      ? { code: 'PARTNER_HAS_TRANSACTIONS', message: 'Customer has invoices - deactivate instead' }
      : null;
  },
});

const supplierHandlers = crudHandlers({
  table: 'suppliers',
  endpoints: ENDPOINTS.suppliers,
  entity: 'supplier',
  permissions: {
    view: [P.SUPPLIERS_VIEW, P.PURCHASES_CREATE, P.PAYMENTS_VIEW],
    create: P.SUPPLIERS_MANAGE,
    update: P.SUPPLIERS_MANAGE,
    remove: P.SUPPLIERS_MANAGE,
  },
  search: ['name', 'nameEn', 'code', 'phone', 'email', 'contactPerson'],
  filter: (s, q) =>
    (!q.city || s.city === q.city) &&
    (q.active === undefined || String(s.active) === q.active) &&
    (q.withBalance !== 'true' || supplierStats(s.id).balance > 0),
  serialize: (s) => ({ ...s, ...supplierStats(s.id), hasTransactions: db.all('purchaseOrders').some((o) => o.supplierId === s.id) }),
  validate: validateParty('suppliers'),
  prepare: (body, existing) => ({
    code: body.code?.trim() || existing?.code || nextCode('suppliers', 'SUP'),
    name: body.name.trim(),
    nameEn: body.nameEn?.trim() || '',
    contactPerson: body.contactPerson || '',
    phone: body.phone || '',
    email: body.email || '',
    city: body.city || '',
    address: body.address || '',
    taxNumber: body.taxNumber || '',
    // 0 = due on receipt, so only fall back to 30 when the field is missing
    paymentTermsDays: body.paymentTermsDays === undefined || body.paymentTermsDays === '' || body.paymentTermsDays === null ? existing?.paymentTermsDays ?? 30 : Math.max(Number(body.paymentTermsDays) || 0, 0),
    categoryIds: Array.isArray(body.categoryIds) ? body.categoryIds.map(Number) : existing?.categoryIds ?? [],
    notes: body.notes || '',
    active: body.active ?? true,
  }),
  canDelete: (s) =>
    db.all('purchaseOrders').some((o) => o.supplierId === s.id)
      ? { code: 'PARTNER_HAS_TRANSACTIONS', message: 'Supplier has purchase orders - deactivate instead' }
      : null,
});

/**
 * Account statement: invoices are debit (customer owes us / we owe supplier),
 * payments are credit. Running balance is calculated in date order.
 */
function statement(entries) {
  let balance = 0;
  const sorted = entries.sort((a, b) => new Date(a.date) - new Date(b.date));
  for (const e of sorted) {
    balance = round2(balance + e.debit - e.credit);
    e.balance = balance;
  }
  const totalDebit = round2(sorted.reduce((s, e) => s + e.debit, 0));
  const totalCredit = round2(sorted.reduce((s, e) => s + e.credit, 0));
  return { entries: sorted.reverse(), totals: { debit: totalDebit, credit: totalCredit, balance } };
}

const statementHandlers = [
  // GET /customers/:id/statement -> { data: { entries: [{ date, kind, reference, refId, debit, credit, balance, status }], totals } }
  http.get(
    api(ENDPOINTS.customers.statement),
    route([P.CUSTOMERS_VIEW, P.PAYMENTS_VIEW], ({ params }) => {
      const customer = db.find('customers', params.id);
      if (!customer) throw notFound('Customer not found');
      const invoices = db
        .where('salesInvoices', (i) => i.customerId === customer.id && i.status !== 'cancelled')
        .map((i) => ({ date: i.date, kind: 'invoice', reference: i.number, refId: i.id, debit: i.total, credit: 0, status: salesInvoiceStatus(i) }));
      const pays = db
        .where('payments', (p) => p.partyType === 'customer' && p.partyId === customer.id)
        .map((p) => ({ date: p.date, kind: 'payment', reference: p.number, refId: p.id, debit: 0, credit: p.amount, method: p.method, invoiceNumber: p.invoiceNumber }));
      return { data: statement([...invoices, ...pays]) };
    }),
  ),

  http.get(
    api(ENDPOINTS.suppliers.statement),
    route([P.SUPPLIERS_VIEW, P.PAYMENTS_VIEW], ({ params }) => {
      const supplier = db.find('suppliers', params.id);
      if (!supplier) throw notFound('Supplier not found');
      const orders = db
        .where('purchaseOrders', (o) => o.supplierId === supplier.id && o.status === 'received')
        .map((o) => ({ date: o.receivedAt || o.date, kind: 'invoice', reference: o.number, refId: o.id, debit: o.total, credit: 0, status: purchasePaymentStatus(o) }));
      const pays = db
        .where('payments', (p) => p.partyType === 'supplier' && p.partyId === supplier.id)
        .map((p) => ({ date: p.date, kind: 'payment', reference: p.number, refId: p.id, debit: 0, credit: p.amount, method: p.method, invoiceNumber: p.invoiceNumber }));
      return { data: statement([...orders, ...pays]) };
    }),
  ),
];

export const partnerHandlers = [...statementHandlers, ...customerHandlers, ...supplierHandlers];
