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
  notify,
} from '../utils';
import { serializePurchaseOrder } from '../serializers';

const EDITABLE = ['draft', 'ordered'];

function buildOrder(body, existing) {
  const supplier = db.find('suppliers', body.supplierId);
  if (!supplier) throw validationError({ supplierId: 'invalid' });
  if (!db.find('warehouses', body.warehouseId)) throw validationError({ warehouseId: 'invalid' });
  if (!Array.isArray(body.items) || body.items.length === 0) throw validationError({ items: 'required' });
  const lines = body.items.map((item) => {
    const product = db.find('products', item.productId);
    if (!product) throw validationError({ items: 'invalid_product' });
    const qty = Number(item.qty);
    if (!(qty > 0)) throw validationError({ items: 'invalid_qty' });
    return {
      productId: product.id,
      name: product.name,
      nameEn: product.nameEn,
      sku: product.sku,
      unit: product.unit,
      qty,
      price: item.price !== undefined && item.price !== '' ? Number(item.price) : product.cost,
      discount: round2(Number(item.discount) || 0),
    };
  });
  const settings = db.getSettings();
  const totals = computeTotals(lines, { discount: body.discount, taxRate: settings.taxRate });
  const date = body.date ? new Date(body.date).toISOString() : existing?.date ?? new Date().toISOString();
  const dueDate = body.dueDate
    ? new Date(body.dueDate).toISOString()
    : new Date(new Date(date).getTime() + (supplier.paymentTermsDays || 30) * 86400000).toISOString();
  return {
    supplierId: supplier.id,
    warehouseId: Number(body.warehouseId),
    date,
    expectedDate: body.expectedDate ? new Date(body.expectedDate).toISOString() : date,
    dueDate,
    items: lines,
    subtotal: totals.subtotal,
    discount: totals.discount,
    taxRate: settings.taxRate,
    tax: totals.tax,
    total: totals.total,
    notes: body.notes || '',
    status: EDITABLE.includes(body.status) ? body.status : existing?.status ?? 'ordered',
  };
}

export const purchaseHandlers = [
  // GET /purchase-orders?search=&status=&paymentStatus=&supplierId=&from=&to=
  http.get(
    api(ENDPOINTS.purchaseOrders.list),
    route(P.PURCHASES_VIEW, ({ query }) => {
      const rows = db
        .all('purchaseOrders')
        .filter(
          (o) =>
            (!query.supplierId || String(o.supplierId) === String(query.supplierId)) &&
            (!query.status || o.status === query.status) &&
            inDateRange(o.date, query.from, query.to),
        )
        .map((o) => serializePurchaseOrder(o))
        .filter(
          (o) =>
            (!query.paymentStatus || o.paymentStatus === query.paymentStatus) &&
            matchesSearch(o, query.search, ['number', (x) => x.supplier?.name, (x) => x.supplier?.nameEn]),
        );
      return paginate(rows, query, { defaultSort: 'date', defaultOrder: 'desc' });
    }),
  ),

  http.get(
    api(ENDPOINTS.purchaseOrders.detail),
    route(P.PURCHASES_VIEW, ({ params }) => {
      const po = db.find('purchaseOrders', params.id);
      if (!po) throw notFound('Purchase order not found');
      return { data: serializePurchaseOrder(po, { detail: true }) };
    }),
  ),

  // POST /purchase-orders { supplierId, warehouseId, date, expectedDate, items[], discount, notes, status: draft|ordered }
  http.post(
    api(ENDPOINTS.purchaseOrders.list),
    route(P.PURCHASES_CREATE, ({ body, user }) => {
      requireFields(body, ['supplierId', 'warehouseId']);
      const settings = db.getSettings();
      const built = buildOrder(body, null);
      const po = db.insert('purchaseOrders', {
        number: db.nextNumber('purchaseOrders', settings.purchasePrefix || 'PO'),
        ...built,
        paid: 0,
        orderedAt: built.status === 'ordered' ? new Date().toISOString() : null,
        receivedAt: null,
        createdBy: user.id,
      });
      logActivity(user, 'created', 'purchase_order', po.id, po.number);
      return HttpResponse.json({ data: serializePurchaseOrder(po, { detail: true }) }, { status: 201 });
    }),
  ),

  // PUT /purchase-orders/:id  (only draft / ordered)
  http.put(
    api(ENDPOINTS.purchaseOrders.detail),
    route(P.PURCHASES_CREATE, ({ params, body, user }) => {
      const po = db.find('purchaseOrders', params.id);
      if (!po) throw notFound('Purchase order not found');
      if (!EDITABLE.includes(po.status)) throw badRequest('ORDER_LOCKED', 'Only draft or ordered purchase orders can be edited');
      requireFields(body, ['supplierId', 'warehouseId']);
      const built = buildOrder(body, po);
      if (built.status === 'ordered' && !po.orderedAt) built.orderedAt = new Date().toISOString();
      db.update('purchaseOrders', po.id, built);
      logActivity(user, 'updated', 'purchase_order', po.id, po.number);
      return { data: serializePurchaseOrder(po, { detail: true }) };
    }),
  ),

  // POST /purchase-orders/:id/receive -> adds the quantities to the warehouse stock
  http.post(
    api(ENDPOINTS.purchaseOrders.receive),
    route(P.PURCHASES_RECEIVE, ({ params, user }) => {
      const po = db.find('purchaseOrders', params.id);
      if (!po) throw notFound('Purchase order not found');
      if (!EDITABLE.includes(po.status)) throw badRequest('ORDER_LOCKED', 'This purchase order cannot be received');
      const now = new Date().toISOString();
      for (const line of po.items) {
        const product = db.find('products', line.productId);
        if (!product) continue;
        adjustStock(product, po.warehouseId, line.qty);
        // keep the latest purchase price as the product cost
        db.update('products', product.id, { stock: product.stock, cost: line.price });
        db.insert('stockMovements', {
          productId: product.id,
          warehouseId: po.warehouseId,
          type: 'purchase',
          qty: line.qty,
          reference: po.number,
          referenceType: 'purchase_order',
          referenceId: po.id,
          note: '',
          userId: user.id,
          date: now,
        });
      }
      db.update('purchaseOrders', po.id, { status: 'received', receivedAt: now, orderedAt: po.orderedAt ?? po.date });
      notify('purchase_received', { number: po.number }, { link: `/purchases/orders/${po.id}`, permission: P.PURCHASES_VIEW });
      logActivity(user, 'received', 'purchase_order', po.id, po.number);
      return { data: serializePurchaseOrder(po, { detail: true }) };
    }),
  ),

  http.post(
    api(ENDPOINTS.purchaseOrders.cancel),
    route(P.PURCHASES_CREATE, ({ params, body, user }) => {
      const po = db.find('purchaseOrders', params.id);
      if (!po) throw notFound('Purchase order not found');
      if (!EDITABLE.includes(po.status)) throw badRequest('ORDER_LOCKED', 'Only draft or ordered purchase orders can be cancelled');
      db.update('purchaseOrders', po.id, { status: 'cancelled', cancelReason: body?.reason || '', cancelledAt: new Date().toISOString() });
      logActivity(user, 'cancelled', 'purchase_order', po.id, po.number);
      return { data: serializePurchaseOrder(po, { detail: true }) };
    }),
  ),
];
