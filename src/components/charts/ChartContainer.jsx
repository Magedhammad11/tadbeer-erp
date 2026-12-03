import { ResponsiveContainer } from 'recharts';
import { cn } from '@/lib/utils';

/**
 * Fixed-height, full-width responsive box for a Recharts chart.
 * The box is always LTR so Recharts' text anchoring works; mirroring for Arabic is done
 * with the axis props from useChartAxes() (reversed X axis, Y axis on the right).
 *
 * <ChartContainer height={280}><AreaChart data={…}>…</AreaChart></ChartContainer>
 */
export function ChartContainer({ height = 280, className, children }) {
  return (
    <div dir="ltr" className={cn('w-full min-w-0 select-none [&_.recharts-surface]:outline-none', className)} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 320, height }}>
        {children}
      </ResponsiveContainer>
    </div>
  );
}
