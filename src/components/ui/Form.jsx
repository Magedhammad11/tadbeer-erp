import { useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

const fieldBase =
  'w-full bg-surface text-fg placeholder:text-subtle border border-line-strong rounded-lg text-sm transition-colors ' +
  'focus:outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 ' +
  'disabled:bg-surface-3 disabled:text-muted disabled:cursor-not-allowed';
const invalidCls = 'border-red-400 focus:border-red-500 focus:ring-red-500/15';

/**
 * Wraps a control with label / hint / error.
 * <FormField label="Name" required error={errors.name?.message}>{(id) => <Input id={id} />}</FormField>
 * children may also be a node (then pass htmlFor yourself).
 */
export function FormField({ label, required, hint, error, className, children, htmlFor, labelEnd }) {
  const autoId = useId();
  const id = htmlFor ?? autoId;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={id} className="text-sm font-medium text-fg">
            {label}
            {required && <span className="text-red-500 ms-0.5">*</span>}
          </label>
          {labelEnd}
        </div>
      )}
      {typeof children === 'function' ? children(id) : children}
      {error ? (
        <p className="text-xs text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

/**
 * Text input. Supports start/end icons or addons (e.g. currency).
 * Works with react-hook-form: <Input {...register('name')} invalid={!!errors.name} />
 */
export function Input({ className, invalid, startIcon: StartIcon, startAddon, endAddon, size = 'md', ref, ...props }) {
  const height = size === 'lg' ? 'h-12 text-base' : size === 'sm' ? 'h-8' : 'h-10';
  if (!StartIcon && !startAddon && !endAddon) {
    return <input ref={ref} className={cn(fieldBase, height, 'px-3', invalid && invalidCls, className)} aria-invalid={invalid || undefined} {...props} />;
  }
  return (
    <div className={cn('relative flex items-center', className)}>
      {StartIcon && <StartIcon size={16} className="pointer-events-none absolute start-3 text-subtle" />}
      {startAddon && <span className="pointer-events-none absolute start-3 text-sm text-muted">{startAddon}</span>}
      <input
        ref={ref}
        className={cn(fieldBase, height, 'px-3', (StartIcon || startAddon) && 'ps-9', endAddon && 'pe-12', invalid && invalidCls)}
        aria-invalid={invalid || undefined}
        {...props}
      />
      {endAddon && <span className="absolute end-3 text-xs font-medium text-muted">{endAddon}</span>}
    </div>
  );
}

export function Textarea({ className, invalid, rows = 3, ref, ...props }) {
  return <textarea ref={ref} rows={rows} className={cn(fieldBase, 'px-3 py-2 resize-y', invalid && invalidCls, className)} aria-invalid={invalid || undefined} {...props} />;
}

/**
 * Native select with consistent styling.
 * options: [{ value, label }]  or pass <option> children.
 */
export function Select({ className, invalid, options, placeholder, size = 'md', children, ref, ...props }) {
  const height = size === 'sm' ? 'h-8 text-xs' : 'h-10';
  return (
    <div className={cn('relative', className)}>
      <select
        ref={ref}
        className={cn(fieldBase, height, 'appearance-none ps-3 pe-9 cursor-pointer', invalid && invalidCls)}
        aria-invalid={invalid || undefined}
        {...props}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options
          ? options.map((o) => (
              <option key={o.value} value={o.value} disabled={o.disabled}>
                {o.label}
              </option>
            ))
          : children}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-subtle" />
    </div>
  );
}

export function Checkbox({ label, description, className, ref, ...props }) {
  const id = useId();
  return (
    <label htmlFor={props.id ?? id} className={cn('inline-flex items-start gap-2.5 cursor-pointer select-none', className)}>
      <input
        ref={ref}
        id={props.id ?? id}
        type="checkbox"
        className="mt-0.5 h-4 w-4 rounded border-line-strong text-brand-600 accent-brand-600 cursor-pointer"
        {...props}
      />
      {(label || description) && (
        <span className="flex flex-col">
          {label && <span className="text-sm text-fg">{label}</span>}
          {description && <span className="text-xs text-muted">{description}</span>}
        </span>
      )}
    </label>
  );
}

/** Toggle switch: <Switch checked={v} onChange={(checked) => ...} label="..." /> */
export function Switch({ checked, onChange, label, description, disabled, className }) {
  return (
    <label className={cn('inline-flex items-center gap-3 select-none', disabled ? 'opacity-60' : 'cursor-pointer', className)}>
      <button
        type="button"
        role="switch"
        aria-checked={!!checked}
        disabled={disabled}
        onClick={() => onChange?.(!checked)}
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors',
          checked ? 'bg-brand-600' : 'bg-line-strong',
        )}
      >
        <span
          className={cn(
            'inline-block h-5 w-5 rounded-full bg-white shadow transition-transform',
            checked ? 'translate-x-5.5 rtl:-translate-x-5.5' : 'translate-x-0.5 rtl:-translate-x-0.5',
          )}
        />
      </button>
      {(label || description) && (
        <span className="flex flex-col">
          {label && <span className="text-sm font-medium text-fg">{label}</span>}
          {description && <span className="text-xs text-muted">{description}</span>}
        </span>
      )}
    </label>
  );
}
