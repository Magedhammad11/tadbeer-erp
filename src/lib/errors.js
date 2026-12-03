import i18n from '@/i18n';

/** Human message for an ApiError (translated by error code). */
export function getErrorMessage(error) {
  const code = error?.code;
  if (code && i18n.exists(`errors:codes.${code}`)) return i18n.t(`errors:codes.${code}`);
  if (error?.message && code && !code.startsWith('HTTP_')) return error.message;
  return i18n.t('errors:codes.unknown');
}

/**
 * Copies server-side field errors ({ field: 'rule' }) into react-hook-form.
 * @returns {boolean} true when at least one field error was applied
 */
export function applyServerErrors(error, setError, fieldMap = {}) {
  if (!error?.errors) return false;
  let applied = false;
  for (const [field, rule] of Object.entries(error.errors)) {
    if (typeof rule !== 'string') continue;
    setError(fieldMap[field] ?? field, {
      type: 'server',
      message: i18n.t(`common:validation.${rule}`, { defaultValue: i18n.t('common:validation.invalid') }),
    });
    applied = true;
  }
  return applied;
}
