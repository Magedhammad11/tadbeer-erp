import { useTranslation } from 'react-i18next';
import { FilePen, Send, PackageCheck, CircleX, Check, Route } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';

const ORDER = ['draft', 'ordered', 'received'];

/** Vertical stepper: Draft -> Ordered -> Received (or Cancelled). */
export function OrderProgressCard({ order }) {
  const { t } = useTranslation('purchases');
  const cancelled = order.status === 'cancelled';
  const current = ORDER.indexOf(order.status);

  const steps = [
    { key: 'draft', icon: FilePen, label: t('progress.created'), date: order.createdAt ?? order.date },
    { key: 'ordered', icon: Send, label: t('progress.ordered'), date: current >= 1 ? order.date : null, hint: current < 1 && !cancelled ? t('progress.orderedHint') : null },
    {
      key: 'received',
      icon: PackageCheck,
      label: t('progress.received'),
      date: order.receivedAt,
      hint: current < 2 && !cancelled ? t('progress.expected', { date: formatDate(order.expectedDate) }) : null,
    },
  ];

  return (
    <Card>
      <CardHeader icon={Route} title={t('progress.title')} />
      <CardBody>
        <ol className="relative flex flex-col gap-5">
          {steps.map((s, i) => {
            const done = !cancelled ? i <= current : i === 0;
            const active = !cancelled && i === current;
            const Icon = done && !active ? Check : s.icon;
            return (
              <li key={s.key} className="relative flex gap-3">
                {i < steps.length - 1 && <span className={cn('absolute start-4 top-9 h-[calc(100%-1rem)] w-0.5 -translate-x-1/2 rtl:translate-x-1/2', done && i < current ? 'bg-emerald-400' : 'bg-line')} aria-hidden="true" />}
                <span
                  className={cn(
                    'relative z-[1] flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2',
                    active ? 'border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300' : done ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-line-strong bg-surface text-subtle',
                  )}
                >
                  <Icon size={15} />
                </span>
                <div className="min-w-0 pt-1">
                  <div className={cn('text-sm font-medium', done ? 'text-fg' : 'text-muted')}>{s.label}</div>
                  {s.date && done ? <div className="text-xs text-muted">{formatDate(s.date, { withTime: true })}</div> : s.hint ? <div className="text-xs text-subtle">{s.hint}</div> : null}
                </div>
              </li>
            );
          })}
          {cancelled && (
            <li className="flex gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-red-500 bg-red-50 text-red-600 dark:bg-red-500/15">
                <CircleX size={15} />
              </span>
              <div className="min-w-0 pt-1">
                <div className="text-sm font-medium text-red-600">{t('progress.cancelled')}</div>
                {order.cancelReason && <div className="text-xs text-muted">{order.cancelReason}</div>}
              </div>
            </li>
          )}
        </ol>
      </CardBody>
    </Card>
  );
}
