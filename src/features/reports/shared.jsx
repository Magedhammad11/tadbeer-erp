import { useCallback, useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Download, Printer, CircleExclamationPoint, ChevronDown } from 'lucide-react';
import { reportsService } from '@/api/services';
import { qk } from '@/api/queryKeys';
import { useSettings } from '@/hooks/useLookups';
import { Button, Card, Dropdown, DropdownItem, EmptyState, rangeFromPreset } from '@/components/ui';
import { periodToDate } from '@/components/charts';
import { cleanParams, cn, localizedName } from '@/lib/utils';
import { formatDate, formatPercent } from '@/lib/format';

/** Fetches one report: useReport('sales', { from, to, groupBy }). Keeps the old data while refetching. */
export function useReport(type, params) {
  const clean = cleanParams(params);
  return useQuery({
    queryKey: qk.reports.report(type, clean),
    queryFn: () => reportsService[type](clean),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

/** Date range state for <DateRangeFilter>, initialised from a preset key. */
export function useRangeState(preset) {
  return useState(() => ({ preset, ...rangeFromPreset(preset) }));
}

/** Day count between two yyyy-mm-dd dates (inclusive). */
export function rangeDays(from, to) {
  if (!from || !to) return 0;
  return Math.round((periodToDate(to) - periodToDate(from)) / 86400000) + 1;
}

/** "1 Oct 2026 – 30 Oct 2026" from a { from, to } range (yyyy-mm-dd). */
export function formatRange(range) {
  if (!range?.from && !range?.to) return '';
  const f = range.from ? formatDate(periodToDate(range.from)) : '…';
  const to = range.to ? formatDate(periodToDate(range.to)) : '…';
  return `${f} – ${to}`;
}

/** Print helper: renders "print mode" synchronously (e.g. all table rows), then opens the print dialog. */
export function usePrintMode() {
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    const done = () => setPrinting(false);
    window.addEventListener('afterprint', done);
    return () => window.removeEventListener('afterprint', done);
  }, []);
  const print = useCallback(() => {
    flushSync(() => setPrinting(true));
    window.print();
  }, []);
  return { printing, print };
}

/**
 * Client-side sorting + pagination for report tables (reports return full lists).
 * Spread the result into <DataTable>: rows, sort, onSortChange, meta, onPageChange, onPageSizeChange.
 * accessors: { [sortKey]: (row) => value } for computed / nested columns.
 * showAll (e.g. while printing) returns every row without pagination.
 */
export function useClientTable(rows, { pageSize = 10, sort = null, order = 'desc', accessors, showAll = false } = {}) {
  const [state, setState] = useState({ page: 1, pageSize, sort, order });

  const sorted = useMemo(() => {
    const list = rows ?? [];
    if (!state.sort) return list;
    const get = accessors?.[state.sort] ?? ((r) => r[state.sort]);
    const dir = state.order === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      const va = get(a);
      const vb = get(b);
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
      return String(va ?? '').localeCompare(String(vb ?? ''), undefined, { numeric: true }) * dir;
    });
  }, [rows, state.sort, state.order, accessors]);

  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / state.pageSize));
  const page = Math.min(state.page, totalPages);

  return {
    rows: showAll ? sorted : sorted.slice((page - 1) * state.pageSize, page * state.pageSize),
    allRows: sorted,
    sort: { sort: state.sort, order: state.order },
    onSortChange: (key) => setState((s) => ({ ...s, page: 1, sort: key, order: s.sort === key && s.order === 'desc' ? 'asc' : 'desc' })),
    meta: showAll ? undefined : { page, pageSize: state.pageSize, total, totalPages },
    onPageChange: (p) => setState((s) => ({ ...s, page: p })),
    onPageSizeChange: (size) => setState((s) => ({ ...s, page: 1, pageSize: size })),
    resetPage: () => setState((s) => (s.page === 1 ? s : { ...s, page: 1 })),
  };
}

