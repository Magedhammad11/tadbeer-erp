import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { qk } from '@/api/queryKeys';
import { customersService, suppliersService, salesInvoicesService, purchaseOrdersService } from '@/api/services';
import { createCrudHooks } from '@/hooks/createCrudHooks';

/** Partner names appear on invoices, payments, reports and the dashboard, so refresh those too. */
export const customerHooks = createCrudHooks(qk.customers, customersService, {
  invalidate: [qk.salesInvoices.all, qk.invoices.all, qk.payments.all, qk.dashboard.all, qk.reports.all],
});

export const supplierHooks = createCrudHooks(qk.suppliers, suppliersService, {
  invalidate: [qk.purchaseOrders.all, qk.invoices.all, qk.payments.all, qk.dashboard.all, qk.reports.all],
});

const STATEMENT = {
  customer: { key: qk.customers.statement, fetch: customersService.statement },
  supplier: { key: qk.suppliers.statement, fetch: suppliersService.statement },
};

/**
 * GET /customers/:id/statement | /suppliers/:id/statement
 * -> { entries: [{ date, kind: 'invoice'|'payment', reference, refId, debit, credit, balance, status?, method?, invoiceNumber? }], totals }
 * Entries come newest first; `balance` is the running balance after each entry.
 */
export function usePartyStatement(kind, id) {
  const { key, fetch } = STATEMENT[kind];
  return useQuery({
    queryKey: key(id),
    queryFn: () => fetch(id),
    enabled: id !== undefined && id !== null && id !== '',
  });
}

/** Sales invoices of one customer (paginated). */
export function useCustomerInvoices(params, options = {}) {
  return useQuery({
    queryKey: qk.salesInvoices.list(params),
    queryFn: () => salesInvoicesService.list(params),
    placeholderData: keepPreviousData,
    ...options,
  });
}

/** Purchase orders of one supplier (paginated). */
export function useSupplierOrders(params, options = {}) {
  return useQuery({
    queryKey: qk.purchaseOrders.list(params),
    queryFn: () => purchaseOrdersService.list(params),
    placeholderData: keepPreviousData,
    ...options,
  });
}

/** Overview numbers for the list pages (all rows, cached briefly). */
export const ALL_ROWS = { pageSize: 'all' };

/**
 * Opens a create dialog when the URL has ?new=1 (quick-create from the top bar),
 * then removes the flag so a reload or "back" does not open it again.
 */
export function useQuickCreateParam(onOpen, param = 'new') {
  const [searchParams, setSearchParams] = useSearchParams();
  const flagged = searchParams.get(param) === '1';
  const callback = useRef(onOpen);

  useEffect(() => {
    callback.current = onOpen;
  });

  useEffect(() => {
    if (!flagged) return;
    callback.current?.();
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete(param);
        return next;
      },
      { replace: true },
    );
  }, [flagged, param, setSearchParams]);
}

/** Active tab kept in the URL (?tab=) so "back" from an invoice returns to the same tab. */
export function useTabParam(tabs, fallback) {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('tab');
  const value = tabs.includes(requested) ? requested : fallback;
  const setValue = (tab) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (tab === fallback) next.delete('tab');
        else next.set('tab', tab);
        return next;
      },
      { replace: true },
    );
  return [value, setValue];
}
