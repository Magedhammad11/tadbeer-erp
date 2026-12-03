import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';

/**
 * Lightweight dropdown/popover. The panel is rendered in a portal with fixed positioning,
 * so it is never clipped by scrollable containers (e.g. row menus inside a DataTable).
 * It flips above the trigger when there is no room below, and respects RTL.
 *
 * <Dropdown trigger={({ open, toggle }) => <button onClick={toggle}>…</button>} align="end" width="w-56">
 *   {({ close }) => <DropdownItem onClick={() => { …; close(); }}>Edit</DropdownItem>}
 * </Dropdown>
 */
export function Dropdown({ trigger, children, align = 'end', width = 'w-56', className, panelClassName }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);

  const place = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rtl = document.documentElement.dir === 'rtl';
    // "end" means the panel's end edge lines up with the trigger's end edge (right in LTR, left in RTL)
    const anchorRight = (align === 'end') !== rtl;
    const style = { top: rect.bottom + 8 };
    if (anchorRight) style.right = Math.max(window.innerWidth - rect.right, 8);
    else style.left = Math.max(rect.left, 8);
    setPos({ style, rect });
  }, [align]);

  useLayoutEffect(() => {
    if (open) place();
    else setPos(null);
  }, [open, place]);

  // Flip above the trigger when the panel would overflow the bottom of the viewport.
  useLayoutEffect(() => {
    if (!open || !pos || !panelRef.current) return;
    const height = panelRef.current.offsetHeight;
    const overflows = pos.style.top + height > window.innerHeight - 8;
    const fitsAbove = pos.rect.top - height - 8 > 8;
    if (overflows && fitsAbove && pos.style.top !== pos.rect.top - height - 8) {
      setPos((p) => ({ ...p, style: { ...p.style, top: p.rect.top - height - 8 } }));
    }
  }, [open, pos]);

  useEffect(() => {
    if (!open) return undefined;
    const inside = (target) => triggerRef.current?.contains(target) || panelRef.current?.contains(target);
    const onDown = (e) => !inside(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    const onScroll = (e) => !panelRef.current?.contains(e.target) && setOpen(false);
    const onResize = () => setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  const api = { open, toggle: () => setOpen((o) => !o), close: () => setOpen(false) };

  return (
    <div ref={triggerRef} className={cn('relative', className)}>
      {trigger(api)}
      {open &&
        pos &&
        createPortal(
          <div
            ref={panelRef}
            style={pos.style}
            className={cn(
              'fixed z-50 max-h-[min(70vh,32rem)] overflow-y-auto rounded-xl border border-line bg-surface p-1.5 shadow-pop animate-scale-in scrollbar-thin',
              width,
              panelClassName,
            )}
          >
            {typeof children === 'function' ? children(api) : children}
          </div>,
          document.body,
        )}
    </div>
  );
}

export function DropdownItem({ icon: Icon, children, danger, className, disabled, ...props }) {
  return (
    <button
      type="button"
      disabled={disabled}
      className={cn(
        'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-start transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        danger ? 'text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10' : 'text-fg hover:bg-surface-3',
        className,
      )}
      {...props}
    >
      {Icon && <Icon size={16} className={danger ? '' : 'text-muted'} />}
      <span className="flex-1">{children}</span>
    </button>
  );
}

export function DropdownSeparator() {
  return <div className="my-1 h-px bg-line" />;
}
