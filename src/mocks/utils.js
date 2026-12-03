/**
 * Helpers shared by all mock API handlers: auth, permission checks, pagination,
 * error responses, activity log and notifications.
 */
import { HttpResponse, delay } from 'msw';
import { db } from './db';
import { hasPermission } from '@/config/permissions';
import { API_BASE_URL } from '@/config/env';

/** Builds the full mock URL for an endpoint path, e.g. api('/products'). */
export const api = (path) => `${API_BASE_URL}${path}`;

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (code, message, details) => new ApiError(400, code, message, details);
export const notFound = (message = 'Resource not found') => new ApiError(404, 'NOT_FOUND', message);
export const validationError = (errors) => new ApiError(422, 'VALIDATION_ERROR', 'Validation failed', errors);

// ---------- tokens ----------
export function createToken(user) {
  const payload = { uid: user.id, iat: Date.now() };
  return `mock.${btoa(JSON.stringify(payload))}`;
}

function readToken(request) {
  const header = request.headers.get('Authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token || !token.startsWith('mock.')) return null;
  try {
    return JSON.parse(atob(token.slice(5)));
  } catch {
    return null;
  }
}

export function permissionsOf(user) {
  const role = db.find('roles', user.roleId);
  return role?.permissions ?? [];
}

/** Public shape of a user (never expose the password). */
export function serializeUser(user) {
  if (!user) return null;
  const { password: _password, ...rest } = user;
  const role = db.find('roles', user.roleId);
  return {
    ...rest,
    role: role ? { id: role.id, key: role.key, name: role.name, nameEn: role.nameEn } : null,
  };
}

/**
 * Wraps a resolver with: network latency, authentication, permission check
 * and conversion of thrown ApiError into JSON error responses.
 *
 * @param {string|string[]|null} permission required permission (ANY of a list); null = any logged-in user
 * @param {(ctx) => any} resolver receives MSW info + { user, body, query }
 */
export function route(permission, resolver, { auth = true } = {}) {
  return async (info) => {
    await delay(Math.round(180 + Math.random() * 320));
    try {
      let user = null;
      if (auth) {
        const payload = readToken(info.request);
        user = payload ? db.find('users', payload.uid) : null;
        if (!user || !user.active) {
          return HttpResponse.json({ code: 'UNAUTHORIZED', message: 'Authentication required' }, { status: 401 });
        }
        if (permission && !hasPermission(permissionsOf(user), permission)) {
          return HttpResponse.json(
            { code: 'FORBIDDEN', message: 'You do not have permission to perform this action' },
            { status: 403 },
          );
        }
      }
      let body = null;
      if (!['GET', 'HEAD'].includes(info.request.method)) {
        const text = await info.request.text();
        body = text ? JSON.parse(text) : {};
      }
      const query = Object.fromEntries(new URL(info.request.url).searchParams.entries());
      const result = await resolver({ ...info, user, body, query });
      if (result instanceof Response) return result;
      return HttpResponse.json(result ?? { ok: true });
    } catch (error) {
      if (error instanceof ApiError) {
        return HttpResponse.json(
          { code: error.code, message: error.message, errors: error.details },
          { status: error.status },
        );
      }
      console.error('[mock api]', error);
      return HttpResponse.json({ code: 'SERVER_ERROR', message: error.message }, { status: 500 });
    }
  };
}

// ---------- list helpers ----------
const normalize = (v) =>
  String(v ?? '')
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');

export function matchesSearch(item, search, fields) {
  if (!search) return true;
  const needle = normalize(search.trim());
  return fields.some((field) => normalize(typeof field === 'function' ? field(item) : item[field]).includes(needle));
}

function compare(a, b) {
  if (a == null && b == null) return 0;
  if (a == null) return -1;
  if (b == null) return 1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), 'ar');
}

/**
 * Standard list response: filtering is done by the caller, this handles sort + pagination.
 * Query params: page (1-based), pageSize (default 10, max 500), sort (field), order (asc|desc)
 * Response: { data: [...], meta: { page, pageSize, total, totalPages } }
 */
export function paginate(rows, query, { defaultSort = 'id', defaultOrder = 'desc' } = {}) {
  const sort = query.sort || defaultSort;
  const order = (query.order || defaultOrder) === 'asc' ? 1 : -1;
  const sorted = [...rows].sort((a, b) => compare(a[sort], b[sort]) * order);
  if (query.pageSize === 'all') {
    return { data: sorted, meta: { page: 1, pageSize: sorted.length, total: sorted.length, totalPages: 1 } };
  }
  const pageSize = Math.min(Math.max(Number(query.pageSize) || 10, 1), 500);
  const total = sorted.length;
  const totalPages = Math.max(Math.ceil(total / pageSize), 1);
  const page = Math.min(Math.max(Number(query.page) || 1, 1), totalPages);
  const data = sorted.slice((page - 1) * pageSize, page * pageSize);
  return { data, meta: { page, pageSize, total, totalPages } };
}

/** "YYYY-MM-DD" is read as a LOCAL date (new Date('2026-01-05') would be UTC midnight). */
function localDay(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(value);
}

export function inDateRange(dateIso, from, to) {
  const t = new Date(dateIso).getTime();
  if (from && t < localDay(from).setHours(0, 0, 0, 0)) return false;
  if (to && t > localDay(to).setHours(23, 59, 59, 999)) return false;
  return true;
}

export function requireFields(body, fields) {
  const errors = {};
  for (const f of fields) {
    const v = body?.[f];
    if (v === undefined || v === null || (typeof v === 'string' && v.trim() === '')) errors[f] = 'required';
  }
  if (Object.keys(errors).length) throw validationError(errors);
}

export function ensureUnique(table, field, value, exceptId) {
  if (value === undefined || value === null || value === '') return;
  const clash = db.all(table).find(
    (row) => String(row[field]).toLowerCase() === String(value).toLowerCase() && String(row.id) !== String(exceptId),
  );
  if (clash) throw validationError({ [field]: 'unique' });
}

// ---------- side effects ----------
export function logActivity(user, action, entity, entityId, label) {
  db.insert('activities', { userId: user?.id ?? null, action, entity, entityId, label });
}

/** Creates a notification visible to every user that has `permission` (null = everyone). */
export function notify(type, params, { link = null, permission = null } = {}) {
  db.insert('notifications', { type, params, link, permission, read: false });
}

export const totalStock = (product) => Object.values(product.stock ?? {}).reduce((s, q) => s + Number(q || 0), 0);

export function adjustStock(product, warehouseId, delta) {
  const key = String(warehouseId);
  const current = Number(product.stock?.[key] ?? 0);
  product.stock = { ...product.stock, [key]: current + delta };
}

/** After stock goes down, raise a low-stock notification once per crossing. */
export function checkLowStock(product, before) {
  const after = totalStock(product);
  if (db.getSettings().lowStockAlerts && before > product.minStock && after <= product.minStock) {
    notify(
      'low_stock',
      { product: product.name, productEn: product.nameEn, qty: after, min: product.minStock },
      { link: '/inventory/products?status=low', permission: 'products.view' },
    );
  }
}
