/**
 * Temporary in-browser "database" for the mock API.
 *
 * - Initial data comes from the JSON files in ./data (one file per table).
 * - Every change made through the API is saved to localStorage, so it survives a page reload.
 * - Settings -> "Reset demo data" (POST /system/reset) restores the JSON files.
 *
 * When a real backend is connected this file is no longer used at all.
 */
import categories from './data/categories.json';
import warehouses from './data/warehouses.json';
import products from './data/products.json';
import customers from './data/customers.json';
import suppliers from './data/suppliers.json';
import employees from './data/employees.json';
import roles from './data/roles.json';
import users from './data/users.json';
import salesInvoices from './data/salesInvoices.json';
import purchaseOrders from './data/purchaseOrders.json';
import payments from './data/payments.json';
import stockMovements from './data/stockMovements.json';
import notifications from './data/notifications.json';
import activities from './data/activities.json';
import settings from './data/settings.json';
import meta from './data/meta.json';

const STORAGE_KEY = 'tadbeer.mockdb.v1';

const SEED = {
  categories,
  warehouses,
  products,
  customers,
  suppliers,
  employees,
  roles,
  users,
  salesInvoices,
  purchaseOrders,
  payments,
  stockMovements,
  notifications,
  activities,
  settings,
  meta,
};

function clone(value) {
  return typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value));
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      // Use the saved copy only if it was created from the current seed files.
      if (saved?.meta?.generatedAt === meta.generatedAt) return saved;
    }
  } catch {
    // ignore corrupted storage and fall back to the seed
  }
  return clone(SEED);
}

let state = load();
let saveTimer = null;

function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // storage full or blocked - data stays in memory for this session
    }
  }, 150);
}

const nowIso = () => new Date().toISOString();

export const db = {
  /** Returns the live array for a table (do not mutate directly - use the helpers). */
  all(table) {
    return state[table];
  },

  find(table, id) {
    return state[table].find((row) => String(row.id) === String(id)) ?? null;
  },

  where(table, predicate) {
    return state[table].filter(predicate);
  },

  nextId(table) {
    return state[table].reduce((max, row) => Math.max(max, Number(row.id) || 0), 0) + 1;
  },

  insert(table, data) {
    const row = { id: this.nextId(table), createdAt: nowIso(), ...data };
    state[table].push(row);
    persist();
    return row;
  },

  update(table, id, patch) {
    const row = this.find(table, id);
    if (!row) return null;
    Object.assign(row, patch, { updatedAt: nowIso() });
    persist();
    return row;
  },

  remove(table, id) {
    const index = state[table].findIndex((row) => String(row.id) === String(id));
    if (index === -1) return false;
    state[table].splice(index, 1);
    persist();
    return true;
  },

  getSettings() {
    return state.settings;
  },

  updateSettings(patch) {
    state.settings = { ...state.settings, ...patch, company: { ...state.settings.company, ...(patch.company ?? {}) } };
    persist();
    return state.settings;
  },

  /** Next document number, e.g. nextNumber('salesInvoices', 'INV') -> INV-00324 */
  nextNumber(table, prefix, width = 5) {
    const max = state[table].reduce((m, row) => {
      const n = Number(String(row.number ?? '').split('-').pop());
      return Number.isFinite(n) ? Math.max(m, n) : m;
    }, 0);
    return `${prefix}-${String(max + 1).padStart(width, '0')}`;
  },

  save: persist,

  reset() {
    state = clone(SEED);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  },
};
