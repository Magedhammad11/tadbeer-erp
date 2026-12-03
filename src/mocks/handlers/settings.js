import { http } from 'msw';
import { ENDPOINTS } from '@/api/endpoints';
import { PERMISSIONS as P } from '@/config/permissions';
import { db } from '../db';
import { api, route, requireFields, validationError, logActivity } from '../utils';

export const settingsHandlers = [
  // GET /settings  (any signed-in user: the POS and invoices need company info + tax rate)
  http.get(api(ENDPOINTS.settings.get), route(null, () => ({ data: db.getSettings() }))),

  // PUT /settings { company: {...}, currency, taxRate, invoicePrefix, purchasePrefix, defaultWarehouseId, lowStockAlerts, receiptFooter, receiptFooterEn }
  http.put(
    api(ENDPOINTS.settings.update),
    route(P.SETTINGS_MANAGE, ({ body, user }) => {
      requireFields(body.company ?? {}, ['name']);
      const taxRate = Number(body.taxRate);
      if (!(taxRate >= 0 && taxRate <= 100)) throw validationError({ taxRate: 'range' });
      const settings = db.updateSettings({
        company: body.company,
        currency: body.currency || 'EGP',
        taxRate,
        invoicePrefix: body.invoicePrefix || 'INV',
        purchasePrefix: body.purchasePrefix || 'PO',
        defaultWarehouseId: Number(body.defaultWarehouseId) || 1,
        lowStockAlerts: body.lowStockAlerts ?? true,
        receiptFooter: body.receiptFooter ?? '',
        receiptFooterEn: body.receiptFooterEn ?? '',
      });
      logActivity(user, 'updated', 'settings', null, 'settings');
      return { data: settings };
    }),
  ),

  // POST /system/reset -> restore the JSON seed data (mock only)
  http.post(
    api(ENDPOINTS.system.reset),
    route(P.SETTINGS_MANAGE, () => {
      db.reset();
      return { ok: true };
    }),
  ),
];
