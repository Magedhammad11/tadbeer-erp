import { cn } from '@/lib/utils';

export function Card({ className, children, padded = false, ...props }) {
  return (
    <div className={cn('card', padded && 'p-5', className)} {...props}>
      {children}
    </div>
  );
}

/** Card header with title, optional subtitle/icon and actions on the end side. */
export function CardHeader({ title, subtitle, icon: Icon, actions, className, children }) {
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-3 px-5 pt-4 pb-3', className)}>
      <div className="flex min-w-0 items-center gap-3">
        {Icon && (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300">
            <Icon size={18} />
          </span>
        )}
        <div className="min-w-0">
          {title && <h3 className="truncate text-base font-semibold text-fg">{title}</h3>}
          {subtitle && <p className="truncate text-xs text-muted">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
      {children}
    </div>
  );
}

export function CardBody({ className, children }) {
  return <div className={cn('px-5 pb-5', className)}>{children}</div>;
}

/** Label/value pair used on detail pages. */
export function DetailItem({ label, children, className }) {
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-sm font-medium text-fg">{children ?? '-'}</dd>
    </div>
  );
}
