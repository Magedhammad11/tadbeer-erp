import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Search, X, ChevronDown, Check, CalendarDays } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toDateInput } from '@/lib/format';
import { Input, Select } from './Form';
import { Spinner } from './Misc';

/** Debounced search box: onChange fires 350ms after the user stops typing. */
export function SearchInput({ value = '', onChange, placeholder, className, delay = 350, autoFocus }) {
  const { t } = useTranslation();
  const [text, setText] = useState(value);
  const first = useRef(true);

  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return undefined;
    }
    const id = setTimeout(() => {
      if (text !== value) onChange?.(text);
    }, delay);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  return (
    <div className={cn('relative w-full sm:w-72', className)}>
      <Input
        startIcon={Search}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder ?? t('actions.search')}
        autoFocus={autoFocus}
        className="w-full"
      />
      {text && (
        <button
          type="button"
          onClick={() => {
            setText('');
            onChange?.('');
          }}
          className="absolute end-2 top-1/2 -translate-y-1/2 rounded p-1 text-subtle hover:text-fg"
          aria-label={t('actions.clearFilters')}
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}

/**
 * Searchable select.
 * options: [{ value, label, sublabel?, disabled? }]
 * <Combobox value={id} onChange={(value, option) => …} options={…} placeholder="…" />
 */
export function Combobox({
  value,
  onChange,
  options = [],
  placeholder,
  searchPlaceholder,
  emptyText,
  invalid,
  disabled,
  loading,
  clearable = false,
  className,
  renderOption,
  id,
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const ref = useRef(null);
  const listRef = useRef(null);

  const selected = options.find((o) => String(o.value) === String(value));
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => `${o.label} ${o.sublabel ?? ''} ${o.keywords ?? ''}`.toLowerCase().includes(q));
  }, [options, query]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  useEffect(() => setActive(0), [query, open]);

  const choose = (option) => {
    if (!option || option.disabled) return;
    onChange?.(option.value, option);
    setOpen(false);
    setQuery('');
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(filtered[active]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  return (
    <div ref={ref} className={cn('relative', className)}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'flex h-10 w-full items-center gap-2 rounded-lg border bg-surface ps-3 pe-2 text-sm transition-colors',
          'focus:outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 disabled:bg-surface-3 disabled:cursor-not-allowed',
          invalid ? 'border-red-400' : 'border-line-strong',
        )}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className={cn('flex-1 truncate text-start', !selected && 'text-subtle')}>{selected ? selected.label : placeholder ?? t('actions.select')}</span>
        {loading && <Spinner size={14} />}
        {clearable && selected && !disabled && (
          <span
            role="button"
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation();
              onChange?.(null, null);
            }}
            className="rounded p-0.5 text-subtle hover:text-fg"
          >
            <X size={14} />
          </span>
        )}
        <ChevronDown size={16} className="text-subtle" />
      </button>
      {open && (
        <div className="absolute z-40 mt-1.5 w-full min-w-64 overflow-hidden rounded-xl border border-line bg-surface shadow-pop animate-scale-in">
          <div className="border-b border-line p-2">
            <Input
              autoFocus
              size="sm"
              startIcon={Search}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={searchPlaceholder ?? t('actions.search')}
            />
          </div>
          <ul ref={listRef} role="listbox" className="max-h-64 overflow-y-auto p-1 scrollbar-thin">
            {filtered.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted">{emptyText ?? t('table.noResults')}</li>}
            {filtered.map((o, i) => {
              const isSelected = String(o.value) === String(value);
              return (
                <li
                  key={o.value}
                  data-index={i}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(o)}
                  className={cn(
                    'flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm',
                    i === active && 'bg-surface-3',
                    o.disabled && 'cursor-not-allowed opacity-50',
                  )}
                >
                  <div className="min-w-0 flex-1">
                    {renderOption ? (
                      renderOption(o)
                    ) : (
                      <>
                        <div className="truncate text-fg">{o.label}</div>
                        {o.sublabel && <div className="truncate text-xs text-muted">{o.sublabel}</div>}
                      </>
                    )}
                  </div>
                  {isSelected && <Check size={16} className="text-brand-600" />}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Returns { from, to } (yyyy-mm-dd) for a preset key. */
export function rangeFromPreset(preset) {
  const now = new Date();
  const d = (y, m, day) => toDateInput(new Date(y, m, day));
  const daysAgo = (n) => toDateInput(new Date(now.getTime() - n * 86400000));
  switch (preset) {
    case 'today':
      return { from: toDateInput(now), to: toDateInput(now) };
    case 'last7':
      return { from: daysAgo(6), to: toDateInput(now) };
    case 'last30':
      return { from: daysAgo(29), to: toDateInput(now) };
    case 'last90':
      return { from: daysAgo(89), to: toDateInput(now) };
    case 'thisMonth':
      return { from: d(now.getFullYear(), now.getMonth(), 1), to: toDateInput(now) };
    case 'lastMonth':
      return { from: d(now.getFullYear(), now.getMonth() - 1, 1), to: d(now.getFullYear(), now.getMonth(), 0) };
    case 'thisYear':
      return { from: d(now.getFullYear(), 0, 1), to: toDateInput(now) };
    case 'last12Months':
      return { from: d(now.getFullYear(), now.getMonth() - 11, 1), to: toDateInput(now) };
    default:
      return { from: '', to: '' };
  }
}

const PRESETS = ['today', 'last7', 'last30', 'thisMonth', 'lastMonth', 'last90', 'thisYear', 'last12Months'];

/**
 * Date range filter with presets.
 * value: { from, to, preset }  onChange(next)
 */
export function DateRangeFilter({ value = {}, onChange, presets = PRESETS, allowEmpty = true, className }) {
  const { t } = useTranslation();
  const preset = value.preset ?? (value.from || value.to ? 'custom' : '');
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <Select
        className="w-40"
        value={preset}
        onChange={(e) => {
          const p = e.target.value;
          if (p === 'custom') onChange({ ...value, preset: 'custom' });
          else onChange({ ...rangeFromPreset(p), preset: p });
        }}
      >
        {allowEmpty && <option value="">{t('labels.all')}</option>}
        {presets.map((p) => (
          <option key={p} value={p}>
            {t(`ranges.${p}`)}
          </option>
        ))}
        <option value="custom">{t('ranges.custom')}</option>
      </Select>
      {preset === 'custom' && (
        <div className="flex items-center gap-2">
          <Input type="date" startIcon={CalendarDays} value={value.from ?? ''} max={value.to || undefined} onChange={(e) => onChange({ ...value, from: e.target.value, preset: 'custom' })} className="w-44" />
          <span className="text-xs text-muted">{t('labels.to')}</span>
          <Input type="date" startIcon={CalendarDays} value={value.to ?? ''} min={value.from || undefined} onChange={(e) => onChange({ ...value, to: e.target.value, preset: 'custom' })} className="w-44" />
        </div>
      )}
    </div>
  );
}
