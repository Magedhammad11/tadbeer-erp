import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CircleX, TriangleExclamationPoint } from 'lucide-react';
import { Button, FormField, Modal, Textarea } from '@/components/ui';

/**
 * Asks for a cancellation reason before cancelling a document.
 * <CancelReasonModal open onClose onConfirm={(reason) => …} loading title description warning confirmLabel />
 */
export function CancelReasonModal({ open, onClose, onConfirm, loading = false, title, description, warning, confirmLabel }) {
  const { t } = useTranslation('sales');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setReason('');
      setError('');
    }
  }, [open]);

  const submit = (e) => {
    e?.preventDefault();
    const value = reason.trim();
    if (value.length < 3) {
      setError(t('cancel.reasonRequired'));
      return;
    }
    onConfirm(value);
  };

  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      dismissible={!loading}
      size="sm"
      icon={CircleX}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {t('cancel.keep')}
          </Button>
          <Button variant="danger" icon={CircleX} onClick={submit} loading={loading}>
            {confirmLabel ?? t('cancel.confirm')}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="grid gap-4" noValidate>
        {warning && (
          <div className="flex gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <TriangleExclamationPoint size={16} className="mt-0.5 shrink-0" />
            <span>{warning}</span>
          </div>
        )}
        <FormField label={t('cancel.reason')} required error={error}>
          {(id) => (
            <Textarea
              id={id}
              rows={3}
              data-autofocus
              value={reason}
              invalid={!!error}
              placeholder={t('cancel.reasonPlaceholder')}
              onChange={(e) => {
                setReason(e.target.value);
                if (error) setError('');
              }}
            />
          )}
        </FormField>
      </form>
    </Modal>
  );
}
