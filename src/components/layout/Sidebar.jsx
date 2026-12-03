import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ChevronDown, X } from 'lucide-react';
import { NAV_GROUPS } from '@/config/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { usePreferences } from '@/contexts/PreferencesContext';
import { cn } from '@/lib/utils';
import { Logo } from './Logo';

function useVisibleGroups() {
  const { can } = useAuth();
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items
      .map((item) => (item.children ? { ...item, children: item.children.filter((c) => can(c.permission)) } : item))
      .filter((item) => (item.children ? item.children.length > 0 : can(item.permission))),
  })).filter((g) => g.items.length > 0);
}

const linkBase = 'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors';
const linkIdle = 'text-slate-300/80 hover:bg-white/5 hover:text-white';
const linkActive = 'bg-brand-600 text-white shadow-lg shadow-brand-900/40';

function NavItem({ item, collapsed, onNavigate }) {
  const { t } = useTranslation('nav');
  const Icon = item.icon;
  return (
    <NavLink
      to={item.path}
      onClick={onNavigate}
      title={collapsed ? t(`items.${item.key}`) : undefined}
      className={({ isActive }) => cn(linkBase, isActive ? linkActive : linkIdle, collapsed && 'justify-center px-0')}
    >
      <Icon size={19} className="shrink-0" />
      {!collapsed && <span className="flex-1 truncate">{t(`items.${item.key}`)}</span>}
      {!collapsed && item.highlight && (
        <span className="rounded-md bg-emerald-400/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">POS</span>
      )}
    </NavLink>
  );
}

function NavParent({ item, collapsed, onNavigate }) {
  const { t } = useTranslation('nav');
  const location = useLocation();
  const containsActive = item.children.some((c) => location.pathname.startsWith(c.path));
  const [open, setOpen] = useState(containsActive);
  useEffect(() => {
    if (containsActive) setOpen(true);
  }, [containsActive]);
  const Icon = item.icon;

  if (collapsed) {
    return item.children.map((child) => <NavItem key={child.key} item={child} collapsed onNavigate={onNavigate} />);
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(linkBase, 'w-full', containsActive ? 'text-white' : linkIdle)}
        aria-expanded={open}
      >
        <Icon size={19} className="shrink-0" />
        <span className="flex-1 truncate text-start">{t(`items.${item.key}`)}</span>
        <ChevronDown size={16} className={cn('transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="mt-1 flex flex-col gap-0.5 border-s border-white/10 ps-3 ms-5">
          {item.children.map((child) => (
            <NavLink
              key={child.key}
              to={child.path}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'rounded-lg px-3 py-2 text-sm transition-colors',
                  isActive ? 'bg-white/10 font-semibold text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white',
                )
              }
            >
              {t(`items.${child.key}`)}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}

function SidebarContent({ collapsed, onNavigate }) {
  const { t } = useTranslation('nav');
  const groups = useVisibleGroups();
  return (
    <nav
      className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 pb-6"
      style={{ scrollbarWidth: 'thin', scrollbarColor: 'rgb(255 255 255 / 0.12) transparent' }}
    >
      {groups.map((group) => (
        <div key={group.key} className="flex flex-col gap-1">
          {!collapsed ? (
            <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{t(`groups.${group.key}`)}</div>
          ) : (
            <div className="mx-auto my-1 h-px w-8 bg-white/10" />
          )}
          {group.items.map((item) =>
            item.children ? (
              <NavParent key={item.key} item={item} collapsed={collapsed} onNavigate={onNavigate} />
            ) : (
              <NavItem key={item.key} item={item} collapsed={collapsed} onNavigate={onNavigate} />
            ),
          )}
        </div>
      ))}
    </nav>
  );
}

/** Desktop sidebar (collapsible) + mobile drawer. */
export function Sidebar({ mobileOpen, onMobileClose }) {
  const { sidebarCollapsed } = usePreferences();
  const { t } = useTranslation();

  return (
    <>
      {/* Desktop */}
      <aside
        className={cn(
          'sticky top-0 hidden h-screen shrink-0 flex-col bg-navy-900 transition-[width] duration-200 lg:flex',
          sidebarCollapsed ? 'w-[76px]' : 'w-64',
        )}
      >
        <div className={cn('flex h-16 items-center', sidebarCollapsed ? 'justify-center' : 'px-5')}>
          <Logo collapsed={sidebarCollapsed} light />
        </div>
        <SidebarContent collapsed={sidebarCollapsed} />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-950/60 animate-fade-in" onClick={onMobileClose} />
          <aside className="absolute inset-y-0 start-0 flex w-72 flex-col bg-navy-900 shadow-2xl animate-slide-up">
            <div className="flex h-16 items-center justify-between px-5">
              <Logo light />
              <button type="button" onClick={onMobileClose} className="rounded-lg p-2 text-slate-300 hover:bg-white/10" aria-label={t('actions.close')}>
                <X size={20} />
              </button>
            </div>
            <SidebarContent collapsed={false} onNavigate={onMobileClose} />
          </aside>
        </div>
      )}
    </>
  );
}
