import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Banknote, CreditCard, Landmark, Smartphone, ScrollText, ArrowDownLeft, ArrowUpRight, ShoppingCart, Truck } from 'lucide-react';
import { PERMISSIONS as P } from '@/config/permissions';
import { useAuth } from '@/contexts/AuthContext';
import { Badge, Money } from '@/components/ui';
import { cn, localizedName } from '@/lib/utils';

export const METHOD_ICONS = {
  cash: Banknote,
  card: CreditCard,
  bank_transfer: Landmark,
  wallet: Smartphone,
  cheque: ScrollText,
};

/** Payment method label with its icon. */
export function PaymentMethod({ method, className }) {
  const { t } = useTranslation();
  const Icon = METHOD_ICONS[method] ?? Banknote;
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap', className)}>
      <Icon size={15} className="shrink-0 text-subtle" />
      {t(`common:paymentMethods.${method}`, { defaultValue: method })}
    </span>
  );
}

/** Receipt (money in) / disbursement (money out). */
export function PaymentTypeBadge({ type }) {
  const { t } = useTranslation();
  const receipt = type === 'receipt';
  const Icon = receipt ? ArrowDownLeft : ArrowUpRight;
  return (
    <Badge tone={receipt ? 'success' : 'danger'}>
      <Icon size={12} />
      {t(`common:paymentTypes.${type}`, { defaultValue: type })}
    </Badge>
  );
}

/** Sales invoice / purchase bill. */
export function InvoiceTypeBadge({ type }) {
  const { t } = useTranslation('finance');
  const sale = type === 'sale';
  const Icon = sale ? ShoppingCart : Truck;
  return (
    <Badge tone={sale ? 'brand' : 'purple'}>
      <Icon size={12} />
      {t(`invoices.typeBadge.${sale ? 'sale' : 'purchase'}`)}
    </Badge>
  );
}

/** Route of the document behind an invoice ('sale' -> sales invoice, 'purchase' -> purchase order). */
export function invoicePath(type, id) {
  return type === 'purchase' ? `/purchases/orders/${id}` : `/sales/invoices/${id}`;
}

/** (type) => whether the current user may open that kind of document. */
export function useCanOpenInvoice() {
  const { can } = useAuth();
  return (type) => can(type === 'purchase' ? P.PURCHASES_VIEW : P.SALES_VIEW);
}

/** Invoice number linking to its document when the user may open it. */
export function InvoiceLink({ type, id, number, className }) {
  const canOpen = useCanOpenInvoice();
  if (!number) return <span className="text-subtle">-</span>;
  if (!id || !canOpen(type)) return <span className={cn('num font-medium text-fg', className)}>{number}</span>;
  return (
    <Link
      to={invoicePath(type, id)}
      onClick={(e) => e.stopPropagation()}
      className={cn('num font-medium text-brand-600 hover:underline dark:text-brand-400', className)}
    >
      {number}
    </Link>
  );
}

/** Customer / supplier name linking to the account page when allowed. */
export function PartyLink({ partyType, party, className }) {
  const { i18n } = useTranslation();
  const { can } = useAuth();
  if (!party) return <span className="text-subtle">-</span>;
  const isCustomer = partyType === 'customer';
  const name = localizedName(party, i18n.language);
  if (!can(isCustomer ? P.CUSTOMERS_VIEW : P.SUPPLIERS_VIEW)) {
    return <span className={cn('font-medium text-fg', className)}>{name}</span>;
  }
  return (
    <Link
      to={`/partners/${isCustomer ? 'customers' : 'suppliers'}/${party.id}`}
      onClick={(e) => e.stopPropagation()}
      className={cn('font-medium text-fg hover:text-brand-600 hover:underline', className)}
    >
      {name}
    </Link>
  );
}

/** Payment amount: green for receipts (money in), red for disbursements (money out). */
export function PaymentAmount({ type, value, className }) {
  const inflow = type === 'receipt';
  const Icon = inflow ? ArrowDownLeft : ArrowUpRight;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 font-semibold',
        inflow ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400',
        className,
      )}
    >
      <Icon size={14} className="shrink-0" />
      <Money value={value} />
    </span>
  );
}
