import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Languages, Sun, Moon, LogOut, Warehouse, Clock, Receipt, Maximize, Minimize } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { usePreferences } from '@/contexts/PreferencesContext';
import { NAV_ITEMS } from '@/config/navigation';
import { PERMISSIONS as P } from '@/config/permissions';
import { Avatar, Dropdown, DropdownItem, Select } from '@/components/ui';
import { LogoMark } from '@/components/layout/Logo';
import { formatMoney, formatTime, formatDate } from '@/lib/format';
import { localizedName } from '@/lib/utils';
import { useShiftSummary } from '../hooks';

function LiveClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="hidden items-center gap-2 text-sm text-muted xl:flex">
      <Clock size={16} />
      <span className="num">{formatTime(now)}</span>
      <span className="text-subtle">·</span>
      <span>{formatDate(now, { month: 'long' })}</span>
    </div>
  );
}

export function PosHeader({ warehouseId, onWarehouseChange, warehouseOptions, lastReceipt, onShowLastReceipt }) {
  const { t, i18n } = useTranslation('pos');
  const { user, can, logout } = useAuth();
  const { toggleLanguage, toggleTheme, isDark, language } = usePreferences();
  const { data: shift } = useShiftSummary(user?.id, can(P.SALES_VIEW));
  const [fullscreen, setFullscreen] = useState(!!document.fullscreenElement);
  const exitTo = NAV_ITEMS.find((i) => i.key !== 'pos' && can(i.permission))?.path ?? '/profile';
  const name = localizedName(user, i18n.language);

  useEffect(() => {
    const onChange = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const iconBtn = 'flex h-10 w-10 items-center justify-center rounded-xl text-muted transition-colors hover:bg-surface-3 hover:text-fg';

  return (
    <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line bg-surface px-3 sm:px-5">
      <Link to={exitTo} className={iconBtn} title={t('exit')} aria-label={t('exit')}>
        <ArrowRight size={20} className="ltr:rotate-180" />
      </Link>
      <div className="flex items-center gap-2.5">
        <LogoMark size={34} />
        <div className="hidden leading-tight sm:block">
          <div className="font-bold text-fg">{t('title')}</div>
          <div className="text-[11px] text-muted">{t('common:app.fullName')}</div>
        </div>
      </div>

      <div className="ms-2 hidden items-center gap-2 md:flex">
        <Warehouse size={16} className="text-muted" />
        <Select size="sm" className="w-52" value={warehouseId ?? ''} onChange={(e) => onWarehouseChange(Number(e.target.value))} options={warehouseOptions} aria-label={t('warehouse')} />
      </div>

      <div className="ms-auto flex items-center gap-1 sm:gap-2">
        <LiveClock />
        {shift && (
          <div className="hidden items-center gap-2 rounded-xl bg-emerald-50 px-3 py-1.5 text-sm dark:bg-emerald-500/10 lg:flex">
            <span className="text-emerald-700 dark:text-emerald-300">{t('shift')}</span>
            <span className="font-semibold text-emerald-800 dark:text-emerald-200 num">{t('shiftValue', { count: shift.count, total: formatMoney(shift.total, { decimals: 0 }) })}</span>
          </div>
        )}
        {lastReceipt && (
          <button type="button" onClick={onShowLastReceipt} className={iconBtn} title={t('receipt.lastReceipt')} aria-label={t('receipt.lastReceipt')}>
            <Receipt size={19} />
          </button>
        )}
        <button
          type="button"
          className={`${iconBtn} hidden sm:flex`}
          onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())}
          aria-label="fullscreen"
        >
          {fullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
        </button>
        <button type="button" className={iconBtn} onClick={toggleLanguage} title={t('common:language.switch')}>
          <span className="flex items-center gap-1 text-xs font-bold">
            <Languages size={18} />
            {language === 'ar' ? 'EN' : 'ع'}
          </span>
        </button>
        <button type="button" className={iconBtn} onClick={toggleTheme} aria-label={t('common:theme.toggle')}>
          {isDark ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <Dropdown
          width="w-56"
          trigger={({ toggle }) => (
            <button type="button" onClick={toggle} className="flex items-center gap-2 rounded-xl p-1 hover:bg-surface-3 sm:pe-2">
              <Avatar name={name} size="sm" />
              <span className="hidden text-start leading-tight sm:block">
                <span className="block text-sm font-semibold text-fg">{name}</span>
                <span className="block text-[11px] text-muted">{t('cashier')}</span>
              </span>
            </button>
          )}
        >
          {() => (
            <DropdownItem icon={LogOut} danger onClick={logout}>
              {t('nav:userMenu.logout')}
            </DropdownItem>
          )}
        </Dropdown>
      </div>
    </header>
  );
}
