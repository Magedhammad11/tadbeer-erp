/**
 * Shapes returned by the mock API (computed + related fields).
 * A real backend should return the same shapes.
 */
import { db } from './db';
import { paymentStatus, round2 } from '@/lib/invoice-math';
import { totalStock } from './utils';

const pickName = (row) => (row ? { id: row.id, name: row.name, nameEn: row.nameEn ?? null } : null);

export function stockStatus(product) {
  const qty = totalStock(product);
  if (qty <= 0) return 'out';
  if (qty <= product.minStock) return 'low';
  return 'in';
}

export function serializeProduct(product, { warehouseId } = {}) {
  const category = db.find('categories', product.categoryId);
  const qty = totalStock(product);
  return {
    ...product,
    category: category ? { ...pickName(category), color: category.color, icon: category.icon } : null,
    totalStock: qty,
    available: warehouseId ? Number(product.stock?.[String(warehouseId)] ?? 0) : qty,
    stockStatus: stockStatus(product),
    stockValue: round2(qty * product.cost),
  };
}

/** paid | partial | unpaid | overdue | cancelled */
export function salesInvoiceStatus(inv) {
  if (inv.status === 'cancelled') return 'cancelled';
  const status = paymentStatus(inv.total, inv.paid);
  if (status !== 'paid' && inv.dueDate && new Date(inv.dueDate) < new Date()) return 'overdue';
  return status;
}

export function userName(id) {
  const user = db.find('users', id);
  return user ? pickName(user) : null;
}

export function serializeSalesInvoice(inv, { detail = false } = {}) {
  const customer = db.find('customers', inv.customerId);
  const base = {
    ...inv,
    status: salesInvoiceStatus(inv),
    remaining: inv.status === 'cancelled' ? 0 : round2(inv.total - inv.paid),
    itemsCount: inv.items.reduce((s, i) => s + i.qty, 0),
    customer: customer
      ? {
          ...pickName(customer),
          code: customer.code,
          isWalkIn: !!customer.isWalkIn,
          phone: customer.phone,
          email: customer.email,
          city: customer.city,
          address: customer.address,
          taxNumber: customer.taxNumber,
        }
      : null,
    warehouse: pickName(db.find('warehouses', inv.warehouseId)),
    createdByUser: userName(inv.createdBy),
  };
  if (!detail) {
    const { items: _items, ...rest } = base;
    return rest;
  }
  return {
    ...base,
    warehouse: pickName(db.find('warehouses', inv.warehouseId)),
    payments: db
      .where('payments', (p) => p.invoiceType === 'sale' && String(p.invoiceId) === String(inv.id))
      .map((p) => ({ ...p, createdByUser: userName(p.createdBy) })),
  };
}

/** Payment status of a purchase order (only meaningful once received). */
export function purchasePaymentStatus(po) {
  if (po.status === 'cancelled') return 'cancelled';
  if (po.status !== 'received') return 'not_due';
  const status = paymentStatus(po.total, po.paid);
  if (status !== 'paid' && po.dueDate && new Date(po.dueDate) < new Date()) return 'overdue';
  return status;
}

export function serializePurchaseOrder(po, { detail = false } = {}) {
  const supplier = db.find('suppliers', po.supplierId);
  const base = {
    ...po,
    paymentStatus: purchasePaymentStatus(po),
    remaining: po.status === 'received' ? round2(po.total - po.paid) : 0,
    itemsCount: po.items.reduce((s, i) => s + i.qty, 0),
    supplier: supplier
      ? {
          ...pickName(supplier),
          code: supplier.code,
          phone: supplier.phone,
          email: supplier.email,
          contactPerson: supplier.contactPerson,
          city: supplier.city,
          address: supplier.address,
          taxNumber: supplier.taxNumber,
          paymentTermsDays: supplier.paymentTermsDays,
        }
      : null,
    warehouse: pickName(db.find('warehouses', po.warehouseId)),
    createdByUser: userName(po.createdBy),
  };
  if (!detail) {
    const { items: _items, ...rest } = base;
    return rest;
  }
  return {
    ...base,
    warehouse: pickName(db.find('warehouses', po.warehouseId)),
    payments: db
      .where('payments', (p) => p.invoiceType === 'purchase' && String(p.invoiceId) === String(po.id))
      .map((p) => ({ ...p, createdByUser: userName(p.createdBy) })),
  };
}

export function serializePayment(p) {
  const party = db.find(p.partyType === 'customer' ? 'customers' : 'suppliers', p.partyId);
  return { ...p, party: pickName(party), createdByUser: userName(p.createdBy) };
}

export function customerStats(customerId) {
  const invoices = db.where('salesInvoices', (i) => String(i.customerId) === String(customerId) && i.status !== 'cancelled');
  const totalSales = round2(invoices.reduce((s, i) => s + i.total, 0));
  const balance = round2(invoices.reduce((s, i) => s + (i.total - i.paid), 0));
  const last = invoices.reduce((m, i) => (!m || i.date > m ? i.date : m), null);
  return { totalSales, balance, invoicesCount: invoices.length, lastInvoiceAt: last };
}

export function supplierStats(supplierId) {
  const orders = db.where('purchaseOrders', (o) => String(o.supplierId) === String(supplierId) && o.status === 'received');
  const totalPurchases = round2(orders.reduce((s, o) => s + o.total, 0));
  const balance = round2(orders.reduce((s, o) => s + (o.total - o.paid), 0));
  const last = orders.reduce((m, o) => {
    const d = o.receivedAt || o.date;
    return !m || d > m ? d : m;
  }, null);
  return { totalPurchases, balance, ordersCount: orders.length, lastOrderAt: last };
}

export { pickName };
