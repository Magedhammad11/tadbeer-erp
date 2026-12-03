import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { qk, TRANSACTION_KEYS } from '@/api/queryKeys';
import { posService, productsService, salesInvoicesService } from '@/api/services';
import { toDateInput } from '@/lib/format';

/** All active products with availability for the selected warehouse (filtered client-side for instant search). */
export function usePosProducts(warehouseId) {
  const params = { pageSize: 'all', active: 'true', warehouseId, sort: 'name', order: 'asc' };
  return useQuery({
    queryKey: qk.products.list(params),
    queryFn: () => productsService.list(params),
    enabled: !!warehouseId,
    staleTime: 60_000,
    select: (res) => res.data,
  });
}

/** POST /pos/checkout - creates the invoice, payments and stock movements in one call. */
export function useCheckout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: posService.checkout,
    onSuccess: () => Promise.all(TRANSACTION_KEYS.map((queryKey) => qc.invalidateQueries({ queryKey }))),
  });
}

/** Today's POS sales of the current cashier (shown in the header). */
export function useShiftSummary(userId, enabled) {
  const today = toDateInput();
  const params = { source: 'pos', createdBy: userId, from: today, to: today, pageSize: 'all' };
  return useQuery({
    queryKey: qk.salesInvoices.list(params),
    queryFn: () => salesInvoicesService.list(params),
    enabled: !!userId && enabled,
    select: (res) => ({
      count: res.data.filter((i) => i.status !== 'cancelled').length,
      total: res.data.filter((i) => i.status !== 'cancelled').reduce((s, i) => s + i.total, 0),
    }),
  });
}
