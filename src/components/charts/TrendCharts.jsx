import { useId } from 'react';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, LabelList } from 'recharts';
import { formatCompact, formatMoney } from '@/lib/format';
import { ChartContainer } from './ChartContainer';
import { useIsNarrow } from './palette';
import { ChartTooltip, TOOLTIP_PROPS } from './ChartTooltip';
import { GRID_PROPS, LINE_CURSOR, BAR_CURSOR, AXIS_TICK, compactTick, periodTick, periodLabel, truncateLabel, useChartAxes } from './chartTheme';

const safeId = (id) => String(id).replace(/[^a-zA-Z0-9_-]/g, '');

/**
 * Area chart over time (one or more overlapping series, not stacked).
 * series: [{ key, label, color }]
 *
 * <AreaTrendChart data={rows} xKey="month" series={[{ key: 'revenue', label, color }]} />
 */
export function AreaTrendChart({
  data,
  xKey = 'period',
  series,
  height = 300,
  xTickFormatter = periodTick,
  yTickFormatter = compactTick,
  valueFormatter = formatMoney,
  labelFormatter = periodLabel,
  tooltipFooter,
}) {
  const ax = useChartAxes();
  const uid = safeId(useId());
  return (
    <ChartContainer height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 4 }}>
        <defs>
          {series.map((s) => (
            <linearGradient key={s.key} id={`${uid}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity={0.22} />
              <stop offset="100%" stopColor={s.color} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid {...GRID_PROPS} />
        <XAxis dataKey={xKey} {...ax.x} tickFormatter={xTickFormatter} />
        <YAxis {...ax.y} tickFormatter={yTickFormatter} />
        <Tooltip {...TOOLTIP_PROPS} cursor={LINE_CURSOR} content={<ChartTooltip labelFormatter={labelFormatter} valueFormatter={valueFormatter} footer={tooltipFooter} />} />
        {series.map((s) => (
          <Area
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.label}
            stroke={s.color}
            strokeWidth={2}
            fill={`url(#${uid}-${s.key})`}
            dot={false}
            activeDot={{ r: 4.5, strokeWidth: 2, stroke: 'var(--surface)', fill: s.color }}
          />
        ))}
      </AreaChart>
    </ChartContainer>
  );
}

/**
 * Vertical bars over time or categories (grouped, or stacked with `stacked`).
 * series: [{ key, label, color }]
 */
export function BarSeriesChart({
  data,
  xKey = 'period',
  series,
  height = 300,
  stacked = false,
  xTickFormatter = periodTick,
  yTickFormatter = compactTick,
  valueFormatter = formatMoney,
  labelFormatter = periodLabel,
  tooltipFooter,
  maxBarSize = 28,
}) {
  const ax = useChartAxes();
  const hasNegative = data.some((row) => series.some((s) => Number(row[s.key]) < 0));
  return (
    <ChartContainer height={height}>
      <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 4 }} barGap={3} barCategoryGap="22%">
        <CartesianGrid {...GRID_PROPS} />
        <XAxis dataKey={xKey} {...ax.x} tickFormatter={xTickFormatter} />
        <YAxis {...ax.y} tickFormatter={yTickFormatter} />
        <Tooltip {...TOOLTIP_PROPS} cursor={BAR_CURSOR} content={<ChartTooltip labelFormatter={labelFormatter} valueFormatter={valueFormatter} footer={tooltipFooter} />} />
        {hasNegative ? <ReferenceLine y={0} stroke="var(--line-strong)" /> : null}
        {series.map((s, i) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            name={s.label}
            fill={s.color}
            stackId={stacked ? 'stack' : undefined}
            radius={!stacked || i === series.length - 1 ? [4, 4, 0, 0] : 0}
            maxBarSize={maxBarSize}
            stroke={stacked ? 'var(--surface)' : undefined}
            strokeWidth={stacked ? 1 : 0}
          />
        ))}
      </BarChart>
    </ChartContainer>
  );
}

/**
 * Horizontal bars for ranked categories (top products, categories...).
 * data: [{ key, label, value, ...extra }]. The value is printed at the end of each bar.
 */
export function HBarChart({
  data,
  color,
  height,
  valueFormatter = formatMoney,
  labelFormatter = (label) => label,
  barLabelFormatter = (v) => formatCompact(v),
  tooltipFooter,
  labelWidth = 116,
  maxLabelLength = 18,
  seriesLabel,
}) {
  const ax = useChartAxes();
  const narrow = useIsNarrow();
  const h = height ?? Math.max(160, data.length * 44 + 16);
  const labelW = narrow ? Math.min(labelWidth, 92) : labelWidth;
  const labelMax = narrow ? Math.min(maxLabelLength, 12) : maxLabelLength;
  return (
    <ChartContainer height={h}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: ax.isRtl ? 8 : 52, bottom: 0, left: ax.isRtl ? 52 : 8 }} barCategoryGap="28%">
        <XAxis {...ax.valueX} hide domain={[0, 'dataMax']} />
        <YAxis dataKey="label" {...ax.categoryY} width={labelW} tick={{ ...AXIS_TICK, fill: 'var(--fg)', fontSize: 12 }} tickFormatter={truncateLabel(labelMax)} interval={0} />
        <Tooltip {...TOOLTIP_PROPS} cursor={BAR_CURSOR} content={<ChartTooltip labelFormatter={labelFormatter} valueFormatter={valueFormatter} footer={tooltipFooter} />} />
        <Bar dataKey="value" name={seriesLabel} fill={color} radius={[0, 4, 4, 0]} maxBarSize={18} background={{ fill: 'var(--surface-3)', radius: 4 }}>
          <LabelList dataKey="value" position="right" offset={8} formatter={barLabelFormatter} style={{ fill: 'var(--fg-muted)', fontSize: 11, fontWeight: 600 }} />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}

/** Tiny trend line for KPI cards (no axes, no tooltip). */
export function Sparkline({ data, dataKey = 'value', color, height = 40 }) {
  const ax = useChartAxes();
  const uid = safeId(useId());
  return (
    <ChartContainer height={height}>
      <AreaChart data={data} margin={{ top: 2, right: 0, bottom: 2, left: 0 }}>
        <defs>
          <linearGradient id={`${uid}-spark`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.25} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <XAxis hide reversed={ax.isRtl} />
        <YAxis hide domain={['dataMin', 'dataMax']} />
        <Area type="monotone" dataKey={dataKey} stroke={color} strokeWidth={2} fill={`url(#${uid}-spark)`} dot={false} isAnimationActive={false} />
      </AreaChart>
    </ChartContainer>
  );
}
