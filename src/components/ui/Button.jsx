import { Link } from 'react-router';
import { LoaderCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

const VARIANTS = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 active:bg-brand-800 shadow-sm shadow-brand-600/20',
  secondary: 'bg-surface text-fg border border-line-strong hover:bg-surface-3 active:bg-surface-3',
  ghost: 'text-muted hover:bg-surface-3 hover:text-fg',
  soft: 'bg-brand-50 text-brand-700 hover:bg-brand-100 dark:bg-brand-500/10 dark:text-brand-300 dark:hover:bg-brand-500/20',
  danger: 'bg-red-600 text-white hover:bg-red-700 active:bg-red-800 shadow-sm shadow-red-600/20',
  'danger-soft': 'bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-500/10 dark:text-red-300 dark:hover:bg-red-500/20',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700 active:bg-emerald-800 shadow-sm shadow-emerald-600/20',
};

const SIZES = {
  xs: 'h-7 px-2.5 text-xs gap-1.5 rounded-md',
  sm: 'h-8 px-3 text-sm gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-lg',
  lg: 'h-12 px-5 text-base gap-2 rounded-xl',
  icon: 'h-9 w-9 rounded-lg',
  'icon-sm': 'h-8 w-8 rounded-lg',
};

export function buttonClasses({ variant = 'primary', size = 'md', className, block } = {}) {
  return cn(
    'inline-flex items-center justify-center font-medium whitespace-nowrap transition-colors select-none',
    'disabled:opacity-55 disabled:pointer-events-none',
    VARIANTS[variant],
    SIZES[size],
    block && 'w-full',
    className,
  );
}

/**
 * <Button variant="primary|secondary|ghost|soft|danger|danger-soft|success" size="xs|sm|md|lg|icon|icon-sm"
 *         icon={Plus} loading>Save</Button>
 */
export function Button({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  iconEnd: IconEnd,
  loading = false,
  block = false,
  className,
  children,
  type = 'button',
  disabled,
  ref,
  ...props
}) {
  const iconSize = size === 'lg' ? 20 : size === 'xs' ? 14 : 16;
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={buttonClasses({ variant, size, className, block })}
      {...props}
    >
      {loading ? <LoaderCircle size={iconSize} className="animate-spin" /> : Icon ? <Icon size={iconSize} /> : null}
      {children}
      {IconEnd && !loading ? <IconEnd size={iconSize} className="rtl:rotate-180" /> : null}
    </button>
  );
}

/** Same look as <Button> but navigates with React Router. */
export function LinkButton({ to, variant = 'primary', size = 'md', icon: Icon, block, className, children, ...props }) {
  const iconSize = size === 'lg' ? 20 : size === 'xs' ? 14 : 16;
  return (
    <Link to={to} className={buttonClasses({ variant, size, className, block })} {...props}>
      {Icon ? <Icon size={iconSize} /> : null}
      {children}
    </Link>
  );
}
