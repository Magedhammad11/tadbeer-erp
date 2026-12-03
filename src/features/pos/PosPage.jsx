import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Search, ScanBarcode, ShoppingCart, X } from 'lucide-react';
import { useCategories, useSettings, useWarehouses } from '@/hooks/useLookups';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { ConfirmDialog } from '@/components/ui';
import { formatMoney, formatNumber } from '@/lib/format';
import { localizedName, cn } from '@/lib/utils';
import { getErrorMessage } from '@/lib/errors';
import { posActions, selectPos, selectCartTotals } from './posSlice';
import { usePosProducts, useCheckout } from './hooks';
import { PosHeader } from './components/PosHeader';
import { CategoryChips, ProductGrid } from './components/ProductGrid';
import { CartPanel } from './components/CartPanel';
import { PaymentModal } from './components/PaymentModal';
import { ReceiptModal } from './components/ReceiptModal';
import { HeldOrdersModal, QuickCustomerModal } from './components/PosDialogs';

const normalize = (v) =>
  String(v ?? '')
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');

/**
 * Point of Sale screen.
 * - Products are loaded once per warehouse and filtered locally (instant search).
 * - The cart lives in Redux Toolkit (persisted), so a reload never loses a sale.
 * - Barcode scanners work out of the box: they type the code + Enter into the search box.
 * Shortcuts: F2 search · F4 customer · F8 hold · F9 pay · Esc close dialogs
 */
