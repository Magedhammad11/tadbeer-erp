import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { Minus, Plus, Trash, ShoppingCart, UserPlus, CirclePause, BadgePercent, StickyNote, X, Wallet } from 'lucide-react';
import { Button, Combobox, Input, Segmented, Textarea } from '@/components/ui';
import { ProductThumb } from '@/components/common/ProductThumb';
import { useCustomersLookup } from '@/hooks/useLookups';
import { formatMoney, formatNumber, getCurrency } from '@/lib/format';
import { lineNet } from '@/lib/invoice-math';
import { localizedName, cn } from '@/lib/utils';
import { posActions, selectPos } from '../posSlice';

function CartItem({ item }) {
  const { t, i18n } = useTranslation('pos');
  const dispatch = useDispatch();
  const [showDiscount, setShowDiscount] = useState(item.discount > 0);
  const atMax = item.available !== undefined && item.qty >= item.available;
  return (
    <li className="group rounded-xl border border-line bg-surface p-3 transition-colors hover:border-line-strong">
      <div className="flex items-start gap-3">
        <ProductThumb color={item.color} icon={item.icon} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-fg">{localizedName(item, i18n.language)}</div>
          <div className="text-xs text-muted num">
            {formatMoney(item.price)} × {formatNumber(item.qty)}
          </div>
        </div>
        <div className="text-end">
          <div className="text-sm font-bold text-fg num">{formatMoney(lineNet(item))}</div>
          {item.discount > 0 && <div className="text-[11px] text-emerald-600 num">-{formatMoney(item.discount)}</div>}
        </div>
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center rounded-lg border border-line bg-surface-2">
          <button type="button" onClick={() => dispatch(posActions.decrement(item.productId))} className="flex h-8 w-8 items-center justify-center rounded-s-lg text-muted hover:bg-surface-3 hover:text-fg" aria-label="-">
            <Minus size={14} />
          </button>
          <input
            type="number"
            min="1"
            value={item.qty}
            onChange={(e) => dispatch(posActions.setQty({ productId: item.productId, qty: e.target.value }))}
            className="h-8 w-12 border-x border-line bg-transparent text-center text-sm font-semibold text-fg focus:outline-none num"
            aria-label={t('common:labels.qty')}
          />
          <button
            type="button"
            disabled={atMax}
            onClick={() => dispatch(posActions.increment(item.productId))}
            className="flex h-8 w-8 items-center justify-center rounded-e-lg text-muted hover:bg-surface-3 hover:text-fg disabled:opacity-40"
            aria-label="+"
          >
            <Plus size={14} />
          </button>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowDiscount((s) => !s)}
            className={cn('flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-surface-3 hover:text-fg', showDiscount && 'bg-surface-3 text-fg')}
            title={t('cart.lineDiscount')}
            aria-label={t('cart.lineDiscount')}
          >
            <BadgePercent size={16} />
          </button>
          <button
            type="button"
            onClick={() => dispatch(posActions.removeItem(item.productId))}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"
            title={t('cart.remove')}
            aria-label={t('cart.remove')}
          >
            <Trash size={16} />
          </button>
        </div>
      </div>
      {showDiscount && (
        <div className="mt-2 flex items-center gap-2">
          <span className="text-xs text-muted">{t('cart.lineDiscount')}</span>
          <Input
            size="sm"
            type="number"
            min="0"
            step="0.5"
            value={item.discount || ''}
            onChange={(e) => dispatch(posActions.setLineDiscount({ productId: item.productId, discount: e.target.value }))}
            endAddon={getCurrency()}
            className="flex-1"
          />
        </div>
      )}
    </li>
  );
}

/**
 * Right-hand order panel: customer, items, discounts, totals and actions.
 */
