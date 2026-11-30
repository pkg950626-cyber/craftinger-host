import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../api.js';
import { Icon, Input, Badge, Loading, Empty, Alert, Btn, Card } from '../../ui.jsx';

const LIST_KEYS = [
  'users', 'roles', 'plans', 'locations', 'providers', 'nodes', 'orders', 'payments', 'methods',
  'invoices', 'discounts', 'gifts', 'services', 'tickets', 'notifications', 'logs', 'audit',
  'backups', 'faqs', 'articles', 'testimonials', 'messages', 'items', 'rows', 'history',
];

export function pickArray(data, ...keys) {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  for (const k of [...keys, ...LIST_KEYS]) if (Array.isArray(data[k])) return data[k];
  return [];
}

export function useRows(path) {
  const [state, setState] = useState({ rows: [], data: null, loading: Boolean(path), error: null });

  const load = useCallback(async () => {
    if (!path) return null;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await api(path);
      setState({ rows: pickArray(data), data, loading: false, error: null });
      return data;
    } catch (err) {
      setState({ rows: [], data: null, loading: false, error: err.message });
      return null;
    }
  }, [path]);

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, reload: load };
}

export function Toolbar({ children }) {
  return <div className="toolbar">{children}</div>;
}

export function Search({ value, onChange, placeholder = 'Search…' }) {
  return (
    <div className="search">
      <Icon name="search" size={15} />
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </div>
  );
}

export function AdminTable({ cols, rows, loading, error, onRetry, empty = 'Nothing here yet', footer }) {
  if (loading) return <Loading label="Loading records…" />;
  if (error) {
    return (
      <Alert tone="error" title="Could not load this list">
        {error}
        {onRetry ? <div className="mt-1"><Btn size="sm" icon="refresh" onClick={onRetry}>Try again</Btn></div> : null}
      </Alert>
    );
  }
  if (!rows.length) return <Empty title={empty} />;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>{cols.map((c) => <th key={c.key} className={c.className}>{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.id ?? row.key ?? i}>
              {cols.map((c) => (
                <td key={c.key} className={c.className}>
                  {c.render ? c.render(row) : row[c.key] ?? '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {footer ? <div className="table-foot">{footer}</div> : null}
    </div>
  );
}

export function Bool({ value }) {
  return <Badge tone={value ? 'success' : 'neutral'}>{value ? 'Yes' : 'No'}</Badge>;
}

export function Group({ title, children, actions }) {
  return (
    <Card className="admin-group">
      <div className="admin-group-head">
        <h3>{title}</h3>
        {actions ? <div className="row">{actions}</div> : null}
      </div>
      {children}
    </Card>
  );
}

export function FormGrid({ children }) {
  return <div className="form-grid">{children}</div>;
}

export function Confirm({ open, title, message, confirmLabel = 'Confirm', danger, onCancel, onConfirm, busy }) {
  return (
    <div className={`modal-backdrop ${open ? '' : 'hidden'}`}>
      {open ? (
        <div className="modal" role="dialog" aria-modal="true">
          <div className="modal-head"><h3>{title}</h3></div>
          <div className="modal-body"><p style={{ margin: 0 }}>{message}</p></div>
          <div className="modal-foot">
            <Btn onClick={onCancel} disabled={busy}>Cancel</Btn>
            <Btn variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={busy}>{confirmLabel}</Btn>
          </div>
        </div>
      ) : null}
    </div>
  );
}
