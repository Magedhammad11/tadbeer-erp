import { useMutation, useQueryClient } from '@tanstack/react-query';
import { qk } from '@/api/queryKeys';
import { productsService, categoriesService, warehousesService, stockMovementsService } from '@/api/services';
import { createCrudHooks } from '@/hooks/createCrudHooks';

export const productHooks = createCrudHooks(qk.products, productsService, {
  invalidate: [qk.dashboard.all, qk.reports.all, qk.warehouses.all, qk.categories.all, qk.stockMovements.all],
});
export const categoryHooks = createCrudHooks(qk.categories, categoriesService, { invalidate: [qk.products.all] });
export const warehouseHooks = createCrudHooks(qk.warehouses, warehousesService, { invalidate: [qk.products.all] });
export const movementHooks = createCrudHooks(qk.stockMovements, stockMovementsService);

const STOCK_KEYS = [qk.products.all, qk.stockMovements.all, qk.warehouses.all, qk.dashboard.all, qk.reports.all, qk.notifications.all];

function useStockMutation(fn) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => Promise.all(STOCK_KEYS.map((queryKey) => qc.invalidateQueries({ queryKey }))),
  });
}

/** POST /stock-movements/adjust { productId, warehouseId, qty (+/-), note } */
export const useAdjustStock = () => useStockMutation(stockMovementsService.adjust);
/** POST /stock-movements/transfer { productId, fromWarehouseId, toWarehouseId, qty, note } */
export const useTransferStock = () => useStockMutation(stockMovementsService.transfer);
