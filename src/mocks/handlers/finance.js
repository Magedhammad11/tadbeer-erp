import { http, HttpResponse } from 'msw';
import { ENDPOINTS } from '@/api/endpoints';
import { PERMISSIONS as P } from '@/config/permissions';
import { round2 } from '@/lib/invoice-math';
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
} from '../utils';
import { serializePayment, salesInvoiceStatus, purchasePaymentStatus, pickName } from '../serializers';

const METHODS = ['cash', 'card', 'bank_transfer', 'wallet', 'cheque'];

/** Unified invoice row for sales invoices and received purchase orders (supplier bills). */
function invoiceRows() {
  const sales = db.all('salesInvoices').map((i) => {
    const c = db.find('customers', i.customerId);
    return {
      key: `sale-${i.id}`,
      id: i.id,
      type: 'sale',
      number: i.number,
      partyType: 'customer',
      party: pickName(c),
      date: i.date,
      dueDate: i.dueDate,
      total: i.total,
      paid: i.paid,
      remaining: i.status === 'cancelled' ? 0 : round2(i.total - i.paid),
      status: salesInvoiceStatus(i),
      source: i.source,
    };
  });
  const purchases = db
    .where('purchaseOrders', (o) => o.status === 'received')
    .map((o) => {
      const s = db.find('suppliers', o.supplierId);
      return {
        key: `purchase-${o.id}`,
        id: o.id,
        type: 'purchase',
        number: o.number,
        partyType: 'supplier',
        party: pickName(s),
        date: o.receivedAt || o.date,
        dueDate: o.dueDate,
        total: o.total,
        paid: o.paid,
        remaining: round2(o.total - o.paid),
        status: purchasePaymentStatus(o),
        source: null,
      };
    });
  return [...sales, ...purchases];
}

export const financeHandlers = [
  // GET /invoices?type=sale|purchase&status=&search=&from=&to=  (+ summary totals in meta)
  http.get(
    api(ENDPOINTS.invoices.list),
    route(P.PAYMENTS_VIEW, ({ query }) => {
      const rows = invoiceRows().filter(
        (r) =>
          (!query.type || r.type === query.type) &&
          (!query.status || r.status === query.status) &&
          inDateRange(r.date, query.from, query.to) &&
          matchesSearch(r, query.search, ['number', (x) => x.party?.name, (x) => x.party?.nameEn]),
      );
      const result = paginate(rows, query, { defaultSort: 'date', defaultOrder: 'desc' });
      const open = rows.filter((r) => r.status !== 'cancelled');
      result.meta.summary = {
        receivable: round2(open.filter((r) => r.type === 'sale').reduce((s, r) => s + r.remaining, 0)),
        payable: round2(open.filter((r) => r.type === 'purchase').reduce((s, r) => s + r.remaining, 0)),
        overdueCount: open.filter((r) => r.status === 'overdue').length,
      };
      return result;
    }),
  ),

  // GET /payments?type=receipt|disbursement&method=&partyType=&partyId=&from=&to=&search=
  http.get(
    api(ENDPOINTS.payments.list),
    route(P.PAYMENTS_VIEW, ({ query }) => {
      const rows = db
        .all('payments')
        .filter(
          (p) =>
            (!query.type || p.type === query.type) &&
            (!query.method || p.method === query.method) &&
            (!query.partyType || p.partyType === query.partyType) &&
            (!query.partyId || String(p.partyId) === String(query.partyId)) &&
            inDateRange(p.date, query.from, query.to),
        )
        .map(serializePayment)
        .filter((p) => matchesSearch(p, query.search, ['number', 'invoiceNumber', 'reference', (x) => x.party?.name, (x) => x.party?.nameEn]));
      const result = paginate(rows, query, { defaultSort: 'date', defaultOrder: 'desc' });
      result.meta.summary = {
        received: round2(rows.filter((p) => p.type === 'receipt').reduce((s, p) => s + p.amount, 0)),
        paid: round2(rows.filter((p) => p.type === 'disbursement').reduce((s, p) => s + p.amount, 0)),
      };
      return result;
    }),
  ),

  http.get(
    api(ENDPOINTS.payments.detail),
    route(P.PAYMENTS_VIEW, ({ params }) => {
      const p = db.find('payments', params.id);
      if (!p) throw notFound('Payment not found');
      return { data: serializePayment(p) };
    }),
  ),

  // POST /payments { invoiceType: sale|purchase, invoiceId, amount, method, date, reference, notes }
  http.post(
    api(ENDPOINTS.payments.list),
    route(P.PAYMENTS_CREATE, ({ body, user }) => {
      requireFields(body, ['invoiceType', 'invoiceId', 'amount', 'method']);
      if (!METHODS.includes(body.method)) throw validationError({ method: 'invalid' });
      const amount = round2(Number(body.amount));
      if (!(amount > 0)) throw validationError({ amount: 'min' });

      const isSale = body.invoiceType === 'sale';
      const table = isSale ? 'salesInvoices' : 'purchaseOrders';
      const invoice = db.find(table, body.invoiceId);
      if (!invoice) throw notFound('Invoice not found');
      if (invoice.status === 'cancelled') throw badRequest('INVOICE_CANCELLED', 'Invoice is cancelled');
      if (!isSale && invoice.status !== 'received') throw badRequest('ORDER_NOT_RECEIVED', 'Purchase order is not received yet');
      const remaining = round2(invoice.total - invoice.paid);
      if (amount > remaining + 0.009) throw badRequest('AMOUNT_EXCEEDS_BALANCE', 'Amount exceeds the remaining balance', { remaining });

      const payment = db.insert('payments', {
        number: db.nextNumber('payments', isSale ? 'RCV' : 'PAY'),
        type: isSale ? 'receipt' : 'disbursement',
        partyType: isSale ? 'customer' : 'supplier',
        partyId: isSale ? invoice.customerId : invoice.supplierId,
        invoiceType: body.invoiceType,
        invoiceId: invoice.id,
        invoiceNumber: invoice.number,
        amount,
        method: body.method,
        reference: body.reference || '',
        notes: body.notes || '',
        date: body.date ? new Date(body.date).toISOString() : new Date().toISOString(),
        createdBy: user.id,
      });
      db.update(table, invoice.id, { paid: round2(invoice.paid + amount) });
      logActivity(user, 'created', 'payment', payment.id, payment.number);
      return HttpResponse.json({ data: serializePayment(payment) }, { status: 201 });
    }),
  ),
];
