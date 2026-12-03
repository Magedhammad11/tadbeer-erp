import { clsx } from 'clsx';

/** Join class names conditionally: cn('a', cond && 'b') */
export const cn = (...args) => clsx(...args);

/** Picks the English name when the UI is English and one exists. */
export function localizedName(entity, lang) {
  if (!entity) return '';
  return lang === 'en' && entity.nameEn ? entity.nameEn : entity.name ?? '';
}

export function initials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '');
}

/** Removes empty values so they are not sent as query params. */
export function cleanParams(params = {}) {
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined && v !== 'all'));
}

/**
 * Downloads rows as a UTF-8 CSV (with BOM so Excel shows Arabic correctly).
 * @param {string} filename
 * @param {{ header: string, value: (row) => any }[]} columns
 * @param {object[]} rows
 */
export function downloadCsv(filename, columns, rows) {
  const escape = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [columns.map((c) => escape(c.header)).join(','), ...rows.map((r) => columns.map((c) => escape(c.value(r))).join(','))];
  const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
