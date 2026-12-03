import { createSlice, nanoid } from '@reduxjs/toolkit';
import { computeTotals, lineNet, round2 } from '@/lib/invoice-math';

/**
 * POS cart state (Redux Toolkit).
 * Persisted to localStorage by the store, so a page reload never loses a sale in progress.
 */
export const initialPosState = {
  items: [], // { productId, name, nameEn, sku, unit, price, qty, discount, available, color, icon }
  customer: null, // { id, name, nameEn } - null means walk-in customer
  warehouseId: null,
  discountType: 'amount', // 'amount' | 'percent'
  discountValue: 0,
  note: '',
  held: [], // parked orders: { id, createdAt, items, customer, discountType, discountValue, note }
};

const clampQty = (qty, available) => {
  const n = Math.max(0, Math.floor(Number(qty) || 0));
  return available === undefined || available === null ? n : Math.min(n, Math.max(available, 0));
};

const posSlice = createSlice({
  name: 'pos',
  initialState: initialPosState,
  reducers: {
    addItem(state, { payload: product }) {
      const existing = state.items.find((i) => i.productId === product.id);
      if (existing) {
        existing.available = product.available ?? existing.available;
        existing.qty = clampQty(existing.qty + (product.qty ?? 1), existing.available);
        return;
      }
      state.items.push({
        productId: product.id,
        name: product.name,
        nameEn: product.nameEn,
        sku: product.sku,
        unit: product.unit,
        price: product.price,
        qty: clampQty(product.qty ?? 1, product.available),
        discount: 0,
        available: product.available,
        color: product.category?.color,
        icon: product.category?.icon,
      });
    },
    setQty(state, { payload: { productId, qty } }) {
      const item = state.items.find((i) => i.productId === productId);
      if (!item) return;
      const next = clampQty(qty, item.available);
      if (next <= 0) state.items = state.items.filter((i) => i.productId !== productId);
      else item.qty = next;
    },
    increment(state, { payload: productId }) {
      const item = state.items.find((i) => i.productId === productId);
      if (item) item.qty = clampQty(item.qty + 1, item.available);
    },
    decrement(state, { payload: productId }) {
      const item = state.items.find((i) => i.productId === productId);
      if (!item) return;
      if (item.qty <= 1) state.items = state.items.filter((i) => i.productId !== productId);
      else item.qty -= 1;
    },
    removeItem(state, { payload: productId }) {
      state.items = state.items.filter((i) => i.productId !== productId);
    },
    setLineDiscount(state, { payload: { productId, discount } }) {
      const item = state.items.find((i) => i.productId === productId);
      if (item) item.discount = round2(Math.min(Math.max(Number(discount) || 0, 0), item.qty * item.price));
    },
    setCustomer(state, { payload }) {
      state.customer = payload ? { id: payload.id, name: payload.name, nameEn: payload.nameEn ?? null } : null;
    },
    setWarehouse(state, { payload }) {
      if (state.warehouseId !== payload) {
        state.warehouseId = payload;
        state.items = [];
      }
    },
    /** Refresh stock availability after products reload (e.g. after a sale). */
    syncAvailability(state, { payload: availableById }) {
      for (const item of state.items) {
        if (availableById[item.productId] !== undefined) {
          item.available = availableById[item.productId];
          item.qty = clampQty(item.qty, item.available);
        }
      }
      state.items = state.items.filter((i) => i.qty > 0);
    },
    setOrderDiscount(state, { payload: { type, value } }) {
      state.discountType = type === 'percent' ? 'percent' : 'amount';
      const v = Math.max(Number(value) || 0, 0);
      state.discountValue = state.discountType === 'percent' ? Math.min(v, 100) : v;
    },
    setNote(state, { payload }) {
      state.note = payload ?? '';
    },
    clearCart(state) {
      state.items = [];
      state.customer = null;
      state.discountType = 'amount';
      state.discountValue = 0;
      state.note = '';
    },
    holdOrder(state) {
      if (state.items.length === 0) return;
      state.held.unshift({
        id: nanoid(6),
        createdAt: new Date().toISOString(),
        items: state.items,
        customer: state.customer,
        discountType: state.discountType,
        discountValue: state.discountValue,
        note: state.note,
      });
      state.items = [];
      state.customer = null;
      state.discountType = 'amount';
      state.discountValue = 0;
      state.note = '';
    },
    resumeOrder(state, { payload: id }) {
      const order = state.held.find((h) => h.id === id);
      if (!order) return;
      state.held = state.held.filter((h) => h.id !== id);
      if (state.items.length > 0) {
        // park the current cart so nothing is lost
        state.held.unshift({
          id: nanoid(6),
          createdAt: new Date().toISOString(),
          items: state.items,
          customer: state.customer,
          discountType: state.discountType,
          discountValue: state.discountValue,
          note: state.note,
        });
      }
      state.items = order.items;
      state.customer = order.customer;
      state.discountType = order.discountType;
      state.discountValue = order.discountValue;
      state.note = order.note;
    },
    deleteHeld(state, { payload: id }) {
      state.held = state.held.filter((h) => h.id !== id);
    },
  },
});

export const posActions = posSlice.actions;
export default posSlice.reducer;

// ---------------- selectors
export const selectPos = (state) => state.pos;
export const selectCartItems = (state) => state.pos.items;

/** Totals for the current cart using the shared invoice math. */
export function selectCartTotals(state, taxRate = 0) {
  const { items, discountType, discountValue } = state.pos;
  const subtotal = items.reduce((s, i) => s + lineNet(i), 0);
  const discount = discountType === 'percent' ? round2((subtotal * discountValue) / 100) : discountValue;
  return computeTotals(items, { discount, taxRate });
}
