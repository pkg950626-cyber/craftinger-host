import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useSite } from '../../site.jsx';
import { api, money, date, label } from '../../api.js';
import {
  Icon, Btn, Card, Badge, tone, Alert, Loading, Empty, Field, Input, Select, Textarea, Switch,
  Modal, useToast, PageHeader, Tabs, ErrorBox,
} from '../../ui.jsx';
import { useRows, AdminTable, Toolbar, Search, Bool, Group, FormGrid } from './lib.jsx';

function useForm(initial) {
  const [values, setValues] = useState(initial);
  const set = (key) => (e) => {
    const value = e && e.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e;
    setValues((v) => ({ ...v, [key]: value }));
  };
  const patch = (next) => setValues((v) => ({ ...v, ...next }));
  const reset = (next) => setValues(next || initial);
  return { values, set, patch, reset, setValues };
}

function proofUrl(p) {
  const value = p.proof_url || p.proof_path || p.proof || p.attachment;
  return typeof value === 'string' && value ? value : '';
}

/* ------------------------------------------------------------------ orders */

export function OrdersPage() {
  const { currency } = useSite();
  const toast = useToast();
  const { rows, data, loading, error, reload } = useRows('/admin/orders');
  const statuses = data?.statuses || ['pending', 'payment_submitted', 'approved', 'processing', 'active', 'suspended', 'cancelled', 'refunded'];
  const [status, setStatus] = useState('');
  const [query, setQuery] = useState('');
  const [detailId, setDetailId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [busy, setBusy] = useState(false);

  const filtered = rows.filter((o) => {
    const q = query.trim().toLowerCase();
    return (!status || o.status === status)
      && (!q || [o.number, o.email, o.customer_name, o.plan_name].some((v) => String(v || '').toLowerCase().includes(q)));
  });

  const openDetail = useCallback(async (id) => {
    setDetailId(id);
    setDetail(null);
    try {
      const res = await api(`/admin/orders/${id}`);
      setDetail(res);
    } catch (err) {
      toast.error(err.message);
      setDetailId(null);
    }
  }, [toast]);

  const act = async (fn, message) => {
    setBusy(true);
    try {
      const res = await fn();
      toast.success(res?.message || message);
      await reload();
      if (detailId) await openDetail(detailId);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Orders"
        sub="Approve payments, provision services and track every order state change."
        actions={<Btn icon="refresh" onClick={reload}>Refresh</Btn>}
      />

      <Toolbar>
        <Search value={query} onChange={setQuery} placeholder="Search order number, customer or plan…" />
        <Select value={status} onChange={(e) => setStatus(e.target.value)} style={{ maxWidth: 200 }}>
          <option value="">All statuses</option>
          {statuses.map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </Select>
        <span className="muted" style={{ fontSize: '0.8rem' }}>{filtered.length} orders</span>
      </Toolbar>

      <AdminTable
        loading={loading}
        error={error}
        onRetry={reload}
        rows={filtered}
        empty="No orders match this filter."
        cols={[
          { key: 'number', label: 'Order', render: (o) => (
            <div>
              <b>{o.number}</b>
              <div className="muted" style={{ fontSize: '0.76rem' }}>{date(o.created_at, true)}</div>
            </div>
          ) },
          { key: 'customer', label: 'Customer', render: (o) => (
            <div>
              <div>{o.customer_name || '—'}</div>
              <div className="muted" style={{ fontSize: '0.76rem' }}>{o.email}</div>
            </div>
          ) },
          { key: 'plan', label: 'Plan', render: (o) => (
            <div>
              <div>{o.plan_name || '—'}</div>
              <div className="muted" style={{ fontSize: '0.76rem' }}>{label(o.kind)} · {label(o.billing_cycle)}</div>
            </div>
          ) },
          { key: 'total', label: 'Total', render: (o) => (o.is_gift ? <Badge tone="info">Gift</Badge> : <b>{money(o.total, o.currency || currency)}</b>) },
          { key: 'status', label: 'Status', render: (o) => (
            <div>
              <Badge tone={tone(o.status)} dot>{label(o.status)}</Badge>
              {o.pending_payments ? <div className="muted" style={{ fontSize: '0.72rem' }}>{o.pending_payments} proof waiting</div> : null}
              {o.provision_state && o.provision_state !== 'manual' ? (
                <div className="muted" style={{ fontSize: '0.72rem' }}>{label(o.provision_state)}</div>
              ) : null}
            </div>
          ) },
          { key: 'actions', label: '', className: 'col-actions', render: (o) => (
            <div className="row">
              <Btn size="sm" icon="eye" onClick={() => openDetail(o.id)}>Open</Btn>
              {['pending', 'payment_submitted'].includes(o.status) ? (
                <Btn size="sm" variant="primary" icon="check" onClick={() => act(() => api(`/admin/orders/${o.id}/approve`, { method: 'POST', body: {} }), 'Order approved.')}>Approve</Btn>
              ) : null}
              {['approved', 'processing'].includes(o.status) ? (
                <Btn size="sm" icon="bolt" onClick={() => act(() => api(`/admin/orders/${o.id}/provision`, { method: 'POST' }), 'Provision request sent.')}>Provision</Btn>
              ) : null}
            </div>
          ) },
        ]}
      />

      <Modal
        open={Boolean(detailId)}
        onClose={() => { setDetailId(null); setDetail(null); }}
        wide
        title={detail ? `Order ${detail.order.number}` : 'Loading order…'}
        footer={detail ? (
          <>
            <Btn onClick={() => { setDetailId(null); setDetail(null); }}>Close</Btn>
            <Btn
              icon="bolt"
              loading={busy}
              onClick={() => act(() => api(`/admin/orders/${detail.order.id}/provision`, { method: 'POST' }), 'Provision request sent.')}
            >
              Provision
            </Btn>
            <Btn
              variant="primary"
              icon="check"
              loading={busy}
              onClick={() => act(() => api(`/admin/orders/${detail.order.id}/approve`, { method: 'POST', body: {} }), 'Order approved.')}
            >
              Approve payment
            </Btn>
          </>
        ) : null}
      >
        {!detail ? <Loading label="Loading order details…" /> : (
          <>
            <div className="detail-list">
              <div><span>Customer</span><b>{detail.order.customer_name} · {detail.order.email}</b></div>
              <div><span>Plan</span><b>{detail.order.plan_name || '—'} ({label(detail.order.kind)})</b></div>
              <div><span>Billing</span><b>{label(detail.order.billing_cycle)} · qty {detail.order.quantity}</b></div>
              <div><span>Total</span><b>{money(detail.order.total, detail.order.currency || currency)}</b></div>
              <div><span>Status</span><b><Badge tone={tone(detail.order.status)}>{label(detail.order.status)}</Badge></b></div>
              <div><span>Provisioning</span><b>{detail.order.provision_state ? label(detail.order.provision_state) : 'Not started'}</b></div>
              {detail.order.provision_message ? <div><span>Provider message</span><b>{detail.order.provision_message}</b></div> : null}
              {detail.order.is_gift ? <div><span>Gift reason</span><b>{detail.order.gift_reason || '—'}</b></div> : null}
            </div>

            <Group title="Change status">
              <FormGrid>
                <Field label="Order status">
                  <Select
                    value={detail.order.status}
                    onChange={(e) => act(() => api(`/admin/orders/${detail.order.id}/status`, { method: 'POST', body: { status: e.target.value, admin_note: detail.order.admin_note || '' } }), 'Status updated.')}
                  >
                    {statuses.map((s) => <option key={s} value={s}>{label(s)}</option>)}
                  </Select>
                </Field>
                <Field label="Staff note"><Input readOnly value={detail.order.admin_note || 'No note'} /></Field>
              </FormGrid>
            </Group>

            <Group title="Payment proofs">
              {detail.payments.length ? (
                <div className="detail-list">
                  {detail.payments.map((p) => (
                    <div key={p.id}>
                      <span>
                        {money(p.amount, p.currency || currency)} · {label(p.status)}
                        {p.reference ? ` · ${p.reference}` : ''}
                        {proofUrl(p) ? <> · <a href={proofUrl(p)} target="_blank" rel="noreferrer">View proof</a></> : null}
                      </span>
                      <b>{date(p.created_at, true)}</b>
                    </div>
                  ))}
                </div>
              ) : <Empty title="No payment submitted yet" />}
            </Group>

            <Group title="Service">
              {detail.service ? (
                <div className="detail-list">
                  <div><span>{detail.service.name}</span><b><Badge tone={tone(detail.service.status)}>{label(detail.service.status)}</Badge></b></div>
                  <div><span>Expires</span><b>{detail.service.expires_at ? date(detail.service.expires_at) : '—'}</b></div>
                </div>
              ) : <Empty title="No service created yet" />}
            </Group>
          </>
        )}
      </Modal>
    </>
  );
}

/* ---------------------------------------------------------------- payments */

export function PaymentsPage() {
  const { currency } = useSite();
  const toast = useToast();
  const { rows, loading, error, reload } = useRows('/admin/payments');
  const [status, setStatus] = useState('');
  const [modal, setModal] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const filtered = status ? rows.filter((p) => p.status === status) : rows;

  const review = async (payment, action) => {
    setBusy(true);
    try {
      await api(`/admin/payments/${payment.id}/${action}`, { method: 'POST', body: { note } });
      toast.success(action === 'approve' ? 'Payment approved and order updated.' : 'Payment rejected and customer notified.');
      setModal(null);
      setNote('');
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Payments"
        sub="Verify submitted proofs. A payment is never marked paid without your approval."
        actions={<Btn icon="refresh" onClick={reload}>Refresh</Btn>}
      />
      <Toolbar>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} style={{ maxWidth: 200 }}>
          <option value="">All payments</option>
          {['submitted', 'approved', 'rejected'].map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </Select>
        <span className="muted" style={{ fontSize: '0.8rem' }}>{filtered.length} records</span>
      </Toolbar>

      <AdminTable
        loading={loading}
        error={error}
        onRetry={reload}
        rows={filtered}
        empty="No payments to review."
        cols={[
          { key: 'order', label: 'Order', render: (p) => (
            <div>
              <b>{p.order_number || `#${p.order_id}`}</b>
              <div className="muted" style={{ fontSize: '0.76rem' }}>{date(p.created_at, true)}</div>
            </div>
          ) },
          { key: 'customer', label: 'Customer', render: (p) => p.email || '—' },
          { key: 'amount', label: 'Amount', render: (p) => <b>{money(p.amount, p.currency || currency)}</b> },
          { key: 'reference', label: 'Reference', render: (p) => p.reference || '—' },
          { key: 'proof', label: 'Proof', render: (p) => (proofUrl(p) ? <a href={proofUrl(p)} target="_blank" rel="noreferrer">Open proof</a> : '—') },
          { key: 'status', label: 'Status', render: (p) => <Badge tone={tone(p.status)} dot>{label(p.status)}</Badge> },
          { key: 'actions', label: '', className: 'col-actions', render: (p) => (
            p.status === 'submitted' ? (
              <div className="row">
                <Btn size="sm" variant="primary" icon="check" onClick={() => { setNote(''); setModal({ payment: p, action: 'approve' }); }}>Approve</Btn>
                <Btn size="sm" variant="danger" icon="close" onClick={() => { setNote(''); setModal({ payment: p, action: 'reject' }); }}>Reject</Btn>
              </div>
            ) : <span className="muted" style={{ fontSize: '0.78rem' }}>{p.admin_note || 'Reviewed'}</span>
          ) },
        ]}
      />

      <Modal
        open={Boolean(modal)}
        onClose={() => setModal(null)}
        title={modal?.action === 'approve' ? 'Approve payment' : 'Reject payment'}
        footer={<>
          <Btn onClick={() => setModal(null)}>Cancel</Btn>
          <Btn variant={modal?.action === 'approve' ? 'primary' : 'danger'} loading={busy} onClick={() => review(modal.payment, modal.action)}>
            {modal?.action === 'approve' ? 'Approve payment' : 'Reject payment'}
          </Btn>
        </>}
      >
        <Alert tone={modal?.action === 'approve' ? 'info' : 'warning'}>
          {modal?.action === 'approve'
            ? 'Approving verifies the payment, marks the order approved and issues the invoice as paid.'
            : 'Rejecting returns the order to pending and sends your note to the customer. A note is required.'}
        </Alert>
        <div className="detail-list">
          <div><span>Order</span><b>{modal?.payment?.order_number}</b></div>
          <div><span>Amount</span><b>{money(modal?.payment?.amount, modal?.payment?.currency || currency)}</b></div>
          <div><span>Reference</span><b>{modal?.payment?.reference || '—'}</b></div>
        </div>
        <Field label={modal?.action === 'approve' ? 'Verification note (optional)' : 'Verification note (required)'}>
          <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Checked against the bank statement." />
        </Field>
      </Modal>
    </>
  );
}

/* --------------------------------------------------------- payment methods */

const EMPTY_METHOD = {
  name: '', type: 'manual', account_title: '', account_number: '', instructions: '',
  qr_image: '', logo: '', enabled: true, sort_order: 0,
};

/* Uploads a payment QR code or logo and stores the resulting server URL. */
function ImageUploadField({ label: fieldLabel, value, onChange, hint }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const send = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const body = new FormData();
      body.append('file', file);
      const res = await api('/admin/uploads', { method: 'POST', body });
      onChange(res.url);
      toast.success('Image uploaded.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Field label={fieldLabel} span={2} hint={hint}>
      <div className="stack" style={{ gap: '0.4rem' }}>
        <Input value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder="/uploads/… or https://…" />
        <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
          <input type="file" accept="image/*" onChange={(e) => send(e.target.files?.[0])} disabled={busy} />
          {busy ? <span className="tiny muted">Uploading…</span> : null}
          {value ? <Btn size="sm" variant="danger" icon="trash" onClick={() => onChange('')}>Remove</Btn> : null}
        </div>
        {value ? <img src={value} alt="" style={{ maxHeight: 90, borderRadius: 8, border: '1px solid var(--border)' }} /> : null}
      </div>
    </Field>
  );
}

export function PaymentMethodsPage() {
  const toast = useToast();
  const { rows, loading, error, reload } = useRows('/admin/payment-methods');
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const form = useForm(EMPTY_METHOD);

  const save = async () => {
    setBusy(true);
    try {
      if (modal === 'create') await api('/admin/payment-methods', { method: 'POST', body: form.values });
      else await api(`/admin/payment-methods/${modal.id}`, { method: 'PUT', body: form.values });
      toast.success('Payment method saved.');
      await reload();
      setModal(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Payment methods"
        sub="Add the real account details, then enable the method. A method without an account number cannot be enabled, so customers never see empty payment instructions."
        actions={<Btn variant="primary" icon="plus" onClick={() => { form.reset(EMPTY_METHOD); setModal('create'); }}>New method</Btn>}
      />

      <AdminTable
        loading={loading}
        error={error}
        onRetry={reload}
        rows={rows}
        empty="No payment methods configured. Customers cannot submit payments until you add one."
        cols={[
          { key: 'name', label: 'Method', render: (m) => (
            <div>
              <b>{m.name}</b>
              <div className="muted" style={{ fontSize: '0.76rem' }}>{label(m.type)}</div>
            </div>
          ) },
          { key: 'account_title', label: 'Account title', render: (m) => m.account_title || '—' },
          { key: 'account_number', label: 'Account / number', render: (m) => (m.account_number
            ? m.account_number
            : <Badge tone="warning">Needs details</Badge>) },
          { key: 'enabled', label: 'Enabled', render: (m) => <Bool value={m.enabled} /> },
          { key: 'actions', label: '', className: 'col-actions', render: (m) => (
            <div className="row">
              <Btn size="sm" icon="edit" onClick={() => { form.reset({ ...EMPTY_METHOD, ...m, enabled: Boolean(m.enabled) }); setModal(m); }}>Edit</Btn>
              <Btn size="sm" variant="danger" icon="trash" onClick={async () => {
                try {
                  const res = await api(`/admin/payment-methods/${m.id}`, { method: 'DELETE' });
                  toast.success(res.message || 'Payment method deleted.');
                  await reload();
                } catch (err) { toast.error(err.message); }
              }}>Delete</Btn>
            </div>
          ) },
        ]}
      />

      <Modal
        open={Boolean(modal)}
        onClose={() => setModal(null)}
        wide
        title={modal === 'create' ? 'New payment method' : 'Edit payment method'}
        footer={<><Btn onClick={() => setModal(null)}>Cancel</Btn><Btn variant="primary" onClick={save} loading={busy}>Save</Btn></>}
      >
        <FormGrid>
          <Field label="Display name"><Input value={form.values.name} onChange={form.set('name')} placeholder="Easypaisa" /></Field>
          <Field label="Type">
            <Select value={form.values.type} onChange={form.set('type')}>
              {['manual', 'easypaisa', 'jazzcash', 'bank', 'stripe', 'paypal', 'crypto'].map((t) => <option key={t} value={t}>{label(t)}</option>)}
            </Select>
          </Field>
          <Field label="Account title"><Input value={form.values.account_title} onChange={form.set('account_title')} /></Field>
          <Field label="Account number"><Input value={form.values.account_number} onChange={form.set('account_number')} /></Field>
          <ImageUploadField
            label="QR code image"
            hint="Upload the QR customers scan. Stored on the server, never a client secret."
            value={form.values.qr_image}
            onChange={(v) => form.patch({ qr_image: v })}
          />
          <ImageUploadField
            label="Method logo"
            hint="Optional logo shown beside this method."
            value={form.values.logo}
            onChange={(v) => form.patch({ logo: v })}
          />
          <Field label="Instructions" span={2} hint="Shown to the customer on the payment step.">
            <Textarea rows={3} value={form.values.instructions} onChange={form.set('instructions')} />
          </Field>
          <Field label="Sort order"><Input type="number" value={form.values.sort_order} onChange={form.set('sort_order')} /></Field>
          <Field label="Status"><Switch checked={form.values.enabled} onChange={(v) => form.patch({ enabled: v })} label="Available to customers" /></Field>
        </FormGrid>
      </Modal>
    </>
  );
}

/* ---------------------------------------------------------------- invoices */

export function InvoicesPage() {
  const { currency } = useSite();
  const toast = useToast();
  const { rows, loading, error, reload } = useRows('/admin/invoices');
  const users = useRows('/admin/users');
  const [modal, setModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const form = useForm({ user_id: '', amount: '', description: '', order_id: '' });

  const create = async () => {
    setBusy(true);
    try {
      const res = await api('/admin/invoices', { method: 'POST', body: { ...form.values, currency } });
      toast.success(`Invoice ${res.number} issued.`);
      setModal(false);
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Invoices"
        sub="Invoices are issued automatically for orders and can also be created manually."
        actions={<Btn variant="primary" icon="plus" onClick={() => { form.reset({ user_id: '', amount: '', description: '', order_id: '' }); setModal(true); }}>New invoice</Btn>}
      />

      <AdminTable
        loading={loading}
        error={error}
        onRetry={reload}
        rows={rows}
        empty="No invoices yet."
        cols={[
          { key: 'number', label: 'Invoice', render: (i) => (
            <div>
              <b>{i.number}</b>
              <div className="muted" style={{ fontSize: '0.76rem' }}>{date(i.created_at)}</div>
            </div>
          ) },
          { key: 'customer', label: 'Customer', render: (i) => i.email || '—' },
          { key: 'order', label: 'Order', render: (i) => i.order_number || '—' },
          { key: 'amount', label: 'Amount', render: (i) => <b>{money(i.amount, i.currency || currency)}</b> },
          { key: 'due', label: 'Due', render: (i) => (i.due_at ? date(i.due_at) : '—') },
          { key: 'status', label: 'Status', render: (i) => <Badge tone={tone(i.status)} dot>{label(i.status)}</Badge> },
          { key: 'actions', label: '', className: 'col-actions', render: (i) => (
            <Select
              value={i.status}
              style={{ minWidth: 130 }}
              aria-label={`Status for ${i.number}`}
              onChange={async (e) => {
                try {
                  await api(`/admin/invoices/${i.id}/status`, { method: 'POST', body: { status: e.target.value } });
                  toast.success('Invoice updated.');
                  await reload();
                } catch (err) { toast.error(err.message); }
              }}
            >
              {['unpaid', 'paid', 'void', 'refunded'].map((s) => <option key={s} value={s}>{label(s)}</option>)}
            </Select>
          ) },
        ]}
      />

      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title="Issue invoice"
        footer={<><Btn onClick={() => setModal(false)}>Cancel</Btn><Btn variant="primary" onClick={create} loading={busy}>Issue invoice</Btn></>}
      >
        <FormGrid>
          <Field label="Customer">
            <Select value={form.values.user_id} onChange={form.set('user_id')}>
              <option value="">Select a customer</option>
              {users.rows.map((u) => <option key={u.id} value={u.id}>{u.email}</option>)}
            </Select>
          </Field>
          <Field label={`Amount (${currency})`}><Input type="number" step="0.01" value={form.values.amount} onChange={form.set('amount')} /></Field>
          <Field label="Description" span={2}><Textarea rows={2} value={form.values.description} onChange={form.set('description')} /></Field>
        </FormGrid>
      </Modal>
    </>
  );
}

/* --------------------------------------------------------------- discounts */

const EMPTY_DISCOUNT = { code: '', type: 'percent', value: '', applies_to: 'all', max_uses: '', active: true, expires_at: '' };

export function DiscountsPage() {
  const toast = useToast();
  const { rows, loading, error, reload } = useRows('/admin/discounts');
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const form = useForm(EMPTY_DISCOUNT);

  const save = async () => {
    setBusy(true);
    try {
      if (modal === 'create') await api('/admin/discounts', { method: 'POST', body: form.values });
      else await api(`/admin/discounts/${modal.id}`, { method: 'PUT', body: form.values });
      toast.success('Coupon saved.');
      await reload();
      setModal(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Discounts & coupons"
        sub="Coupons are validated on the backend when a customer places an order."
        actions={<Btn variant="primary" icon="plus" onClick={() => { form.reset(EMPTY_DISCOUNT); setModal('create'); }}>New coupon</Btn>}
      />

      <AdminTable
        loading={loading}
        error={error}
        onRetry={reload}
        rows={rows}
        empty="No coupons yet."
        cols={[
          { key: 'code', label: 'Code', render: (d) => <b>{d.code}</b> },
          { key: 'value', label: 'Value', render: (d) => (d.type === 'percent' ? `${d.value}%` : d.value) },
          { key: 'applies_to', label: 'Applies to', render: (d) => label(d.applies_to) },
          { key: 'uses', label: 'Uses', render: (d) => `${d.used_count || 0}${d.max_uses ? ` / ${d.max_uses}` : ''}` },
          { key: 'expires_at', label: 'Expires', render: (d) => (d.expires_at ? date(d.expires_at) : 'Never') },
          { key: 'active', label: 'Active', render: (d) => <Bool value={d.active} /> },
          { key: 'actions', label: '', className: 'col-actions', render: (d) => (
            <div className="row">
              <Btn size="sm" icon="edit" onClick={() => { form.reset({ ...EMPTY_DISCOUNT, ...d, active: Boolean(d.active), expires_at: d.expires_at || '' }); setModal(d); }}>Edit</Btn>
              <Btn size="sm" variant="danger" icon="trash" onClick={async () => {
                try {
                  await api(`/admin/discounts/${d.id}`, { method: 'DELETE' });
                  toast.success('Coupon deleted.');
                  await reload();
                } catch (err) { toast.error(err.message); }
              }}>Delete</Btn>
            </div>
          ) },
        ]}
      />

      <Modal
        open={Boolean(modal)}
        onClose={() => setModal(null)}
        title={modal === 'create' ? 'New coupon' : `Edit ${modal?.code || ''}`}
        footer={<><Btn onClick={() => setModal(null)}>Cancel</Btn><Btn variant="primary" onClick={save} loading={busy}>Save</Btn></>}
      >
        <FormGrid>
          <Field label="Code" hint={modal !== 'create' ? 'Codes cannot be changed after creation.' : 'Letters and numbers.'}>
            <Input value={form.values.code} onChange={form.set('code')} disabled={modal !== 'create'} style={{ textTransform: 'uppercase' }} />
          </Field>
          <Field label="Type">
            <Select value={form.values.type} onChange={form.set('type')}>
              <option value="percent">Percentage</option>
              <option value="fixed">Fixed amount</option>
            </Select>
          </Field>
          <Field label="Value"><Input type="number" step="0.01" value={form.values.value} onChange={form.set('value')} /></Field>
          <Field label="Applies to">
            <Select value={form.values.applies_to} onChange={form.set('applies_to')}>
              {['all', 'game', 'vps', 'dedicated'].map((c) => <option key={c} value={c}>{label(c)}</option>)}
            </Select>
          </Field>
          <Field label="Max uses" hint="Blank for unlimited."><Input type="number" value={form.values.max_uses} onChange={form.set('max_uses')} /></Field>
          <Field label="Expires at" hint="YYYY-MM-DD HH:MM:SS"><Input value={form.values.expires_at} onChange={form.set('expires_at')} placeholder="2026-12-31 23:59:59" /></Field>
          <Field label="Status"><Switch checked={form.values.active} onChange={(v) => form.patch({ active: v })} label="Active" /></Field>
        </FormGrid>
      </Modal>
    </>
  );
}

/* ------------------------------------------------------------------- gifts */

export function GiftsPage() {
  const { currency } = useSite();
  const toast = useToast();
  const { rows, loading, error, reload } = useRows('/admin/gifts');
  const users = useRows('/admin/users');
  const plans = useRows('/admin/plans');
  const [busy, setBusy] = useState(false);
  const form = useForm({ user_id: '', plan_id: '', billing_cycle: 'monthly', duration_days: 30, reason: '' });

  const send = async () => {
    setBusy(true);
    try {
      const res = await api('/admin/gifts', { method: 'POST', body: form.values });
      toast.success(`Gift created for ${res.days} days.`);
      form.reset({ user_id: '', plan_id: '', billing_cycle: 'monthly', duration_days: 30, reason: '' });
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Free orders & gifts" sub="Grant a service at no cost with a recorded reason. Gifts are real orders and real services." />

      <Group title="Create a gift">
        <FormGrid>
          <Field label="Customer">
            <Select value={form.values.user_id} onChange={form.set('user_id')}>
              <option value="">Select a customer</option>
              {users.rows.map((u) => <option key={u.id} value={u.id}>{u.email}</option>)}
            </Select>
          </Field>
          <Field label="Plan">
            <Select value={form.values.plan_id} onChange={form.set('plan_id')}>
              <option value="">Select a plan</option>
              {plans.rows.map((p) => <option key={p.id} value={p.id}>{p.name} ({label(p.category)})</option>)}
            </Select>
          </Field>
          <Field label="Billing cycle">
            <Select value={form.values.billing_cycle} onChange={form.set('billing_cycle')}>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </Select>
          </Field>
          <Field label="Duration (days)"><Input type="number" value={form.values.duration_days} onChange={form.set('duration_days')} /></Field>
          <Field label="Reason" span={2} hint="Visible to the customer and written to the audit log.">
            <Input value={form.values.reason} onChange={form.set('reason')} placeholder="Loyalty gift" />
          </Field>
        </FormGrid>
        <div className="row" style={{ marginTop: '1rem' }}>
          <Btn variant="primary" icon="gift" onClick={send} loading={busy}>Create gift service</Btn>
        </div>
      </Group>

      <Group title="Gifted orders">
        <AdminTable
          loading={loading}
          error={error}
          onRetry={reload}
          rows={rows}
          empty="No gifts created yet."
          cols={[
            { key: 'number', label: 'Order', render: (g) => <b>{g.number}</b> },
            { key: 'customer', label: 'Customer', render: (g) => g.email || '—' },
            { key: 'plan', label: 'Plan', render: (g) => g.plan_name || '—' },
            { key: 'reason', label: 'Reason', render: (g) => g.gift_reason || '—' },
            { key: 'created', label: 'Created', render: (g) => date(g.created_at, true) },
            { key: 'status', label: 'Status', render: (g) => <Badge tone={tone(g.status)} dot>{label(g.status)}</Badge> },
            { key: 'actions', label: '', className: 'col-actions', render: (g) => (
              <Btn
                size="sm"
                variant="danger"
                icon="ban"
                disabled={g.status === 'cancelled'}
                onClick={async () => {
                  try {
                    await api(`/admin/gifts/${g.id}/revoke`, { method: 'POST', body: { reason: 'Revoked by staff' } });
                    toast.success('Gift revoked.');
                    await reload();
                  } catch (err) { toast.error(err.message); }
                }}
              >
                Revoke
              </Btn>
            ) },
          ]}
        />
      </Group>
    </>
  );
}

/* ----------------------------------------------------------------- tickets */

export function TicketsPage() {
  const toast = useToast();
  const { id: routeId } = useParams();
  const { rows, loading, error, reload } = useRows('/admin/tickets');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [search, setSearch] = useState('');
  const [active, setActive] = useState(null);
  const [detail, setDetail] = useState(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);

  const filtered = rows.filter((t) => {
    if (status && t.status !== status) return false;
    if (priority && t.priority !== priority) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const haystack = `${t.subject || ''} ${t.number || ''} ${t.email || ''} ${t.name || ''}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const open = async (id) => {
    setActive(id);
    setDetail(null);
    try {
      setDetail(await api(`/admin/tickets/${id}`));
    } catch (err) {
      toast.error(err.message);
      setActive(null);
    }
  };

  // Open the conversation directly when arriving from a notification deep link
  // (/admin/tickets/:id) instead of showing an empty panel.
  useEffect(() => {
    if (!routeId) return;
    const id = Number(routeId);
    if (Number.isFinite(id) && id > 0 && id !== active) open(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeId]);

  const sendReply = async () => {
    setBusy(true);
    try {
      await api(`/admin/tickets/${active}/reply`, { method: 'POST', body: { body: reply } });
      toast.success('Reply sent and the customer was notified.');
      setReply('');
      setDetail(await api(`/admin/tickets/${active}`));
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const setTicketStatus = async (next) => {
    try {
      await api(`/admin/tickets/${active}/status`, { method: 'POST', body: { status: next } });
      toast.success('Ticket status updated.');
      setDetail(await api(`/admin/tickets/${active}`));
      await reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <>
      <PageHeader title="Support inbox" sub="Every customer ticket, with full conversation history." />
      <Toolbar>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} style={{ maxWidth: 180 }} aria-label="Filter by status">
          <option value="">All statuses</option>
          {['open', 'pending', 'answered', 'closed'].map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </Select>
        <Select value={priority} onChange={(e) => setPriority(e.target.value)} style={{ maxWidth: 180 }} aria-label="Filter by priority">
          <option value="">All priorities</option>
          {['urgent', 'high', 'normal', 'low'].map((p) => <option key={p} value={p}>{label(p)}</option>)}
        </Select>
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search subject, ticket ID or customer"
          style={{ maxWidth: 300 }}
          aria-label="Search tickets"
        />
        <span className="muted" style={{ fontSize: '0.8rem' }}>{filtered.length} of {rows.length} tickets</span>
      </Toolbar>

      <div className="ticket-split">
        <div className="ticket-list">
          {loading ? <Loading label="Loading tickets…" /> : null}
          {error ? <ErrorBox error={error} onRetry={reload} /> : null}
          {!loading && !error && !filtered.length ? <Empty title="No tickets in this view" /> : null}
          {filtered.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`ticket-item ${active === t.id ? 'active' : ''}`}
              onClick={() => open(t.id)}
            >
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <b>{t.subject}</b>
                <Badge tone={tone(t.status)}>{label(t.status)}</Badge>
              </div>
              <div className="muted" style={{ fontSize: '0.76rem' }}>
                {t.number} · {t.email || '—'} · {t.message_count || 0} messages
              </div>
              <div className="muted" style={{ fontSize: '0.72rem' }}>
                {label(t.priority)} priority · updated {date(t.updated_at, true)}
              </div>
              {t.last_message ? <div className="ticket-snippet">{t.last_message}</div> : null}
            </button>
          ))}
        </div>

        <Card className="ticket-panel">
          {!active ? <Empty title="Select a ticket" >Choose a conversation to read and reply.</Empty> : null}
          {active && !detail ? <Loading label="Loading conversation…" /> : null}
          {detail ? (
            <>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <div>
                  <h3 style={{ margin: 0 }}>{detail.ticket.subject}</h3>
                  <div className="muted" style={{ fontSize: '0.78rem' }}>
                    {detail.ticket.number} · {detail.ticket.email} · {label(detail.ticket.priority)} priority
                  </div>
                </div>
                <Select value={detail.ticket.status} onChange={(e) => setTicketStatus(e.target.value)} style={{ maxWidth: 150 }} aria-label="Ticket status">
                  {['open', 'pending', 'answered', 'closed'].map((s) => <option key={s} value={s}>{label(s)}</option>)}
                </Select>
              </div>

              <div className="ticket-thread">
                {detail.messages.map((m) => (
                  <div key={m.id} className={`ticket-msg ${m.is_staff ? 'staff' : ''}`}>
                    <div className="row" style={{ justifyContent: 'space-between' }}>
                      <b>{m.author_name || (m.is_staff ? 'Staff' : 'Customer')}</b>
                      <span className="muted" style={{ fontSize: '0.72rem' }}>{date(m.created_at, true)}</span>
                    </div>
                    <p style={{ margin: '0.35rem 0 0', whiteSpace: 'pre-wrap' }}>{m.body}</p>
                    {m.attachments?.length ? (
                      <div className="row" style={{ marginTop: '0.4rem', flexWrap: 'wrap' }}>
                        {m.attachments.map((a) => (
                          <a key={a.url || a} href={a.url || a} target="_blank" rel="noreferrer" className="badge badge-info">
                            <Icon name="file" size={12} /> {a.name || 'Attachment'}
                          </a>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>

              <Field label="Reply as staff">
                <Textarea rows={4} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write your reply…" />
              </Field>
              <Btn variant="primary" icon="mail" onClick={sendReply} loading={busy} disabled={reply.trim().length < 2}>Send reply</Btn>
            </>
          ) : null}
        </Card>
      </div>
    </>
  );
}

/* ----------------------------------------------------------- notifications */

export function NotificationsPage() {
  const toast = useToast();
  const { rows, loading, error, reload } = useRows('/admin/notifications');
  const [busy, setBusy] = useState(false);
  const form = useForm({ title: '', body: '', audience: 'all', link: '/dashboard/notifications' });

  const announce = async () => {
    setBusy(true);
    try {
      const res = await api('/admin/announce', { method: 'POST', body: form.values });
      toast.success(`Announcement delivered to ${res.recipients} accounts.`);
      form.reset({ title: '', body: '', audience: 'all', link: '/dashboard/notifications' });
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Notifications" sub="Send announcements and review the notification stream." />

      <Group title="Send announcement">
        <FormGrid>
          <Field label="Title" span={2}><Input value={form.values.title} onChange={form.set('title')} /></Field>
          <Field label="Message" span={2}><Textarea rows={3} value={form.values.body} onChange={form.set('body')} /></Field>
          <Field label="Audience">
            <Select value={form.values.audience} onChange={form.set('audience')}>
              <option value="all">All active customers</option>
              <option value="admins">Staff accounts</option>
            </Select>
          </Field>
          <Field label="Link"><Input value={form.values.link} onChange={form.set('link')} /></Field>
        </FormGrid>
        <div className="row" style={{ marginTop: '1rem' }}>
          <Btn variant="primary" icon="announcement" onClick={announce} loading={busy}>Send announcement</Btn>
        </div>
      </Group>

      <Group title="Recent notifications">
        <AdminTable
          loading={loading}
          error={error}
          onRetry={reload}
          rows={rows}
          empty="No notifications yet."
          cols={[
            { key: 'title', label: 'Title', render: (n) => <b>{n.title}</b> },
            { key: 'body', label: 'Message', render: (n) => <span className="muted">{n.body || '—'}</span> },
            { key: 'type', label: 'Type', render: (n) => <Badge tone={tone(n.type)}>{label(n.type)}</Badge> },
            { key: 'created', label: 'Created', render: (n) => date(n.created_at, true) },
            { key: 'read', label: 'Read', render: (n) => <Bool value={n.read} /> },
            { key: 'actions', label: '', className: 'col-actions', render: (n) => (
              <Btn size="sm" variant="danger" icon="trash" onClick={async () => {
                try {
                  await api(`/admin/notifications/${n.id}`, { method: 'DELETE' });
                  toast.success('Notification deleted.');
                  await reload();
                } catch (err) { toast.error(err.message); }
              }}>Delete</Btn>
            ) },
          ]}
        />
      </Group>
    </>
  );
}
