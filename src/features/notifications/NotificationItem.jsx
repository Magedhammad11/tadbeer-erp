import { useTranslation } from 'react-i18next';
import { PackageX, ClockExclamationPoint, PackageCheck, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatMoney, formatRelative } from '@/lib/format';

const META = {
  low_stock: { icon: PackageX, cls: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300' },
  invoice_overdue: { icon: ClockExclamationPoint, cls: 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300' },
  purchase_received: { icon: PackageCheck, cls: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300' },
  system: { icon: Sparkles, cls: 'bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300' },
};

/** Builds the translated message for a notification ({ type, params }). */
export function useNotificationText() {
  const { t, i18n } = useTranslation('notifications');
  return (n) => {
    const p = { ...n.params };
    if (i18n.language === 'en' && p.productEn) p.product = p.productEn;
    if (p.amount !== undefined) p.amount = formatMoney(p.amount);
    return t(`messages.${n.type}`, p);
  };
}

export function NotificationItem({ notification, onClick, compact = false }) {
  const { t } = useTranslation('notifications');
  const text = useNotificationText();
  const meta = META[notification.type] ?? META.system;
  const Icon = meta.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex w-full items-start gap-3 rounded-xl text-start transition-colors hover:bg-surface-3',
        compact ? 'p-2.5' : 'p-4',
        !notification.read && 'bg-brand-50/50 dark:bg-brand-500/5',
      )}
    >
      <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', meta.cls)}>
        <Icon size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="text-xs font-semibold text-fg">{t(`types.${notification.type}`)}</span>
          {!notification.read && <span className="h-2 w-2 rounded-full bg-brand-600" />}
        </span>
        <span className="mt-0.5 block text-sm leading-relaxed text-muted">{text(notification)}</span>
        <span className="mt-1 block text-[11px] text-subtle">{formatRelative(notification.createdAt)}</span>
      </span>
    </button>
  );
}