export default function PosPage() {
  const { t, i18n } = useTranslation('pos');
  useDocumentTitle(t('title'));
  const lang = i18n.language;
  const dispatch = useDispatch();
  const pos = useSelector(selectPos);
  const { data: settings } = useSettings();
  const taxRate = settings?.taxRate ?? 0;
  const totals = useSelector((state) => selectCartTotals(state, taxRate));
  const { options: warehouseOptions, rows: warehouses } = useWarehouses();
  const { rows: categories } = useCategories();

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [dialog, setDialog] = useState(null); // 'pay' | 'receipt' | 'held' | 'customer' | 'clear'
  const [mobileCart, setMobileCart] = useState(false);
  const [lastResult, setLastResult] = useState(null);
  const searchRef = useRef(null);
  const customerRef = useRef(null);

  // Pick the default warehouse once settings / warehouses are known.
  useEffect(() => {
    if (!pos.warehouseId && warehouses.length) {
      dispatch(posActions.setWarehouse(settings?.defaultWarehouseId ?? warehouses[0].id));
    }
  }, [pos.warehouseId, warehouses, settings, dispatch]);

  const { data: products = [], isLoading } = usePosProducts(pos.warehouseId);
  const checkout = useCheckout();

  // Keep cart quantities within the latest available stock.
  useEffect(() => {
    if (products.length) dispatch(posActions.syncAvailability(Object.fromEntries(products.map((p) => [p.id, p.available]))));
  }, [products, dispatch]);

  const counts = useMemo(() => {
    const c = { all: products.length };
    for (const p of products) c[p.categoryId] = (c[p.categoryId] ?? 0) + 1;
    return c;
  }, [products]);

  const filtered = useMemo(() => {
    const q = normalize(search.trim());
    return products.filter(
      (p) =>
        (!categoryId || String(p.categoryId) === categoryId) &&
        (!q || normalize(`${p.name} ${p.nameEn} ${p.sku} ${p.barcode}`).includes(q)),
    );
  }, [products, search, categoryId]);

  const cartQty = useMemo(() => Object.fromEntries(pos.items.map((i) => [i.productId, i.qty])), [pos.items]);

  const focusSearch = useCallback(() => {
    if (window.matchMedia('(pointer: fine)').matches) searchRef.current?.focus();
  }, []);

  const addProduct = useCallback(
    (product) => {
      const current = cartQty[product.id] ?? 0;
      if (current >= product.available) {
        toast.warning(t('maxStockReached', { name: localizedName(product, lang) }), { id: `max-${product.id}` });
        return;
      }
      dispatch(posActions.addItem(product));
      focusSearch();
    },
    [cartQty, dispatch, t, lang, focusSearch],
  );

  // Enter in the search box: exact barcode / SKU match, or the only filtered result.
  const onSearchEnter = () => {
    const code = search.trim().toLowerCase();
    if (!code) return;
    const exact = products.find((p) => p.barcode === code || p.sku.toLowerCase() === code);
    const target = exact ?? (filtered.length === 1 ? filtered[0] : null);
    if (target) {
      addProduct(target);
      setSearch('');
    } else if (/^\d{8,14}$/.test(code)) {
      toast.error(t('notFound', { code }));
      setSearch('');
    }
  };

  const openPay = useCallback(() => {
    if (pos.items.length) {
      setMobileCart(false);
      setDialog('pay');
    }
  }, [pos.items.length]);

  const hold = useCallback(() => {
    if (!pos.items.length) return;
    dispatch(posActions.holdOrder());
    toast.success(t('heldOrders.parked'));
  }, [pos.items.length, dispatch, t]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKey = (e) => {
      if (dialog) return;
      if (e.key === 'F2') {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      } else if (e.key === 'F9') {
        e.preventDefault();
        openPay();
      } else if (e.key === 'F8') {
        e.preventDefault();
        hold();
      } else if (e.key === 'F4') {
        e.preventDefault();
        customerRef.current?.querySelector('button')?.click();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, openPay, hold]);

  const confirmPayment = (payments) => {
    checkout.mutate(
      {
        warehouseId: pos.warehouseId,
        customerId: pos.customer?.id,
        items: pos.items.map((i) => ({ productId: i.productId, qty: i.qty, price: i.price, discount: i.discount })),
        discount: totals.discount,
        payments,
        notes: pos.note,
      },
      {
        onSuccess: (res) => {
          setLastResult({ invoice: res.data, change: res.change });
          dispatch(posActions.clearCart());
          setDialog('receipt');
        },
        onError: (error) => {
          if (error.code === 'INSUFFICIENT_STOCK') {
            const names = (error.details?.shortages ?? []).map((s) => `${lang === 'en' ? s.nameEn || s.name : s.name} (${formatNumber(s.available)})`).join('، ');
            toast.error(`${getErrorMessage(error)}: ${names}`, { id: 'stock' });
          }
        },
      },
    );
  };

  const isWalkIn = !pos.customer;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-app">
      <PosHeader
        warehouseId={pos.warehouseId}
        onWarehouseChange={(id) => dispatch(posActions.setWarehouse(id))}
        warehouseOptions={warehouseOptions}
        lastReceipt={lastResult}
        onShowLastReceipt={() => setDialog('receipt')}
      />

      <div className="flex min-h-0 flex-1">
        {/* Products */}
        <section className="flex min-w-0 flex-1 flex-col">
          <div className="flex flex-col gap-3 border-b border-line bg-surface/60 px-3 py-3 sm:px-5">
            <div className="relative">
              <Search size={18} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-subtle" />
              <input
                ref={searchRef}
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    onSearchEnter();
                  } else if (e.key === 'Escape') setSearch('');
                }}
                placeholder={t('searchPlaceholder')}
                className="h-12 w-full rounded-2xl border border-line bg-surface ps-11 pe-24 text-base text-fg shadow-sm placeholder:text-subtle focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15"
                aria-label={t('searchPlaceholder')}
              />
              <div className="absolute end-3 top-1/2 flex -translate-y-1/2 items-center gap-2">
                {search ? (
                  <button type="button" onClick={() => setSearch('')} className="rounded-lg p-1 text-subtle hover:text-fg" aria-label={t('common:actions.clearFilters')}>
                    <X size={16} />
                  </button>
                ) : (
                  <ScanBarcode size={20} className="text-subtle" />
                )}
                <kbd className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 text-[10px] font-semibold text-subtle" dir="ltr">
                  F2
                </kbd>
              </div>
            </div>
            <CategoryChips categories={categories} value={categoryId} onChange={setCategoryId} counts={counts} />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3 pb-28 sm:p-5 lg:pb-5 scrollbar-thin">
            <ProductGrid products={filtered} loading={isLoading || !pos.warehouseId} cartQty={cartQty} onAdd={addProduct} />
          </div>

          <div className="hidden items-center gap-4 border-t border-line bg-surface px-5 py-2 text-xs text-muted lg:flex">
            {[
              ['F2', t('shortcuts.search')],
              ['F4', t('shortcuts.customer')],
              ['F8', t('shortcuts.hold')],
              ['F9', t('shortcuts.pay')],
            ].map(([key, label]) => (
              <span key={key} className="flex items-center gap-1.5">
                <kbd className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 font-semibold" dir="ltr">
                  {key}
                </kbd>
                {label}
              </span>
            ))}
          </div>
        </section>

        {/* Cart (desktop) */}
        <CartPanel
          className="hidden w-[400px] shrink-0 border-s border-line lg:flex xl:w-[440px]"
          totals={totals}
          taxRate={taxRate}
          onPay={openPay}
          onHold={hold}
          onClear={() => setDialog('clear')}
          onShowHeld={() => setDialog('held')}
          onAddCustomer={() => setDialog('customer')}
          customerRef={customerRef}
        />
      </div>

      {/* Cart (mobile / tablet): sticky bar + bottom sheet */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface p-3 shadow-pop lg:hidden">
        <button
          type="button"
          onClick={() => setMobileCart(true)}
          className={cn('flex w-full items-center justify-between rounded-2xl px-4 py-3 text-white', pos.items.length ? 'bg-emerald-600' : 'bg-slate-400')}
        >
          <span className="flex items-center gap-2 font-semibold">
            <ShoppingCart size={20} />
            {t('cart.viewCart')}
            <span className="rounded-full bg-white/20 px-2 text-sm num">{formatNumber(totals.itemsCount)}</span>
          </span>
          <span className="text-lg font-bold num">{formatMoney(totals.total)}</span>
        </button>
      </div>
      {mobileCart && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-950/50 animate-fade-in" onClick={() => setMobileCart(false)} />
          <CartPanel
            className="absolute inset-x-0 bottom-0 h-[88vh] rounded-t-3xl shadow-2xl animate-slide-up"
            totals={totals}
            taxRate={taxRate}
            onPay={openPay}
            onHold={hold}
            onClear={() => setDialog('clear')}
            onShowHeld={() => setDialog('held')}
            onAddCustomer={() => setDialog('customer')}
            onClose={() => setMobileCart(false)}
          />
        </div>
      )}

      <PaymentModal open={dialog === 'pay'} onClose={() => setDialog(null)} total={totals.total} isWalkIn={isWalkIn} onConfirm={confirmPayment} loading={checkout.isPending} />
      <ReceiptModal
        open={dialog === 'receipt'}
        result={lastResult}
        settings={settings}
        onClose={() => {
          setDialog(null);
          focusSearch();
        }}
      />
      <HeldOrdersModal open={dialog === 'held'} onClose={() => setDialog(null)} taxRate={taxRate} />
      <QuickCustomerModal open={dialog === 'customer'} onClose={() => setDialog(null)} />
      <ConfirmDialog
        open={dialog === 'clear'}
        onClose={() => setDialog(null)}
        title={t('cart.clear')}
        message={t('cart.clearConfirm')}
        confirmLabel={t('cart.clear')}
        onConfirm={() => {
          dispatch(posActions.clearCart());
          setDialog(null);
          focusSearch();
        }}
      />
    </div>
  );
}
