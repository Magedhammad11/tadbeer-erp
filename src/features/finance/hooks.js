import { qk } from '@/api/queryKeys';
import { invoicesService, paymentsService } from '@/api/services';
import { createCrudHooks } from '@/hooks/createCrudHooks';

/**
 * GET /invoices  -> unified sales invoices + received purchase orders.
 * Rows: { key, id, type: 'sale'|'purchase', number, partyType, party, date, dueDate, total, paid, remaining, status }
 * meta.summary: { receivable, payable, overdueCount }
 */
export const invoiceHooks = createCrudHooks(qk.invoices, invoicesService);

/**
 * GET /payments  -> { data: payment[], meta: { ..., summary: { received, paid } } }
 * GET /payments/:id -> payment with party + createdByUser
 */
export const paymentHooks = createCrudHooks(qk.payments, paymentsService);

export const PAYMENT_METHODS = ['cash', 'bank_transfer', 'card', 'wallet', 'cheque'];
export const INVOICE_STATUSES = ['unpaid', 'partial', 'overdue', 'paid', 'cancelled'];
