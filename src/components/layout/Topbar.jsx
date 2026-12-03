import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Plus,
  Store,
  Sun,
  Moon,
  Languages,
  LogOut,
  UserRound,
  Settings,
  ChevronDown,
  ShoppingCart,
  Truck,
  Package,
  Users,
  Wallet,
  Building,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { usePreferences } from '@/contexts/PreferencesContext';
import { PERMISSIONS as P } from '@/config/permissions';
import { NAV_ITEMS } from '@/config/navigation';
import { localizedName, cn } from '@/lib/utils';
import { Avatar, Dropdown, DropdownItem, DropdownSeparator, buttonClasses } from '@/components/ui';
import { NotificationsMenu } from './NotificationsMenu';

function IconButton({ label, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className="flex h-10 w-10 items-center justify-center rounded-xl text-muted transition-colors hover:bg-surface-3 hover:text-fg"
    >
      {children}
    </button>
  );
}

/** Ctrl+K page search across every page the user can open. */
function QuickSearch() {
  const { t } = useTranslation('nav');
  const { can } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const wrapRef = useRef(null);

  const pages = useMemo(() => NAV_ITEMS.filter((i) => can(i.permission)), [can]);
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pages.filter((p) => !q || t(`items.${p.key}`).toLowerCase().includes(q) || p.key.toLowerCase().includes(q)).slice(0, 8);
  }, [pages, query, t]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    const onDown = (e) => wrapRef.current && !wrapRef.current.contains(e.target) && setOpen(false);
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, []);

  const go = (item) => {
    if (!item) return;
    navigate(item.path);
    setOpen(false);
    setQuery('');
    inputRef.current?.blur();
  };

  return (
    <div ref={wrapRef} className="relative hidden w-full max-w-sm md:block">
      <Search size={16} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-subtle" />
      <input
        ref={inputRef}
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') setActive((a) => Math.min(a + 1, results.length - 1));
          if (e.key === 'ArrowUp') setActive((a) => Math.max(a - 1, 0));
          if (e.key === 'Enter') go(results[active]);
          if (e.key === 'Escape') {
            setOpen(false);
            inputRef.current?.blur();
          }
        }}
        placeholder={t('topbar.search')}
        className="h-10 w-full rounded-xl border border-line bg-surface-2 ps-9 pe-14 text-sm text-fg placeholder:text-subtle focus:border-brand-500 focus:bg-surface focus:outline-none focus:ring-4 focus:ring-brand-500/15"
      />
      <kbd className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 rounded-md border border-line bg-surface px-1.5 py-0.5 text-[10px] font-medium text-subtle" dir="ltr">
        Ctrl K
      </kbd>
      {open && results.length > 0 && (
        <div className="absolute top-full z-40 mt-2 w-full rounded-xl border border-line bg-surface p-1.5 shadow-pop animate-scale-in">
          {results.map((item, i) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onMouseEnter={() => setActive(i)}
                onClick={() => go(item)}
                className={cn('flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-sm text-fg', i === active && 'bg-surface-3')}
              >
                <Icon size={16} className="text-muted" />
                {t(`items.${item.key}`)}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function QuickCreate() {
  const { t } = useTranslation('nav');
  const { can } = useAuth();
  const navigate = useNavigate();
  const actions = [
    { key: 'salesInvoice', icon: ShoppingCart, to: '/sales/invoices/new', permission: P.SALES_CREATE },
    { key: 'purchaseOrder', icon: Truck, to: '/purchases/orders/new', permission: P.PURCHASES_CREATE },
    { key: 'product', icon: Package, to: '/inventory/products/new', permission: P.PRODUCTS_CREATE },
    { key: 'customer', icon: Users, to: '/partners/customers?new=1', permission: P.CUSTOMERS_MANAGE },
    { key: 'supplier', icon: Building, to: '/partners/suppliers?new=1', permission: P.SUPPLIERS_MANAGE },
    { key: 'payment', icon: Wallet, to: '/finance/payments?new=1', permission: P.PAYMENTS_CREATE },
  ].filter((a) => can(a.permission));
  if (actions.length === 0) return null;
  return (
    <Dropdown
      width="w-52"
      trigger={({ toggle }) => (
        <button type="button" onClick={toggle} className={buttonClasses({ size: 'md', className: 'hidden sm:inline-flex' })}>
          <Plus size={16} />
          {t('common:actions.new')}
          <ChevronDown size={14} className="opacity-70" />
        </button>
      )}
    >
      {({ close }) =>
        actions.map((a) => (
          <DropdownItem
            key={a.key}
            icon={a.icon}
            onClick={() => {
              close();
              navigate(a.to);
            }}
          >
            {t(`quick.${a.key}`)}
          </DropdownItem>
        ))
      }
    </Dropdown>
  );
}

export function Topbar({ onOpenMobile }) {
  const { t, i18n } = useTranslation('nav');
  const { user, logout, can } = useAuth();
  const { sidebarCollapsed, toggleSidebar, toggleTheme, toggleLanguage, language, isDark } = usePreferences();
  const navigate = useNavigate();
  const displayName = localizedName(user, i18n.language);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-surface/85 px-4 backdrop-blur-md sm:px-6">
      <button type="button" onClick={onOpenMobile} className="rounded-lg p-2 text-muted hover:bg-surface-3 lg:hidden" aria-label={t('topbar.openMenu')}>
        <Menu size={20} />
      </button>
      <button
        type="button"
        onClick={toggleSidebar}
        className="hidden rounded-lg p-2 text-muted hover:bg-surface-3 hover:text-fg lg:block"
        aria-label={sidebarCollapsed ? t('topbar.expand') : t('topbar.collapse')}
      >
        {sidebarCollapsed ? <PanelLeftOpen size={20} className="rtl:rotate-180" /> : <PanelLeftClose size={20} className="rtl:rotate-180" />}
      </button>

      <QuickSearch />

      <div className="ms-auto flex items-center gap-1 sm:gap-1.5">
        <QuickCreate />
        {can(P.POS_ACCESS) && (
          <Link to="/pos" className={buttonClasses({ variant: 'success', size: 'md', className: 'hidden md:inline-flex' })}>
            <Store size={16} />
            {t('topbar.openPos')}
          </Link>
        )}
        <IconButton label={t('common:language.switch')} onClick={toggleLanguage}>
          <span className="flex items-center gap-1 text-xs font-bold">
            <Languages size={18} />
            <span className="hidden sm:inline">{language === 'ar' ? 'EN' : 'ع'}</span>
          </span>
        </IconButton>
        <IconButton label={t('common:theme.toggle')} onClick={toggleTheme}>
          {isDark ? <Sun size={19} /> : <Moon size={19} />}
        </IconButton>
        <NotificationsMenu />

        <Dropdown
          width="w-60"
          trigger={({ toggle }) => (
            <button type="button" onClick={toggle} className="flex items-center gap-2 rounded-xl p-1 ps-1 transition-colors hover:bg-surface-3 sm:pe-2">
              <Avatar name={displayName} size="sm" />
              <span className="hidden text-start leading-tight sm:block">
                <span className="block max-w-32 truncate text-sm font-semibold text-fg">{displayName}</span>
                <span className="block max-w-32 truncate text-[11px] text-muted">{localizedName(user?.role, i18n.language)}</span>
              </span>
              <ChevronDown size={14} className="hidden text-subtle sm:block" />
            </button>
          )}
        >
          {({ close }) => (
            <>
              <div className="px-2.5 pb-2 pt-1.5">
                <div className="text-[11px] text-muted">{t('userMenu.signedInAs')}</div>
                <div className="truncate text-sm font-semibold text-fg">{user?.email}</div>
              </div>
              <DropdownSeparator />
              <DropdownItem
                icon={UserRound}
                onClick={() => {
                  close();
                  navigate('/profile');
                }}
              >
                {t('userMenu.profile')}
              </DropdownItem>
              {can(P.SETTINGS_MANAGE) && (
                <DropdownItem
                  icon={Settings}
                  onClick={() => {
                    close();
                    navigate('/settings');
                  }}
                >
                  {t('userMenu.settings')}
                </DropdownItem>
              )}
              <DropdownSeparator />
              <DropdownItem
                icon={LogOut}
                danger
                onClick={() => {
                  close();
                  logout();
                }}
              >
                {t('userMenu.logout')}
              </DropdownItem>
            </>
          )}
        </Dropdown>
      </div>
    </header>
  );
}
