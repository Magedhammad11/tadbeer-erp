import { http, HttpResponse } from 'msw';
import { ENDPOINTS } from '@/api/endpoints';
import { PERMISSIONS as P } from '@/config/permissions';
import { db } from '../db';
import {
  api,
  route,
  paginate,
  matchesSearch,
  inDateRange,
  requireFields,
  ensureUnique,
  validationError,
  notFound,
  badRequest,
  logActivity,
  adjustStock,
  checkLowStock,
  totalStock,
} from '../utils';
import { serializeProduct, stockStatus, pickName, userName } from '../serializers';
import { crudHandlers } from './crud';
import { round2 } from '@/lib/invoice-math';

const num = (v, fallback = 0) => (v === '' || v === null || v === undefined ? fallback : Number(v));

// ---------------- products ----------------
const productHandlers = crudHandlers({
  table: 'products',
  endpoints: ENDPOINTS.products,
  entity: 'product',
  permissions: {
    view: [P.PRODUCTS_VIEW, P.POS_ACCESS, P.SALES_CREATE, P.PURCHASES_CREATE],
    create: P.PRODUCTS_CREATE,
    update: P.PRODUCTS_UPDATE,
    remove: P.PRODUCTS_DELETE,
  },
  search: ['name', 'nameEn', 'sku', 'barcode'],
  // ?categoryId= &status=in|low|out &active=true|false
  // &warehouseId= (adds "available" for that warehouse) &inStock=true (available > 0)
  filter: (p, q) =>
    (!q.categoryId || String(p.categoryId) === String(q.categoryId)) &&
    (!q.status || stockStatus(p) === q.status) &&
    (q.active === undefined || String(p.active) === q.active) &&
    (q.inStock !== 'true' || (q.warehouseId ? Number(p.stock?.[String(q.warehouseId)] ?? 0) : totalStock(p)) > 0),
  serialize: (p, { query } = {}) => serializeProduct(p, { warehouseId: query?.warehouseId }),
  validate: (body, existing) => {
    requireFields(body, ['name', 'sku', 'categoryId', 'unit', 'price', 'cost']);
    ensureUnique('products', 'sku', body.sku, existing?.id);
    ensureUnique('products', 'barcode', body.barcode, existing?.id);
    const errors = {};
    if (num(body.price) < 0) errors.price = 'min';
    if (num(body.cost) < 0) errors.cost = 'min';
    if (num(body.minStock) < 0) errors.minStock = 'min';
    if (!db.find('categories', body.categoryId)) errors.categoryId = 'invalid';
    if (Object.keys(errors).length) throw validationError(errors);
  },
  prepare: (body, existing) => {
    const row = {
      sku: String(body.sku).trim().toUpperCase(),
      barcode: body.barcode ? String(body.barcode).trim() : '',
      name: body.name.trim(),
      nameEn: body.nameEn?.trim() || '',
      categoryId: Number(body.categoryId),
      unit: body.unit,
      cost: num(body.cost),
      price: num(body.price),
      minStock: num(body.minStock),
      description: body.description ?? '',
      active: body.active ?? true,
    };
    if (!existing) {
      // Opening stock is only accepted on create - later changes go through adjustments.
      const stock = {};
      for (const w of db.all('warehouses')) stock[String(w.id)] = Math.max(num(body.openingStock?.[w.id]), 0);
      row.stock = stock;
    }
    return row;
  },
  afterCreate: (product, user) => {
    for (const [warehouseId, qty] of Object.entries(product.stock)) {
      if (qty > 0) {
        db.insert('stockMovements', {
          productId: product.id,
          warehouseId: Number(warehouseId),
          type: 'opening',
          qty,
          reference: product.sku,
          referenceType: 'product',
          referenceId: product.id,
          note: '',
          userId: user.id,
          date: new Date().toISOString(),
        });
      }
    }
  },
  canDelete: (p) => {
    const used =
      db.all('salesInvoices').some((i) => i.items.some((it) => it.productId === p.id)) ||
      db.all('purchaseOrders').some((o) => o.items.some((it) => it.productId === p.id));
    return used ? { code: 'PRODUCT_IN_USE', message: 'Product is used in invoices - deactivate it instead' } : null;
  },
});

