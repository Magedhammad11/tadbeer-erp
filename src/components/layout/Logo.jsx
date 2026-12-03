import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

/** Brand mark: stacked blocks forming a "T" (Tadbeer). */
export function LogoMark({ className, size = 36 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="tadbeer-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#608dfa" />
          <stop offset="1" stopColor="#1d39d8" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#tadbeer-g)" />
      <rect x="9" y="10" width="22" height="6" rx="2.5" fill="#fff" />
      <rect x="17" y="18" width="6" height="13" rx="2.5" fill="#fff" fillOpacity="0.92" />
      <circle cx="29" cy="27" r="3" fill="#7dd3fc" />
    </svg>
  );
}

export function Logo({ collapsed = false, light = false, className }) {
  const { t } = useTranslation();
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <LogoMark />
      {!collapsed && (
        <div className="leading-tight">
          <div className={cn('text-lg font-bold', light ? 'text-white' : 'text-fg')}>{t('app.name')}</div>
          <div className={cn('text-[11px] font-medium tracking-wide', light ? 'text-white/50' : 'text-muted')}>ERP SUITE</div>
        </div>
      )}
    </div>
  );
}