/** Export button; with several datasets it becomes a menu. exports: [{ key, label, run }] */
export function ExportMenu({ exports = [], disabled }) {
  const { t } = useTranslation();
  if (exports.length === 0) return null;
  if (exports.length === 1) {
    return (
      <Button variant="secondary" icon={Download} onClick={exports[0].run} disabled={disabled}>
        {t('common:actions.exportCsv')}
      </Button>
    );
  }
  return (
    <Dropdown
      width="w-60"
      trigger={({ toggle }) => (
        <Button variant="secondary" icon={Download} iconEnd={ChevronDown} onClick={toggle} disabled={disabled}>
          {t('common:actions.exportCsv')}
        </Button>
      )}
    >
      {({ close }) =>
        exports.map((e) => (
          <DropdownItem
            key={e.key}
            icon={Download}
            onClick={() => {
              close();
              e.run();
            }}
          >
            {e.label}
          </DropdownItem>
        ))
      }
    </Dropdown>
  );
}

/** Header shown only on paper: company, report name, period, print date. */
function PrintHeader({ title, subtitle }) {
  const { t, i18n } = useTranslation('reports');
  const { data: settings } = useSettings();
  return (
    <div className="hidden border-b border-line pb-4 print:block">
      <div className="text-sm text-muted">{localizedName(settings?.company, i18n.language)}</div>
      <h2 className="mt-1 text-xl font-bold text-fg">{title}</h2>
      <div className="mt-1 flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted">
        {subtitle ? <span>{subtitle}</span> : null}
        <span>{t('common.generatedAt', { date: formatDate(new Date(), { withTime: true }) })}</span>
      </div>
    </div>
  );
}

/**
 * Layout of every report tab: a toolbar (filters + Export + Print, hidden on paper)
 * and the printable report body wrapped in `.print-area`.
 */
export function ReportFrame({ title, subtitle, filters, exports, onPrint, busy, error, onRetry, children }) {
  const { t } = useTranslation('reports');
  return (
    <div className="space-y-6">
      <Card className="no-print">
        <div className="flex flex-col gap-3 p-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">{filters}</div>
          <div className="flex flex-wrap items-center gap-2">
            {subtitle ? <span className="hidden max-w-80 truncate text-xs text-muted 2xl:inline">{subtitle}</span> : null}
            <ExportMenu exports={exports} disabled={busy} />
            <Button variant="secondary" icon={Printer} onClick={onPrint} disabled={busy}>
              {t('common:actions.print')}
            </Button>
          </div>
        </div>
      </Card>
      {error ? (
        <Card>
          <EmptyState
            icon={CircleExclamationPoint}
            title={t('common.loadFailed')}
            description={error.message}
            action={
              onRetry ? (
                <Button variant="secondary" size="sm" onClick={onRetry}>
                  {t('common:actions.retry')}
                </Button>
              ) : null
            }
          />
        </Card>
      ) : (
        <div className="print-area space-y-6">
          <PrintHeader title={title} subtitle={subtitle} />
          {children}
        </div>
      )}
    </div>
  );
}

/** Responsive grid for summary StatCards. */
export function SummaryGrid({ className, children }) {
  return <div className={cn('grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4', className)}>{children}</div>;
}

/** Inline share meter for table cells. */
export function ShareCell({ value, total, color }) {
  const share = total ? (value / total) * 100 : 0;
  return (
    <div className="flex min-w-28 items-center justify-end gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-surface-3">
        <div className="h-full rounded-full" style={{ width: `${Math.min(share, 100)}%`, backgroundColor: color }} />
      </div>
      <span className="w-12 text-end text-xs text-muted"><span className="num">{formatPercent(share)}</span></span>
    </div>
  );
}

/** "yyyy-mm-dd" CSV-friendly date of an ISO timestamp. */
export const csvDate = (value) => (value ? String(value).slice(0, 10) : '');

/** File name suffix for exports: "2026-10-21_2026-11-19". */
export const rangeSuffix = (range) => [range?.from, range?.to].filter(Boolean).join('_');
