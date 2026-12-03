import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

const TONES = {
  gray: 'bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-500/10 dark:text-slate-300 dark:ring-slate-500/20',
  brand: 'bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/25',
  success: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/25',
  warning: 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/25',
  danger: 'bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/25',
  info: 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/25',
  purple: 'bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-500/25',
};
const DOTS = {
  gray: 'bg-slate-400',
  brand: 'bg-brand-500',
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  danger: 'bg-red-500',
  info: 'bg-sky-500',
  purple: 'bg-violet-500',
};

export function Badge({ tone = 'gray', dot = false, className, children }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset',
        TONES[tone],
        className,
      )}
    >
      {dot && <span className={cn('h-1.5 w-1.5 rounded-full', DOTS[tone])} />}
      {children}
    </span>
  );
}

/** Status -> tone for every status used in the system. */
const STATUS_TONES = {
  // invoices / payments
  paid: 'success',
  partial: 'warning',
  unpaid: 'gray',
  overdue: 'danger',
  cancelled: 'gray',
  not_due: 'gray',
  // purchase orders
  draft: 'gray',
  ordered: 'info',
  received: 'success',
  // stock
  in: 'success',
  low: 'warning',
  out: 'danger',
  // employees / records
  active: 'success',
  inactive: 'gray',
  on_leave: 'warning',
  terminated: 'danger',
};

const STATUS_NAMESPACES = {
  invoice: 'invoiceStatus',
  po: 'poStatus',
  stock: 'stockStatus',
  employee: 'employeeStatus',
};

/**
 * <StatusBadge type="invoice|po|stock|employee" status="paid" />
 * type="active" renders active/inactive from a boolean.
 */
export function StatusBadge({ type = 'invoice', status, className }) {
  const { t } = useTranslation();
  if (type === 'active') {
    return (
      <Badge tone={status ? 'success' : 'gray'} dot className={className}>
        {t(status ? 'labels.active' : 'labels.inactive')}
      </Badge>
    );
  }
  return (
    <Badge tone={STATUS_TONES[status] ?? 'gray'} dot className={className}>
      {t(`${STATUS_NAMESPACES[type]}.${status}`, { defaultValue: status })}
    </Badge>
  );
}
