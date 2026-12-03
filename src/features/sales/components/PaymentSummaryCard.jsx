import { useTranslation } from 'react-i18next';
import { Wallet, CalendarClock } from 'lucide-react';
import { Card, CardBody, CardHeader, Money } from '@/components/ui';
import { formatDate, formatPercent } from '@/lib/format';
import { cn } from '@/lib/utils';
import { daysSince } from '../utils';

/**
 * Side card on document pages: remaining balance, paid progress, due date and an optional action.
 * <PaymentSummaryCard total paid remaining dueDate overdue action={<Button/>} />
 */
export function PaymentSummaryCard({ total = 0, paid = 0, remaining = 0, dueDate, overdue = false, cancelled = false, action, title }) {
  const { t } = useTranslation('sales');
  const pct = total > 0 ? Math.min((paid / total) * 100, 100) : 0;
  const late = overdue ? daysSince(dueDate) : 0;

  return (
    <Card>
      <CardHeader icon={Wallet} title={title ?? t('payment.summaryTitle')} />
      <CardBody className="flex flex-col gap-4">
        <div>
          <p className="mb-1 text-xs text-muted">{cancelled ? t('payment.cancelledNote') : t('common:labels.remaining')}</p>
          <Money
            value={cancelled ? 0 : remaining}
            className={cn('text-3xl font-bold tracking-tight', cancelled ? 'text-subtle' : remaining > 0 ? (overdue ? 'text-red-600' : 'text-fg') : 'text-emerald-600')}
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="text-muted">{t('payment.collected')}</span>
            <span className="num font-semibold text-fg">{formatPercent(pct, { decimals: 0 })}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-surface-3">
            <div
              className={cn('h-full rounded-full transition-all', cancelled ? 'bg-line-strong' : pct >= 100 ? 'bg-emerald-500' : overdue ? 'bg-red-500' : 'bg-brand-500')}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-surface-2 px-3 py-2.5">
            <dt className="text-xs text-muted">{t('common:labels.total')}</dt>
            <dd className="mt-0.5">
              <Money value={total} className="text-sm font-semibold text-fg" />
            </dd>
          </div>
          <div className="rounded-xl bg-surface-2 px-3 py-2.5">
            <dt className="text-xs text-muted">{t('common:labels.paid')}</dt>
            <dd className="mt-0.5">
              <Money value={paid} className="text-sm font-semibold text-emerald-600" />
            </dd>
          </div>
        </dl>

        {dueDate && !cancelled && (
          <div className={cn('flex items-center gap-2 text-xs', overdue ? 'font-medium text-red-600' : 'text-muted')}>
            <CalendarClock size={14} className="shrink-0" />
            <span>
              {t('common:labels.dueDate')}: {formatDate(dueDate)}
              {overdue && late > 0 && <> · {t('payment.lateBy', { duration: t('plural.days', { count: late, n: late }) })}</>}
            </span>
          </div>
        )}

        {action}
      </CardBody>
    </Card>
  );
}
