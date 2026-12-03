import { useCallback, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router';

/**
 * List state (page, pageSize, search, sort, order, filters) stored in the URL query string,
 * so filtered pages are shareable and survive reloads / back navigation.
 *
 * const { params, setParams, toggleSort, resetParams } = useListParams({ pageSize: 10, sort: 'date', order: 'desc' });
 * useQuery({ queryKey: qk.products.list(params), queryFn: () => productsService.list(params) })
 */
export function useListParams(defaults = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const defaultsRef = useRef(defaults);
  const base = defaultsRef.current;

  const params = useMemo(() => {
    const fromUrl = Object.fromEntries(searchParams.entries());
    const merged = { page: 1, pageSize: 10, ...base, ...fromUrl };
    merged.page = Number(merged.page) || 1;
    merged.pageSize = Number(merged.pageSize) || 10;
    return merged;
  }, [searchParams, base]);

  /** setParams({ status: 'paid' }) - resets to page 1 unless page is part of the patch. */
  const setParams = useCallback(
    (patch) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(patch)) {
            const isDefault = String(base[key] ?? (key === 'page' ? 1 : key === 'pageSize' ? 10 : '')) === String(value ?? '');
            if (value === '' || value === null || value === undefined || isDefault) next.delete(key);
            else next.set(key, String(value));
          }
          if (!('page' in patch)) next.delete('page');
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams, base],
  );

  const toggleSort = useCallback(
    (key) => {
      const order = params.sort === key && params.order === 'asc' ? 'desc' : params.sort === key ? 'asc' : 'desc';
      setParams({ sort: key, order });
    },
    [params.sort, params.order, setParams],
  );

  const resetParams = useCallback(() => setSearchParams({}, { replace: true }), [setSearchParams]);

  const activeFilters = Object.keys(params).filter((k) => !['page', 'pageSize', 'sort', 'order'].includes(k) && params[k] !== '' && String(params[k]) !== String(base[k] ?? '')).length;

  return { params, setParams, toggleSort, resetParams, activeFilters };
}
