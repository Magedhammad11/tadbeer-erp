import { PieChart, Pie, Tooltip } from 'recharts';
import { cn } from '@/lib/utils';
import { formatCompact, formatMoney, formatPercent } from '@/lib/format';
import { ChartContainer } from './ChartContainer';
import { ChartTooltip, TOOLTIP_PROPS } from './ChartTooltip';
import { LegendList } from './ChartLegend';

/**
 * Donut with a centre label and a legend list (values + shares).
 *
 * <DonutChart data={[{ key, label, value, color }]} centerLabel="Total" valueFormatter={formatMoney} />
 *
 * - centerValue: text in the hole (defaults to the compact total).
 * - legendColumns: 1 | 2 (two columns from the sm breakpoint).
 * - layout: 'stack' (chart above legend) | 'side' (chart beside the legend from sm).
 */
export function DonutChart({
  data,
  centerLabel,
  centerValue,
  valueFormatter = formatMoney,
  legendValueFormatter,
  size = 200,
  legend = true,
  legendColumns = 1,
  layout = 'stack',
  className,
}) {
  const rows = data.filter((d) => Number(d.value) > 0);
  const total = rows.reduce((s, d) => s + Number(d.value), 0);
  const chartData = rows.map((d) => ({ ...d, fill: d.color }));
  const legendFormat = legendValueFormatter ?? ((v) => formatCompact(v));

  return (
    <div className={cn('flex flex-col gap-5', layout === 'side' && 'sm:flex-row sm:items-center', className)}>
      <div className={cn('relative mx-auto w-full shrink-0', layout === 'side' && 'sm:mx-0 sm:w-auto')} style={{ height: size, maxWidth: layout === 'side' ? size : undefined, minWidth: layout === 'side' ? size : undefined }}>
        <ChartContainer height={size}>
          <PieChart>
            <Tooltip
              {...TOOLTIP_PROPS}
              content={
                <ChartTooltip
                  hideLabel
                  valueFormatter={(value) => (
                    <>
                      {valueFormatter(value)}
                      <span className="ms-1.5 font-normal text-muted">({formatPercent(total ? (value / total) * 100 : 0)})</span>
                    </>
                  )}
                />
              }
            />
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="label"
              innerRadius="70%"
              outerRadius="96%"
              startAngle={90}
              endAngle={-270}
              cornerRadius={4}
              paddingAngle={0}
              stroke="var(--surface)"
              strokeWidth={2}
              isAnimationActive
            />
          </PieChart>
        </ChartContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
          {centerLabel ? <span className="text-xs text-muted">{centerLabel}</span> : null}
          <span className="num mt-0.5 text-lg font-bold leading-tight text-fg">{centerValue ?? formatCompact(total, { money: true })}</span>
        </div>
      </div>
      {legend ? <LegendList items={rows} total={total} valueFormatter={legendFormat} columns={legendColumns} className="min-w-0 flex-1" /> : null}
    </div>
  );
}
