import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Banknote, CreditCard, Smartphone, Layers, Delete, Plus, Trash, CircleExclamationPoint } from 'lucide-react';
import { Button, Input, Modal, Select } from '@/components/ui';
import { formatMoney, getCurrency } from '@/lib/format';
import { round2 } from '@/lib/invoice-math';
import { cn } from '@/lib/utils';

const TABS = [
  { key: 'cash', icon: Banknote },
  { key: 'card', icon: CreditCard },
  { key: 'wallet', icon: Smartphone },
  { key: 'split', icon: Layers },
];
const SPLIT_METHODS = ['cash', 'card', 'wallet', 'bank_transfer'];

function quickAmounts(total) {
  const steps = [5, 10, 50, 100, 200, 500, 1000];
  const values = new Set([round2(total)]);
  for (const s of steps) {
    const v = Math.ceil(total / s) * s;
    if (v > total) values.add(v);
  }
  return [...values].sort((a, b) => a - b).slice(0, 6);
}

function Numpad({ onKey }) {
  const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '.', '0', 'back'];
  return (
    <div className="grid grid-cols-3 gap-2" dir="ltr">
      {keys.map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => onKey(k)}
          className="flex h-12 items-center justify-center rounded-xl border border-line bg-surface text-lg font-semibold text-fg transition-colors hover:bg-surface-3 active:bg-brand-50 dark:active:bg-brand-500/10"
        >
          {k === 'back' ? <Delete size={20} /> : k}
        </button>
      ))}
    </div>
  );
}

/**
 * Collects payments for the POS order.
 * onConfirm(payments: [{ method, amount, reference }])
 */
