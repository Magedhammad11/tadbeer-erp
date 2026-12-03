import { useTranslation } from 'react-i18next';
import { ArrowDown, ArrowUp, ChevronsUpDown, ChevronLeft, ChevronRight, CircleExclamationPoint } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatNumber } from '@/lib/format';
import { Skeleton, EmptyState } from './Misc';
import { Button } from './Button';

const alignCls = { start: 'text-start', end: 'text-end', center: 'text-center' };

/**
 * Reusable data table with sorting, loading skeleton, empty/error states and pagination.
 *
 * columns: [{ key, header, cell?: (row) => node, sortable?, sortKey?, align?: 'start'|'end'|'center', className?, width? }]
 * sort:    { sort, order } (server-side) + onSortChange(sortKey)
 * meta:    { page, pageSize, total, totalPages } + onPageChange(page) + onPageSizeChange(size)
 */
export function DataTable({
  columns,
  rows = [],
  loading = false,
  error = null,
  onRetry,
  sort,
  onSortChange,
  rowKey = (row) => row.id,
  onRowClick,
  emptyState,
  meta,
  onPageChange,
  onPageSizeChange,
  footer,
  className,
  dense = false,
  skeletonRows = 8,
}) {
  const { t } = useTranslation();
  const cellPad = dense ? 'px-4 py-2.5' : 'px-4 py-3.5';

  return (
    <div className={cn('flex flex-col', className)}>
      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full min-w-max text-sm">
          <thead>
            <tr className="border-y border-line bg-surface-2">
              {columns.map((col) => {
                const key = col.sortKey ?? col.key;
                const active = sort?.sort === key;
                const SortIcon = active ? (sort.order === 'asc' ? ArrowUp : ArrowDown) : ChevronsUpDown;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    style={col.width ? { width: col.width } : undefined}
                    className={cn('px-4 py-3 text-xs font-semibold text-muted whitespace-nowrap', alignCls[col.align ?? 'start'], col.headerClassName)}
                  >
                    {col.sortable && onSortChange ? (
                      <button
                        type="button"
                        onClick={() => onSortChange(key)}
                        className={cn('inline-flex items-center gap-1 hover:text-fg', active && 'text-fg')}
                      >
                        {col.header}
                        <SortIcon size={13} className={active ? 'text-brand-600' : 'text-subtle'} />
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {loading &&
              Array.from({ length: skeletonRows }).map((_, i) => (
                <tr key={`sk-${i}`}>
                  {columns.map((col) => (
                    <td key={col.key} className={cellPad}>
                      <Skeleton className={cn('h-4', i % 2 ? 'w-3/4' : 'w-1/2')} />
                    </td>
                  ))}
                </tr>
              ))}
            {!loading &&
              !error &&
              rows.map((row) => (
                <tr
                  key={rowKey(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn('transition-colors hover:bg-surface-2', onRowClick && 'cursor-pointer')}
                >
                  {columns.map((col) => (
                    <td key={col.key} className={cn(cellPad, 'text-fg', alignCls[col.align ?? 'start'], col.className)}>
                      {col.cell ? col.cell(row) : row[col.key] ?? '-'}
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
        {!loading && error && (
          <EmptyState
            icon={CircleExclamationPoint}
            title={t('errors:pages.loadFailed')}
            description={error.message}
            action={
              onRetry && (
                <Button variant="secondary" size="sm" onClick={onRetry}>
                  {t('actions.retry')}
                </Button>
              )
            }
          />
        )}
        {!loading && !error && rows.length === 0 && (emptyState ?? <EmptyState title={t('table.noResults')} description={t('table.noResultsHint')} />)}
      </div>
      {meta && meta.total > 0 && <Pagination meta={meta} onPageChange={onPageChange} onPageSizeChange={onPageSizeChange} />}
      {footer}
    </div>
  );
}

function pageWindow(page, totalPages) {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const pages = new Set([1, totalPages, page, page - 1, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((p) => pages.add(p));
  if (page >= totalPages - 2) [totalPages - 1, totalPages - 2, totalPages - 3].forEach((p) => pages.add(p));
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const result = [];
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1] > 1) result.push('…');
    result.push(p);
  });
  return result;
}

export function Pagination({ meta, onPageChange, onPageSizeChange, pageSizes = [10, 20, 50, 100] }) {
  const { t } = useTranslation();
  const { page, pageSize, total, totalPages } = meta;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
      <div className="flex items-center gap-3 text-xs text-muted">
        <span>{t('table.showing', { from: formatNumber(from), to: formatNumber(to), total: formatNumber(total) })}</span>
        {onPageSizeChange && (
          <label className="hidden items-center gap-1.5 sm:flex">
            <span>{t('table.rowsPerPage')}</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="h-7 rounded-md border border-line-strong bg-surface px-1.5 text-xs text-fg"
            >
              {pageSizes.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {totalPages > 1 && (
        <nav className="flex items-center gap-1" aria-label="pagination">
          <PageBtn disabled={page <= 1} onClick={() => onPageChange?.(page - 1)} label={t('table.previous')}>
            <ChevronLeft size={16} className="rtl:rotate-180" />
          </PageBtn>
          {pageWindow(page, totalPages).map((p, i) =>
            p === '…' ? (
              <span key={`e${i}`} className="px-1 text-xs text-subtle">
                …
              </span>
            ) : (
              <PageBtn key={p} active={p === page} onClick={() => onPageChange?.(p)}>
                {formatNumber(p)}
              </PageBtn>
            ),
          )}
          <PageBtn disabled={page >= totalPages} onClick={() => onPageChange?.(page + 1)} label={t('table.next')}>
            <ChevronRight size={16} className="rtl:rotate-180" />
          </PageBtn>
        </nav>
      )}
    </div>
  );
}

function PageBtn({ children, active, disabled, onClick, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-medium transition-colors',
        active ? 'bg-brand-600 text-white' : 'text-muted hover:bg-surface-3 hover:text-fg',
        disabled && 'pointer-events-none opacity-40',
      )}
    >
      {children}
    </button>
  );
}
