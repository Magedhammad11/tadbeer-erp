import { useMutation, useQueryClient } from '@tanstack/react-query';
import { qk } from '@/api/queryKeys';
import { settingsService } from '@/api/services';
import { setCurrency } from '@/lib/format';

export { useSettings } from '@/hooks/useLookups';

/**
 * PUT /settings with the full settings object:
 * { company: {...}, currency, taxRate, invoicePrefix, purchasePrefix, defaultWarehouseId, lowStockAlerts, receiptFooter, receiptFooterEn }
 */
export function useUpdateSettings(options = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => settingsService.update(body),
    ...options,
    onSuccess: async (saved, ...rest) => {
      setCurrency(saved?.currency);
      qc.setQueryData(qk.settings.all, saved);
      await qc.invalidateQueries({ queryKey: qk.settings.all });
      return options.onSuccess?.(saved, ...rest);
    },
  });
}

/** Restores the demo seed data, drops every cached query and reloads the app. */
export function useResetDemoData() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => settingsService.resetDemoData(),
    onSuccess: () => {
      qc.clear();
      window.location.reload();
    },
  });
}
