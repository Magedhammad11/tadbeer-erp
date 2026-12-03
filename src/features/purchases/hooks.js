import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { qk } from '@/api/queryKeys';
import { purchaseOrdersService, suppliersService } from '@/api/services';
import { useInvalidateTransactions } from '@/features/sales/hooks';
import { daysSince, sumBy } from '@/features/sales/utils';

export const EDITABLE_STATUSES = ['draft', 'ordered'];
export const isEditable = (po) => !!po && EDITABLE_STATUSES.includes(po.status);
/** Expected delivery date passed while the order is still open. */
export const isLate = (po) => isEditable(po) && !!po.expectedDate && daysSince(po.expectedDate) > 0;

/** GET /purchase-orders?search=&status=&paymentStatus=&supplierId=&from=&to= */
export function usePurchaseOrders(params) {
  return useQuery({
    queryKey: qk.purchaseOrders.list(params),
    queryFn: () => purchaseOrdersService.list(params),
    placeholderData: keepPreviousData,
  });
}

function summarizeOrders(res) {
  const rows = res?.data ?? [];
  const active = rows.filter((r) => r.status !== 'cancelled');
  const open = rows.filter((r) => EDITABLE_STATUSES.includes(r.status));
  const received = rows.filter((r) => r.status === 'received');
  const overdue = received.filter((r) => r.paymentStatus === 'overdue');
  return {
    count: rows.length,
    activeCount: active.length,
    total: sumBy(active, 'total'),
    openCount: open.length,
    openAmount: sumBy(open, 'total'),
    payable: sumBy(received, 'remaining'),
    payableCount: received.filter((r) => r.remaining > 0).length,
    overdueCount: overdue.length,
    overdueAmount: sumBy(overdue, 'remaining'),
  };
}

/** Totals of every order matching the current filters (KPI cards). */
export function usePurchasesSummary(filters) {
  return useQuery({
    queryKey: qk.purchaseOrders.list({ ...filters, pageSize: 'all', view: 'summary' }),
    queryFn: () => purchaseOrdersService.list({ ...filters, pageSize: 'all' }),
    select: summarizeOrders,
    placeholderData: keepPreviousData,
  });
}

export function usePurchaseOrder(id, options = {}) {
  return useQuery({
    queryKey: qk.purchaseOrders.detail(id),
    queryFn: () => purchaseOrdersService.get(id),
    enabled: id !== undefined && id !== null && id !== '',
    ...options,
  });
}

/** mutate({ id?, values }) - POST when id is empty, otherwise PUT (draft / ordered only). */
export function useSavePurchaseOrder() {
  const refresh = useInvalidateTransactions();
  return useMutation({
    mutationFn: ({ id, values }) => (id ? purchaseOrdersService.update(id, values) : purchaseOrdersService.create(values)),
    onSuccess: () => refresh(),
  });
}

/** POST /purchase-orders/:id/receive -> adds the quantities to the warehouse stock. */
export function useReceivePurchaseOrder() {
  const refresh = useInvalidateTransactions();
  return useMutation({
    mutationFn: (id) => purchaseOrdersService.receive(id),
    onSuccess: () => refresh(),
  });
}

export function useCancelPurchaseOrder() {
  const refresh = useInvalidateTransactions();
  return useMutation({
    mutationFn: ({ id, reason }) => purchaseOrdersService.cancel(id, reason),
    onSuccess: () => refresh(),
  });
}

/** Full supplier record (contact, address, tax number, payment terms) for the PO document. */
export function useSupplierDetails(id, { enabled = true } = {}) {
  return useQuery({
    queryKey: qk.suppliers.detail(id),
    queryFn: () => suppliersService.get(id),
    enabled: enabled && !!id,
    retry: false,
    staleTime: 60_000,
  });
}

/** Body expected by PUT /purchase-orders/:id built from an existing order (used by "Place order"). */
export function orderToBody(po, patch = {}) {
  return {
    supplierId: po.supplierId,
    warehouseId: po.warehouseId,
    date: po.date,
    expectedDate: po.expectedDate,
    dueDate: po.dueDate,
    items: po.items.map((i) => ({ productId: i.productId, qty: i.qty, price: i.price, discount: i.discount })),
    discount: po.discount,
    notes: po.notes ?? '',
    status: po.status,
    ...patch,
  };
}
