import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { qk } from '@/api/queryKeys';
import { categoriesService, warehousesService, settingsService, customersService, suppliersService, productsService, rolesService, employeesService } from '@/api/services';
import { localizedName } from '@/lib/utils';
import { setCurrency } from '@/lib/format';

/**
 * Small reference lists used by filters and forms (cached for 5 minutes).
 * Each hook returns the TanStack query result plus `options` ready for <Select>/<Combobox>.
 */
const ALL = { pageSize: 'all' };
const LONG = 5 * 60_000;

function useOptions(query, toOption) {
  const { i18n } = useTranslation();
  const rows = query.data?.data ?? [];
  return { ...query, rows, options: rows.map((r) => toOption(r, i18n.language)) };
}

/** The query key always contains the exact params sent, so different sorts/filters never share a cache entry. */
function useList(keys, service, params, options = {}) {
  return useQuery({ queryKey: keys.list(params), queryFn: () => service.list(params), staleTime: LONG, ...options });
}

export function useCategories() {
  const q = useList(qk.categories, categoriesService, { ...ALL, sort: 'id', order: 'asc' });
  return useOptions(q, (c, lang) => ({ value: c.id, label: localizedName(c, lang) }));
}

export function useWarehouses() {
  const q = useList(qk.warehouses, warehousesService, { ...ALL, sort: 'id', order: 'asc' });
  return useOptions(q, (w, lang) => ({ value: w.id, label: localizedName(w, lang) }));
}

export function useCustomersLookup({ enabled = true } = {}) {
  const q = useList(qk.customers, customersService, { ...ALL, active: 'true', sort: 'name', order: 'asc' }, { enabled });
  return useOptions(q, (c, lang) => ({ value: c.id, label: localizedName(c, lang), sublabel: [c.code, c.phone].filter(Boolean).join(' · '), keywords: `${c.name} ${c.nameEn ?? ''}` }));
}

export function useSuppliersLookup({ enabled = true } = {}) {
  const q = useList(qk.suppliers, suppliersService, { ...ALL, active: 'true', sort: 'name', order: 'asc' }, { enabled });
  return useOptions(q, (s, lang) => ({ value: s.id, label: localizedName(s, lang), sublabel: [s.code, s.phone].filter(Boolean).join(' · '), keywords: `${s.name} ${s.nameEn ?? ''}` }));
}

export function useProductsLookup({ warehouseId, enabled = true } = {}) {
  const params = { ...ALL, active: 'true', ...(warehouseId ? { warehouseId } : {}), sort: 'name', order: 'asc' };
  const q = useList(qk.products, productsService, params, { staleTime: 60_000, enabled });
  return useOptions(q, (p, lang) => ({ value: p.id, label: localizedName(p, lang), sublabel: `${p.sku} · ${p.available ?? p.totalStock}`, keywords: `${p.name} ${p.nameEn ?? ''} ${p.sku} ${p.barcode}` }));
}

export function useRoles({ enabled = true } = {}) {
  const q = useList(qk.roles, rolesService, { ...ALL, sort: 'id', order: 'asc' }, { enabled });
  return useOptions(q, (r, lang) => ({ value: r.id, label: localizedName(r, lang) }));
}

export function useEmployeesLookup({ enabled = true } = {}) {
  const q = useList(qk.employees, employeesService, { ...ALL, sort: 'name', order: 'asc' }, { enabled });
  return useOptions(q, (e, lang) => ({ value: e.id, label: localizedName(e, lang), sublabel: e.code }));
}

/** Company settings (tax rate, currency, receipt footer...). Also syncs the currency formatter. */
export function useSettings() {
  return useQuery({
    queryKey: qk.settings.all,
    queryFn: async () => {
      const s = await settingsService.get();
      setCurrency(s.currency);
      return s;
    },
    staleTime: LONG,
  });
}
