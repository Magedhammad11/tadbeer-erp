import { useCallback, useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { qk, TRANSACTION_KEYS } from '@/api/queryKeys';
import { salesInvoicesService, customersService } from '@/api/services';
import { sumBy } from './utils';

/** Refreshes everything a sale / purchase / payment can change (stock, balances, dashboards...). */
export function useInvalidateTransactions() {
  const qc = useQueryClient();
  return useCallback(() => Promise.all(TRANSACTION_KEYS.map((queryKey) => qc.invalidateQueries({ queryKey }))), [qc]);
}

/** GET /sales-invoices?search=&status=&source=&customerId=&from=&to= */
export function useSalesInvoices(params) {
  return useQuery({
    queryKey: qk.salesInvoices.list(params),
    queryFn: () => salesInvoicesService.list(params),
    placeholderData: keepPreviousData,
  });
}

function summarizeInvoices(res) {
  const rows = res?.data ?? [];
  const active = rows.filter((r) => r.status !== 'cancelled');
  const overdue = active.filter((r) => r.status === 'overdue');
  return {
    count: rows.length,
    activeCount: active.length,
    total: sumBy(active, 'total'),
    paid: sumBy(active, 'paid'),
    remaining: sumBy(active, 'remaining'),
    overdueCount: overdue.length,
    overdueAmount: sumBy(overdue, 'remaining'),
  };
}

/** Totals of every invoice matching the current filters (for the KPI cards above the list). */
export function useSalesSummary(filters) {
  return useQuery({
    queryKey: qk.salesInvoices.list({ ...filters, pageSize: 'all', view: 'summary' }),
    queryFn: () => salesInvoicesService.list({ ...filters, pageSize: 'all' }),
    select: summarizeInvoices,
    placeholderData: keepPreviousData,
  });
}

export function useSalesInvoice(id) {
  return useQuery({
    queryKey: qk.salesInvoices.detail(id),
    queryFn: () => salesInvoicesService.get(id),
    enabled: id !== undefined && id !== null && id !== '',
  });
}

/** POST /sales-invoices { customerId, warehouseId, date, dueDate, items[], discount, notes, payment? } */
export function useCreateSalesInvoice() {
  const refresh = useInvalidateTransactions();
  return useMutation({
    mutationFn: (body) => salesInvoicesService.create(body),
    onSuccess: () => refresh(),
  });
}

/** POST /sales-invoices/:id/cancel { reason } - returns the stock, only when nothing was paid. */
export function useCancelSalesInvoice() {
  const refresh = useInvalidateTransactions();
  return useMutation({
    mutationFn: ({ id, reason }) => salesInvoicesService.cancel(id, reason),
    onSuccess: () => refresh(),
  });
}

/** Full customer record (address, tax number, balance) to enrich the printed invoice. */
export function useCustomerDetails(id, { enabled = true } = {}) {
  return useQuery({
    queryKey: qk.customers.detail(id),
    queryFn: () => customersService.get(id),
    enabled: enabled && !!id,
    retry: false,
    staleTime: 60_000,
  });
}

/** Prints once the document is ready when the page is opened with ?print=1 (e.g. "Save & print"). */
export function useAutoPrint(ready) {
  const [searchParams, setSearchParams] = useSearchParams();
  const wanted = searchParams.get('print') === '1';
  useEffect(() => {
    if (!wanted || !ready) return undefined;
    const timer = setTimeout(() => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete('print');
          return next;
        },
        { replace: true },
      );
      window.print();
    }, 500);
    return () => clearTimeout(timer);
  }, [wanted, ready, setSearchParams]);
}