// GET /products/lookup/:code  (barcode or SKU, used by the POS scanner)
const lookupHandler = http.get(
  api(ENDPOINTS.products.lookup),
  route([P.PRODUCTS_VIEW, P.POS_ACCESS], ({ params, query }) => {
    const code = String(params.code).trim().toLowerCase();
    const product = db.all('products').find((p) => p.barcode === code || p.sku.toLowerCase() === code);
    if (!product || !product.active) throw notFound('Product not found');
    return { data: serializeProduct(product, { warehouseId: query.warehouseId }) };
  }),
);

// ---------------- categories ----------------
const categoryHandlers = crudHandlers({
  table: 'categories',
  endpoints: ENDPOINTS.categories,
  entity: 'category',
  permissions: {
    view: null,
    create: P.PRODUCTS_CREATE,
    update: P.PRODUCTS_UPDATE,
    remove: P.PRODUCTS_DELETE,
  },
  search: ['name', 'nameEn', 'code'],
  defaultSort: 'id',
  defaultOrder: 'asc',
  serialize: (c) => ({ ...c, productsCount: db.where('products', (p) => p.categoryId === c.id).length }),
  validate: (body, existing) => {
    requireFields(body, ['name', 'code']);
    ensureUnique('categories', 'code', body.code, existing?.id);
  },
  prepare: (body) => ({
    code: String(body.code).trim().toUpperCase(),
    name: body.name.trim(),
    nameEn: body.nameEn?.trim() || '',
    color: body.color || '#2549eb',
    icon: body.icon || 'package',
    description: body.description ?? '',
  }),
  canDelete: (c) =>
    db.all('products').some((p) => p.categoryId === c.id)
      ? { code: 'CATEGORY_IN_USE', message: 'Category has products' }
      : null,
});

// ---------------- warehouses ----------------
const warehouseHandlers = crudHandlers({
  table: 'warehouses',
  endpoints: ENDPOINTS.warehouses,
  entity: 'warehouse',
  permissions: {
    view: null,
    create: P.WAREHOUSES_MANAGE,
    update: P.WAREHOUSES_MANAGE,
    remove: P.WAREHOUSES_MANAGE,
  },
  search: ['name', 'nameEn', 'code', 'manager'],
  defaultOrder: 'asc',
  serialize: (w) => {
    const key = String(w.id);
    let totalQty = 0;
    let stockValue = 0;
    let productsCount = 0;
    for (const p of db.all('products')) {
      const qty = Number(p.stock?.[key] ?? 0);
      if (qty > 0) {
        productsCount += 1;
        totalQty += qty;
        stockValue += qty * p.cost;
      }
    }
    return { ...w, productsCount, totalQty, stockValue: round2(stockValue) };
  },
  validate: (body, existing) => {
    requireFields(body, ['name', 'code']);
    ensureUnique('warehouses', 'code', body.code, existing?.id);
  },
  prepare: (body, existing) => ({
    code: String(body.code).trim().toUpperCase(),
    name: body.name.trim(),
    nameEn: body.nameEn?.trim() || '',
    city: body.city || '',
    address: body.address || '',
    manager: body.manager || '',
    phone: body.phone || '',
    active: body.active ?? true,
    isDefault: existing?.isDefault ?? false,
  }),
  afterCreate: (w) => {
    for (const p of db.all('products')) p.stock = { ...p.stock, [String(w.id)]: 0 };
    db.save();
  },
  canDelete: (w) => {
    if (w.isDefault) return { code: 'WAREHOUSE_IS_DEFAULT', message: 'The default warehouse cannot be deleted' };
    const hasStock = db.all('products').some((p) => Number(p.stock?.[String(w.id)] ?? 0) !== 0);
    return hasStock ? { code: 'WAREHOUSE_NOT_EMPTY', message: 'Warehouse still has stock' } : null;
  },
});

// ---------------- stock movements ----------------
function serializeMovement(m) {
  const product = db.find('products', m.productId);
  return {
    ...m,
    product: product ? { ...pickName(product), sku: product.sku, unit: product.unit } : null,
    warehouse: pickName(db.find('warehouses', m.warehouseId)),
    user: userName(m.userId),
  };
}