export function PaymentModal({ open, onClose, total, isWalkIn, onConfirm, loading }) {
  const { t } = useTranslation('pos');
  const [tab, setTab] = useState('cash');
  const [tendered, setTendered] = useState('');
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [split, setSplit] = useState([]);

  useEffect(() => {
    if (open) {
      setTab('cash');
      setTendered(String(round2(total)));
      setAmount(String(round2(total)));
      setReference('');
      setSplit([
        { method: 'cash', amount: String(round2(total)), reference: '' },
      ]);
    }
  }, [open, total]);

  const quick = useMemo(() => quickAmounts(total), [total]);

  const payments = useMemo(() => {
    if (tab === 'cash') return [{ method: 'cash', amount: Number(tendered) || 0, reference: '' }];
    if (tab === 'split') return split.map((p) => ({ ...p, amount: Number(p.amount) || 0 })).filter((p) => p.amount > 0);
    return [{ method: tab, amount: Number(amount) || 0, reference }];
  }, [tab, tendered, amount, reference, split]);

  const paid = round2(payments.reduce((s, p) => s + p.amount, 0));
  const cashPart = payments.filter((p) => p.method === 'cash').reduce((s, p) => s + p.amount, 0);
  const change = round2(Math.max(paid - total, 0));
  const remaining = round2(Math.max(total - paid, 0));
  const overpaidNonCash = change > 0 && cashPart < change - 0.009;
  const valid = paid > 0 && !overpaidNonCash && (!isWalkIn || remaining <= 0.009);

  const onNumpad = (k) => {
    setTendered((v) => {
      if (k === 'back') return v.slice(0, -1);
      if (k === '.' && v.includes('.')) return v;
      if (v === String(round2(total)) && !v.endsWith('.')) return k === '.' ? '0.' : k; // first key replaces the prefilled amount
      return (v + k).replace(/^0+(?=\d)/, '');
    });
  };

  const confirm = () => valid && !loading && onConfirm(payments);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Enter' && !e.target.closest?.('textarea')) {
        e.preventDefault();
        confirm();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <Modal open={open} onClose={loading ? undefined : onClose} dismissible={!loading} size="lg" title={t('payment.title')} bodyClassName="p-0">
      <div className="grid md:grid-cols-[1fr_1.15fr]">
        {/* summary */}
        <div className="flex flex-col gap-4 border-b border-line bg-surface-2 p-5 md:border-b-0 md:border-e">
          <div>
            <div className="text-sm text-muted">{t('payment.due')}</div>
            <div className="text-4xl font-extrabold tracking-tight text-fg num">{formatMoney(total)}</div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {TABS.map(({ key, icon: Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={cn(
                  'flex flex-col items-center gap-1.5 rounded-xl border p-3 text-sm font-semibold transition-all',
                  tab === key ? 'border-brand-600 bg-brand-600 text-white shadow-md shadow-brand-600/25' : 'border-line bg-surface text-muted hover:text-fg',
                )}
              >
                <Icon size={22} />
                {t(`payment.methods.${key}`)}
              </button>
            ))}
          </div>
          <dl className="mt-auto space-y-2 rounded-xl bg-surface p-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">{t('common:labels.paid')}</dt>
              <dd className="font-semibold num">{formatMoney(paid)}</dd>
            </div>
            {remaining > 0 && (
              <div className="flex justify-between text-amber-600">
                <dt>{isWalkIn ? t('payment.remaining') : t('payment.onAccount')}</dt>
                <dd className="font-semibold num">{formatMoney(remaining)}</dd>
              </div>
            )}
            <div className="flex items-end justify-between border-t border-dashed border-line pt-2">
              <dt className="font-semibold text-fg">{t('payment.change')}</dt>
              <dd className={cn('text-2xl font-extrabold num', change > 0 ? 'text-emerald-600' : 'text-fg')}>{formatMoney(change)}</dd>
            </div>
          </dl>
        </div>

        {/* input */}
        <div className="flex flex-col gap-4 p-5">
          {tab === 'cash' && (
            <>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-fg">{t('payment.tendered')}</label>
                <Input size="lg" type="number" min="0" step="0.5" value={tendered} onChange={(e) => setTendered(e.target.value)} endAddon={getCurrency()} className="text-xl font-bold" data-autofocus />
              </div>
              <div className="grid grid-cols-3 gap-2">
                {quick.map((v, i) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setTendered(String(v))}
                    className={cn('rounded-xl border px-2 py-2.5 text-sm font-semibold transition-colors num', Number(tendered) === v ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300' : 'border-line hover:bg-surface-3')}
                  >
                    {i === 0 ? t('payment.exact') : formatMoney(v, { decimals: 0 })}
                  </button>
                ))}
              </div>
              <Numpad onKey={onNumpad} />
            </>
          )}

          {(tab === 'card' || tab === 'wallet') && (
            <>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-fg">{t('common:labels.amount')}</label>
                <Input size="lg" type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} endAddon={getCurrency()} disabled={isWalkIn} className="text-xl font-bold" />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-fg">{t('payment.reference')}</label>
                <Input size="lg" dir="ltr" value={reference} onChange={(e) => setReference(e.target.value)} data-autofocus />
              </div>
            </>
          )}

          {tab === 'split' && (
            <div className="flex flex-col gap-2">
              {split.map((p, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Select
                    className="w-36"
                    value={p.method}
                    onChange={(e) => setSplit((rows) => rows.map((r, j) => (j === i ? { ...r, method: e.target.value } : r)))}
                    options={SPLIT_METHODS.map((m) => ({ value: m, label: t(`common:paymentMethods.${m}`) }))}
                  />
                  <Input type="number" min="0" step="0.01" value={p.amount} onChange={(e) => setSplit((rows) => rows.map((r, j) => (j === i ? { ...r, amount: e.target.value } : r)))} endAddon={getCurrency()} className="flex-1" />
                  <Button variant="ghost" size="icon" disabled={split.length === 1} onClick={() => setSplit((rows) => rows.filter((_, j) => j !== i))} aria-label={t('common:actions.remove')}>
                    <Trash size={16} />
                  </Button>
                </div>
              ))}
              <Button
                variant="soft"
                icon={Plus}
                onClick={() => setSplit((rows) => [...rows, { method: rows.some((r) => r.method === 'card') ? 'wallet' : 'card', amount: remaining ? String(remaining) : '', reference: '' }])}
              >
                {t('payment.addPayment')}
              </Button>
            </div>
          )}

          {isWalkIn && remaining > 0.009 && (
            <p className="flex items-center gap-1.5 text-xs text-amber-600">
              <CircleExclamationPoint size={14} />
              {t('payment.walkInFull')}
            </p>
          )}
          {overpaidNonCash && (
            <p className="flex items-center gap-1.5 text-xs text-red-600">
              <CircleExclamationPoint size={14} />
              {t('errors:codes.OVERPAYMENT')}
            </p>
          )}

          <Button variant="success" size="lg" block className="mt-auto text-base" disabled={!valid} loading={loading} onClick={confirm}>
            {loading ? t('payment.processing') : t('payment.confirm')}
            {!loading && <span className="text-xs font-normal opacity-80">({t('payment.shortcut')})</span>}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
