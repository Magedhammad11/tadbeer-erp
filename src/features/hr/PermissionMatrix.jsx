import { useTranslation } from 'react-i18next';
import { PERMISSION_GROUPS } from '@/config/permissions';
import { Checkbox } from '@/components/ui';
import { cn } from '@/lib/utils';
import { GROUP_ICONS, REQUIRES_VIEW, permissionKey } from './constants';

/** Applies one checkbox change, keeping "action needs view" dependencies consistent. */
function applyToggle(current, permission, checked) {
  const next = new Set(current);
  if (checked) {
    next.add(permission);
    if (REQUIRES_VIEW[permission]) next.add(REQUIRES_VIEW[permission]);
  } else {
    next.delete(permission);
    // removing a view permission also removes the actions that depend on it
    Object.entries(REQUIRES_VIEW).forEach(([action, view]) => view === permission && next.delete(action));
  }
  return [...next];
}

/**
 * Permission matrix grouped by PERMISSION_GROUPS.
 * value: string[] of granted permissions, onChange(next[]), readOnly, fullAccess (renders everything granted).
 */
export function PermissionMatrix({ value = [], onChange, readOnly = false, fullAccess = false }) {
  const { t } = useTranslation('hr');
  const granted = new Set(value);
  const has = (p) => fullAccess || granted.has(p);
  const disabled = readOnly || fullAccess;

  const toggleGroup = (group, checked) => {
    const next = new Set(value);
    group.permissions.forEach((p) => (checked ? next.add(p) : next.delete(p)));
    if (checked) group.permissions.forEach((p) => REQUIRES_VIEW[p] && next.add(REQUIRES_VIEW[p]));
    onChange?.([...next]);
  };

  return (
    <div className="columns-1 gap-4 xl:columns-2">
      {PERMISSION_GROUPS.map((group) => {
        const Icon = GROUP_ICONS[group.key];
        const count = group.permissions.filter(has).length;
        const total = group.permissions.length;
        const all = count === total;
        const some = count > 0 && !all;
        return (
          <section key={group.key} className="mb-4 break-inside-avoid overflow-hidden rounded-xl border border-line bg-surface">
            <header className="flex items-center gap-3 bg-surface-2 px-4 py-3">
              <span
                className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                  count > 0 ? 'bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300' : 'bg-surface-3 text-subtle',
                )}
              >
                {Icon && <Icon size={16} />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-fg">{t(`permissionGroups.${group.key}`, { defaultValue: group.key })}</div>
                <div className="text-xs text-muted">
                  <span className="num">
                    {count}/{total}
                  </span>
                </div>
              </div>
              {!disabled && (
                <Checkbox
                  label={t('roles.groupAll')}
                  checked={all}
                  ref={(el) => {
                    if (el) el.indeterminate = some;
                  }}
                  onChange={(e) => toggleGroup(group, e.target.checked)}
                />
              )}
            </header>
            <div className="h-0.5 bg-surface-3">
              <div className="h-full bg-brand-500 transition-all" style={{ width: `${(count / total) * 100}%` }} />
            </div>
            <ul className="divide-y divide-line">
              {group.permissions.map((p) => {
                const key = permissionKey(p);
                const checked = has(p);
                return (
                  <li key={p} className={cn('px-4 py-3 transition-colors', !disabled && 'hover:bg-surface-2', checked && !fullAccess && 'bg-brand-50/40 dark:bg-brand-500/5')}>
                    <Checkbox
                      className="w-full"
                      checked={checked}
                      disabled={disabled}
                      onChange={(e) => onChange?.(applyToggle(value, p, e.target.checked))}
                      label={t(`permissions.${key}`, { defaultValue: p })}
                      description={t(`permissionHints.${key}`, { defaultValue: '' })}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
