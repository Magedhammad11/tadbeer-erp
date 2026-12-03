import { http, HttpResponse } from 'msw';
import { db } from '../db';
import { api, route, paginate, matchesSearch, notFound, badRequest, logActivity } from '../utils';

/**
 * Generic REST handlers for a simple table.
 *
 * @param {object} cfg
 * @param {string} cfg.table          db table name
 * @param {{list: string, detail: string}} cfg.endpoints  paths from ENDPOINTS
 * @param {{view, create, update, remove}} cfg.permissions
 * @param {Array<string|Function>} [cfg.search]   fields used by ?search=
 * @param {(row, query) => boolean} [cfg.filter] extra query filters
 * @param {(row, opts) => object} [cfg.serialize] adds computed / related fields
 * @param {(body, existing) => void} [cfg.validate] throw validationError(...) on invalid input
 * @param {(body, existing) => object} [cfg.prepare] maps request body -> stored row
 * @param {(row) => {code, message} | null} [cfg.canDelete]
 * @param {(row, user) => void} [cfg.afterCreate]
 * @param {string} cfg.entity         activity log entity name
 * @param {(row) => string} [cfg.label]
 */
export function crudHandlers({
  table,
  endpoints,
  permissions,
  search = ['name'],
  filter = () => true,
  serialize = (row) => row,
  validate = () => {},
  prepare = (body) => body,
  canDelete = () => null,
  afterCreate = () => {},
  entity,
  label = (row) => row.name ?? row.number ?? String(row.id),
  defaultSort = 'id',
  defaultOrder = 'desc',
}) {
  return [
    http.get(
      api(endpoints.list),
      route(permissions.view, ({ query }) => {
        const rows = db
          .all(table)
          .filter((row) => matchesSearch(row, query.search, search) && filter(row, query))
          .map((row) => serialize(row, { detail: false, query }));
        return paginate(rows, query, { defaultSort, defaultOrder });
      }),
    ),

    http.get(
      api(endpoints.detail),
      route(permissions.view, ({ params, query }) => {
        const row = db.find(table, params.id);
        if (!row) throw notFound();
        return { data: serialize(row, { detail: true, query }) };
      }),
    ),

    http.post(
      api(endpoints.list),
      route(permissions.create, ({ body, user }) => {
        validate(body, null, user);
        const row = db.insert(table, prepare(body, null, user));
        afterCreate(row, user);
        logActivity(user, 'created', entity, row.id, label(row));
        return HttpResponse.json({ data: serialize(row, { detail: true }) }, { status: 201 });
      }),
    ),

    http.put(
      api(endpoints.detail),
      route(permissions.update, ({ params, body, user }) => {
        const existing = db.find(table, params.id);
        if (!existing) throw notFound();
        validate(body, existing, user);
        const row = db.update(table, params.id, prepare(body, existing, user));
        logActivity(user, 'updated', entity, row.id, label(row));
        return { data: serialize(row, { detail: true }) };
      }),
    ),

    http.delete(
      api(endpoints.detail),
      route(permissions.remove, ({ params, user }) => {
        const existing = db.find(table, params.id);
        if (!existing) throw notFound();
        const blocked = canDelete(existing, user);
        if (blocked) throw badRequest(blocked.code, blocked.message);
        db.remove(table, params.id);
        logActivity(user, 'deleted', entity, existing.id, label(existing));
        return { ok: true };
      }),
    ),
  ];
}