const movementHandlers = [
  // GET /stock-movements?productId=&warehouseId=&type=&from=&to=&search=
  http.get(
    api(ENDPOINTS.stockMovements.list),
    route(P.PRODUCTS_VIEW, ({ query }) => {
      const rows = db
        .all('stockMovements')
        .filter(
          (m) =>
            (!query.productId || String(m.productId) === String(query.productId)) &&
            (!query.warehouseId || String(m.warehouseId) === String(query.warehouseId)) &&
            (!query.type || m.type === query.type) &&
            inDateRange(m.date, query.from, query.to),
        )
        .map(serializeMovement)
        .filter((m) => matchesSearch(m, query.search, ['reference', (x) => x.product?.name, (x) => x.product?.nameEn, (x) => x.product?.sku]));
      return paginate(rows, query, { defaultSort: 'date', defaultOrder: 'desc' });
    }),
  ),

  // POST /stock-movements/adjust { productId, warehouseId, qty (+/-), note }
  http.post(
    api(ENDPOINTS.stockMovements.adjust),
    route(P.INVENTORY_ADJUST, ({ body, user }) => {
      requireFields(body, ['productId', 'warehouseId', 'qty']);
      const product = db.find('products', body.productId);
      if (!product) throw notFound('Product not found');
      if (!db.find('warehouses', body.warehouseId)) throw validationError({ warehouseId: 'invalid' });
      const qty = Number(body.qty);
      if (!qty) throw validationError({ qty: 'not_zero' });
      const current = Number(product.stock?.[String(body.warehouseId)] ?? 0);
      if (current + qty < 0) throw badRequest('INSUFFICIENT_STOCK', 'Adjustment would make stock negative', { available: current });
      const before = totalStock(product);
      adjustStock(product, body.warehouseId, qty);
      db.update('products', product.id, { stock: product.stock });
      const movement = db.insert('stockMovements', {
        productId: product.id,
        warehouseId: Number(body.warehouseId),
        type: 'adjustment',
        qty,
        reference: `ADJ-${String(db.nextId('stockMovements')).padStart(5, '0')}`,
        referenceType: 'adjustment',
        referenceId: null,
        note: body.note || '',
        userId: user.id,
        date: new Date().toISOString(),
      });
      if (qty < 0) checkLowStock(product, before);
      logActivity(user, 'adjusted', 'product', product.id, product.name);
      return HttpResponse.json({ data: serializeMovement(movement) }, { status: 201 });
    }),
  ),

  // POST /stock-movements/transfer { productId, fromWarehouseId, toWarehouseId, qty, note }
  http.post(
    api(ENDPOINTS.stockMovements.transfer),
    route(P.INVENTORY_ADJUST, ({ body, user }) => {
      requireFields(body, ['productId', 'fromWarehouseId', 'toWarehouseId', 'qty']);
      const product = db.find('products', body.productId);
      if (!product) throw notFound('Product not found');
      if (String(body.fromWarehouseId) === String(body.toWarehouseId)) throw validationError({ toWarehouseId: 'same_warehouse' });
      const qty = Number(body.qty);
      if (!(qty > 0)) throw validationError({ qty: 'min' });
      const available = Number(product.stock?.[String(body.fromWarehouseId)] ?? 0);
      if (available < qty) throw badRequest('INSUFFICIENT_STOCK', 'Not enough stock in source warehouse', { available });
      adjustStock(product, body.fromWarehouseId, -qty);
      adjustStock(product, body.toWarehouseId, qty);
      db.update('products', product.id, { stock: product.stock });
      const reference = `TRF-${String(db.nextId('stockMovements')).padStart(5, '0')}`;
      const date = new Date().toISOString();
      const common = { productId: product.id, referenceType: 'transfer', referenceId: null, reference, note: body.note || '', userId: user.id, date };
      db.insert('stockMovements', { ...common, warehouseId: Number(body.fromWarehouseId), type: 'transfer_out', qty: -qty });
      const incoming = db.insert('stockMovements', { ...common, warehouseId: Number(body.toWarehouseId), type: 'transfer_in', qty });
      logActivity(user, 'transferred', 'product', product.id, product.name);
      return HttpResponse.json({ data: serializeMovement(incoming) }, { status: 201 });
    }),
  ),
];

export const inventoryHandlers = [lookupHandler, ...productHandlers, ...categoryHandlers, ...warehouseHandlers, ...movementHandlers];