export function CartPanel({ totals, taxRate, onPay, onHold, onClear, onShowHeld, onAddCustomer, customerRef, onClose, className }) {
  const { t, i18n } = useTranslation('pos');
  const dispatch = useDispatch();
  const pos = useSelector(selectPos);
  const { options: customerOptions, rows: customers, isLoading: loadingCustomers } = useCustomersLookup();
  const [showNote, setShowNote] = useState(!!pos.note);
  const walkIn = customers.find((c) => c.isWalkIn);
  const empty = pos.items.length === 0;

  return (
    <aside className={cn('flex min-h-0 flex-col bg-surface', className)}>
      {/* header */}
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <div className="flex items-center gap-2">
          <ShoppingCart size={18} className="text-brand-600" />
          <h2 className="font-semibold text-fg">{t('cart.title')}</h2>
          {!empty && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300 num">{t('cart.items', { count: formatNumber(totals.itemsCount) })}</span>}
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={onShowHeld} className="relative flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm text-muted hover:bg-surface-3 hover:text-fg" title={t('cart.held')}>
            <CirclePause size={17} />
            <span className="hidden sm:inline">{t('cart.held')}</span>
            {pos.held.length > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white num">{pos.held.length}</span>}
          </button>
          {onClose && (
            <button type="button" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-surface-3 lg:hidden" aria-label={t('common:actions.close')}>
              <X size={18} />
            </button>
          )}
        </div>
      </div>

      {/* customer */}
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <div ref={customerRef} className="flex-1">
          <Combobox
            value={pos.customer?.id ?? walkIn?.id ?? ''}
            loading={loadingCustomers}
            onChange={(value) => {
              const c = customers.find((x) => String(x.id) === String(value));
              dispatch(posActions.setCustomer(c && !c.isWalkIn ? c : null));
            }}
            options={customerOptions}
            placeholder={t('cart.walkIn')}
          />
        </div>
        <Button variant="secondary" size="icon" onClick={onAddCustomer} title={t('cart.addCustomer')} aria-label={t('cart.addCustomer')}>
          <UserPlus size={18} />
        </Button>
      </div>

      {/* items */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 scrollbar-thin">
        {empty ? (
          <div className="flex h-full flex-col items-center justify-center py-10 text-center">
            <span className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-3 text-subtle">
              <ShoppingCart size={28} />
            </span>
            <p className="font-semibold text-fg">{t('cart.empty')}</p>
            <p className="mt-1 max-w-56 text-sm text-muted">{t('cart.emptyHint')}</p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {pos.items.map((item) => (
              <CartItem key={item.productId} item={item} />
            ))}
          </ul>
        )}
      </div>

      {/* discount + note + totals */}
      <div className="border-t border-line bg-surface-2 px-4 py-3">
        {!empty && (
          <div className="mb-3 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <Segmented
                size="sm"
                value={pos.discountType}
                onChange={(type) => dispatch(posActions.setOrderDiscount({ type, value: pos.discountValue }))}
                options={[
                  { value: 'amount', label: getCurrency() },
                  { value: 'percent', label: '%' },
                ]}
              />
              <Input
                size="sm"
                type="number"
                min="0"
                placeholder={t('cart.orderDiscount')}
                value={pos.discountValue || ''}
                onChange={(e) => dispatch(posActions.setOrderDiscount({ type: pos.discountType, value: e.target.value }))}
                className="flex-1"
              />
              <button type="button" onClick={() => setShowNote((s) => !s)} className={cn('flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-surface-3', showNote && 'bg-surface-3 text-fg')} title={t('cart.note')} aria-label={t('cart.note')}>
                <StickyNote size={16} />
              </button>
            </div>
            {showNote && <Textarea rows={2} value={pos.note} onChange={(e) => dispatch(posActions.setNote(e.target.value))} placeholder={t('cart.notePlaceholder')} />}
          </div>
        )}
        <dl className="space-y-1.5 text-sm">
          <div className="flex justify-between text-muted">
            <dt>{t('common:labels.subtotal')}</dt>
            <dd className="num">{formatMoney(totals.subtotal)}</dd>
          </div>
          {totals.discount > 0 && (
            <div className="flex justify-between text-emerald-600">
              <dt>{t('common:labels.discount')}</dt>
              <dd className="num">-{formatMoney(totals.discount)}</dd>
            </div>
          )}
          <div className="flex justify-between text-muted">
            <dt>{t('cart.taxLabel', { rate: taxRate })}</dt>
            <dd className="num">{formatMoney(totals.tax)}</dd>
          </div>
          <div className="flex items-end justify-between border-t border-dashed border-line-strong pt-2">
            <dt className="font-semibold text-fg">{t('common:labels.total')}</dt>
            <dd className="text-2xl font-extrabold text-fg num">{formatMoney(totals.total)}</dd>
          </div>
        </dl>
        {pos.customer && <div className="mt-2 truncate text-xs text-muted">{t('cart.customer')}: {localizedName(pos.customer, i18n.language)}</div>}
      </div>

      {/* actions */}
      <div className="grid grid-cols-4 gap-2 border-t border-line p-3">
        <Button variant="danger-soft" size="lg" onClick={onClear} disabled={empty} className="col-span-1 px-0" title={`${t('cart.clear')} (Del)`}>
          <Trash size={18} />
        </Button>
        <Button variant="secondary" size="lg" onClick={onHold} disabled={empty} className="col-span-1 px-0" title={`${t('cart.hold')} (F8)`}>
          <CirclePause size={18} />
        </Button>
        <Button variant="success" size="lg" onClick={onPay} disabled={empty} className="col-span-2 text-base" icon={Wallet}>
          {t('cart.pay')}
          <kbd className="rounded bg-white/20 px-1.5 text-[10px] font-semibold" dir="ltr">
            F9
          </kbd>
        </Button>
      </div>
    </aside>
  );
}
