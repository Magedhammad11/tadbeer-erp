import { useTranslation } from 'react-i18next';
import { ChartColumn } from 'lucide-react';
import { Card, CardHeader, CardBody, EmptyState, Skeleton } from '@/components/ui';
import { cn } from '@/lib/utils';

const BAR_HEIGHTS = [45, 70, 55, 85, 60, 95, 50, 75, 65, 88, 58, 80];

/** Skeleton block that accepts an inline size. */
function Bone({ className, style }) {
  return <div className={cn('animate-pulse rounded-md bg-surface-3', className)} style={style} />;
}

/** Placeholder shaped like the chart that is loading. variant: area | bars | hbars | donut */
export function ChartSkeleton({ height = 280, variant = 'bars', className }) {
  if (variant === 'donut') {
    return (
      <div className={cn('flex flex-col items-center justify-center gap-5', className)} style={{ minHeight: height }}>
        <div className="relative h-40 w-40 animate-pulse rounded-full bg-surface-3">
          <div className="absolute inset-6 rounded-full bg-surface" />
        </div>
        <div className="w-full space-y-2.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-2.5">
              <Skeleton className="h-2.5 w-2.5 rounded-sm" />
              <Skeleton className={cn('h-3', i === 1 ? 'w-1/3' : 'w-1/2')} />
              <Skeleton className="ms-auto h-3 w-14" />
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (variant === 'hbars') {
    return (
      <div className={cn('flex flex-col justify-center gap-4', className)} style={{ height }}>
        {[90, 74, 60, 48, 34].map((w, i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="h-3 w-20 shrink-0" />
            <Bone className="h-3.5 rounded-e-md" style={{ width: `${w}%` }} />
          </div>
        ))}
      </div>
    );
  }
  if (variant === 'area') {
    return (
      <div className={cn('relative overflow-hidden rounded-lg', className)} style={{ height }}>
        <div className="absolute inset-0 flex flex-col justify-between py-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="border-t border-dashed border-line" />
          ))}
        </div>
        <svg viewBox="0 0 400 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full animate-pulse text-surface-3" aria-hidden="true">
          <path d="M0,70 C40,60 60,40 100,48 C140,56 160,30 200,34 C240,38 260,18 300,24 C340,30 360,14 400,10 L400,100 L0,100 Z" fill="currentColor" />
        </svg>
      </div>
    );
  }
  return (
    <div className={cn('flex items-end gap-2 sm:gap-3', className)} style={{ height }}>
      {BAR_HEIGHTS.map((h, i) => (
        <Bone key={i} className="flex-1 rounded-b-none rounded-t-md" style={{ height: `${h}%` }} />
      ))}
    </div>
  );
}

/**
 * Card shell for a chart: header (title / subtitle / icon / actions), optional legend row,
 * and loading / empty states sized like the chart so the layout does not jump.
 *
 * <ChartCard title="Revenue" subtitle="Last 12 months" icon={ChartArea} legend={<ChartLegend …/>}
 *            loading={isLoading} empty={!rows.length} height={300} skeleton="area">
 *   <AreaTrendChart … />
 * </ChartCard>
 */
export function ChartCard({
  title,
  subtitle,
  icon,
  actions,
  legend,
  footer,
  loading = false,
  empty = false,
  emptyTitle,
  emptyDescription,
  emptyIcon = ChartColumn,
  height = 280,
  skeleton = 'bars',
  className,
  bodyClassName,
  children,
}) {
  const { t } = useTranslation();
  return (
    <Card className={cn('flex min-w-0 flex-col', className)}>
      <CardHeader title={title} subtitle={subtitle} icon={icon} actions={actions} />
      {legend && !loading && !empty ? <div className="px-5 pb-3">{legend}</div> : null}
      <CardBody className={cn('min-w-0 flex-1', bodyClassName)}>
        {loading ? (
          <ChartSkeleton height={height} variant={skeleton} />
        ) : empty ? (
          <div className="flex items-center justify-center" style={{ minHeight: height }}>
            <EmptyState icon={emptyIcon} title={emptyTitle ?? t('table.noData')} description={emptyDescription} className="py-6" />
          </div>
        ) : (
          children
        )}
      </CardBody>
      {footer}
    </Card>
  );
}
