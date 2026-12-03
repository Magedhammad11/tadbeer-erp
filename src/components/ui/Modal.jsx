import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, TriangleExclamationPoint, Trash } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { Button } from './Button';

const SIZES = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  '2xl': 'max-w-6xl',
};

/**
 * Accessible modal dialog rendered in a portal.
 * Closes on Escape and on overlay click (unless dismissible=false).
 */
export function Modal({ open, onClose, title, description, size = 'md', footer, children, dismissible = true, className, bodyClassName, icon: Icon }) {
  const { t } = useTranslation();
  const titleId = useId();
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    const onKey = (e) => {
      if (e.key === 'Escape' && dismissible) {
        e.stopPropagation();
        onClose?.();
      }
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // focus the first focusable element inside the dialog
    requestAnimationFrame(() => {
      const el = panelRef.current?.querySelector('[data-autofocus], input:not([type=hidden]), select, textarea, button:not([data-close])');
      el?.focus();
    });
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [open, dismissible, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px] animate-fade-in" onClick={() => dismissible && onClose?.()} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className={cn(
          'relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-surface shadow-pop animate-scale-in sm:rounded-2xl',
          SIZES[size],
          className,
        )}
      >
        {(title || dismissible) && (
          <div className="flex items-start gap-3 border-b border-line px-5 py-4">
            {Icon && (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300">
                <Icon size={20} />
              </span>
            )}
            <div className="min-w-0 flex-1">
              {title && (
                <h2 id={titleId} className="text-lg font-semibold text-fg">
                  {title}
                </h2>
              )}
              {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
            </div>
            {dismissible && (
              <button
                type="button"
                data-close
                onClick={onClose}
                className="rounded-lg p-1.5 text-subtle hover:bg-surface-3 hover:text-fg"
                aria-label={t('actions.close')}
              >
                <X size={18} />
              </button>
            )}
          </div>
        )}
        <div className={cn('flex-1 overflow-y-auto px-5 py-4 scrollbar-thin', bodyClassName)}>{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface-2 px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/**
 * Confirmation dialog for destructive or important actions.
 * <ConfirmDialog open onClose onConfirm title message tone="danger" loading icon={Ban} />
 */
export function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel, tone = 'danger', loading = false, icon, children }) {
  const { t } = useTranslation();
  const Icon = icon ?? (tone === 'danger' ? Trash : TriangleExclamationPoint);
  return (
    <Modal open={open} onClose={loading ? undefined : onClose} size="sm" dismissible={!loading}>
      <div className="flex flex-col items-center gap-3 py-2 text-center">
        <span
          className={cn(
            'flex h-12 w-12 items-center justify-center rounded-full',
            tone === 'danger' ? 'bg-red-50 text-red-600 dark:bg-red-500/10' : 'bg-amber-50 text-amber-600 dark:bg-amber-500/10',
          )}
        >
          <Icon size={22} />
        </span>
        <h2 className="text-lg font-semibold text-fg">{title ?? t('confirm.deleteTitle')}</h2>
        {message && <p className="text-sm text-muted">{message}</p>}
        {children}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          {t('actions.cancel')}
        </Button>
        <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
          {confirmLabel ?? (tone === 'danger' ? t('actions.delete') : t('actions.confirm'))}
        </Button>
      </div>
    </Modal>
  );
}
