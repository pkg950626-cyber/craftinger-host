import React, { useMemo, useState } from 'react';
import { Link, NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import { useSite } from '../../site.jsx';
import { api, money, date, label } from '../../api.js';
import {
  Icon, Btn, Card, Badge, tone, Alert, Loading, Empty, Field, Input, Select, Textarea, Switch,
  Modal, useToast, PageHeader, StatCard, ErrorBox,
} from '../../ui.jsx';
import { useRows, AdminTable, Toolbar, Search, Bool, Group, FormGrid, pickArray } from './lib.jsx';
import MobileNavToggle from '../../components/MobileNavToggle.jsx';
import {
  OrdersPage, PaymentsPage, PaymentMethodsPage, InvoicesPage, DiscountsPage, GiftsPage,
  TicketsPage, NotificationsPage,
} from './AdminSales.jsx';
import { ContentPage, SettingsPage, ThemePage, AuditPage, BackupsPage } from './AdminSettings.jsx';
import PreviewPage from './AdminPreview.jsx';
import '../../dashboard.css';
import './admin.css';

const NAV = [
  {
    group: 'Main',
    items: [
      { to: '/admin', end: true, icon: 'dashboard', label: 'Dashboard' },
      { to: '/admin/orders', icon: 'cart', label: 'Orders' },
      { to: '/admin/payments', icon: 'card', label: 'Payments' },
      { to: '/admin/invoices', icon: 'file', label: 'Invoices' },
    ],
  },
  {
    group: 'Catalog',
    items: [
      { to: '/admin/plans', icon: 'box', label: 'Products & Plans' },
      { to: '/admin/locations', icon: 'globe', label: 'Locations' },
    ],
  },
  {
    group: 'Infrastructure',
    items: [
      { to: '/admin/providers', icon: 'plug', label: 'Provider Integrations' },
      { to: '/admin/nodes', icon: 'server', label: 'Nodes' },
      { to: '/admin/services', icon: 'layers', label: 'Services' },
    ],
  },
  {
    group: 'People',
    items: [
      { to: '/admin/users', icon: 'users', label: 'Users' },
      { to: '/admin/roles', icon: 'shield', label: 'Roles & Permissions' },
      { to: '/admin/tickets', icon: 'ticket', label: 'Support Inbox' },
      { to: '/admin/notifications', icon: 'bell', label: 'Notifications' },
    ],
  },
  {
    group: 'Billing',
    items: [
      { to: '/admin/payment-methods', icon: 'wallet', label: 'Payment Methods' },
      { to: '/admin/discounts', icon: 'tag', label: 'Discounts' },
      { to: '/admin/gifts', icon: 'gift', label: 'Free Orders & Gifts' },
    ],
  },
  {
    group: 'Website',
    items: [
      { to: '/admin/preview', icon: 'eye', label: 'Live Preview' },
      { to: '/admin/content', icon: 'edit', label: 'Content' },
      { to: '/admin/settings', icon: 'settings', label: 'Website Settings' },
      { to: '/admin/theme', icon: 'palette', label: 'Theme & Appearance' },
      { to: '/admin/audit', icon: 'list', label: 'Audit Logs' },
      { to: '/admin/backups', icon: 'database', label: 'Database & Backups' },
    ],
  },
];

export function useForm(initial) {
  const [values, setValues] = useState(initial);
  const set = (key) => (e) => {
    const value = e && e.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e;
    setValues((v) => ({ ...v, [key]: value }));
  };
  const patch = (next) => setValues((v) => ({ ...v, ...next }));
  const reset = (next) => setValues(next || initial);
  return { values, set, patch, reset, setValues };
}

/* ------------------------------------------------------------------ shell */

export default function AdminApp() {
  const { user, setUser, general } = useSite();
  const navigate = useNavigate();
  const toast = useToast();

  const logout = async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {
      /* session may already be gone */
    }
    setUser(null);
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <MobileNavToggle label="Open owner navigation" />
      <aside className="app-side">
        <Link to="/admin" className="app-brand">
          <span className="logo-mark">C</span>
          <span>
            <b>{general.siteName || 'CRAFTINGER'}</b>
            <small>Owner panel</small>
          </span>
        </Link>
        <nav className="app-nav">
          {NAV.map((section) => (
            <div key={section.group}>
              <div className="nav-section">{section.group}</div>
              {section.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  data-icon={item.icon}
                  className={({ isActive }) => `app-link ${isActive ? 'active' : ''}`}
                >
                  <Icon name={item.icon} size={16} />
                  {item.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="app-side-foot">
          <Link className="app-link" to="/" target="_blank" rel="noreferrer"><Icon name="globe" size={16} />View website</Link>
          <Link className="app-link" to="/dashboard"><Icon name="user" size={16} />My dashboard</Link>
          <button type="button" className="app-link" onClick={logout}><Icon name="logout" size={16} />Sign out</button>
        </div>
      </aside>

      <main className="app-main">
        <div className="app-top">
          <div className="app-top-title">
            <Icon name="shield" size={16} />
            <span>Owner control panel</span>
          </div>
          <div className="app-top-user">
            <span className="hide-sm">{user?.email}</span>
            <Badge tone="success" dot>{user?.is_super_owner ? 'Super owner' : user?.role_name || 'Staff'}</Badge>
          </div>
        </div>

        <div className="app-body">
          <Routes>
            <Route index element={<Overview />} />
            <Route path="users" element={<UsersPage />} />
            <Route path="roles" element={<RolesPage />} />
            <Route path="plans" element={<PlansPage />} />
            <Route path="locations" element={<LocationsPage />} />
            <Route path="providers" element={<ProvidersPage />} />
            <Route path="nodes" element={<NodesPage />} />
            <Route path="services" element={<ServicesPage />} />
            <Route path="orders" element={<OrdersPage />} />
            <Route path="payments" element={<PaymentsPage />} />
            <Route path="payment-methods" element={<PaymentMethodsPage />} />
            <Route path="invoices" element={<InvoicesPage />} />
            <Route path="discounts" element={<DiscountsPage />} />
            <Route path="gifts" element={<GiftsPage />} />
            <Route path="tickets" element={<TicketsPage />} />
            {/* Deep links from ticket notifications: /admin/tickets/:id */}
            <Route path="tickets/:id" element={<TicketsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="content" element={<ContentPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="theme" element={<ThemePage />} />
            <Route path="audit" element={<AuditPage />} />
            <Route path="preview" element={<PreviewPage />} />
            <Route path="backups" element={<BackupsPage />} />
            <Route path="*" element={<Empty title="Unknown panel page" />} />
          </Routes>
        </div>
      </main>
    </div>
  );
}

/* --------------------------------------------------------------- overview */

const STAT_LABELS = {
  users: 'Total users',
  customers: 'Active customers',
  services: 'Services',
  activeServices: 'Active services',
  orders: 'Orders',
  pendingOrders: 'Pending orders',
  payments: 'Payments',
  pendingPayments: 'Payments to verify',
  revenue: 'Verified revenue',
  monthRevenue: 'Revenue this month',
  tickets: 'Tickets',
  openTickets: 'Open tickets',
  nodes: 'Nodes',
  onlineNodes: 'Reachable nodes',
  plans: 'Plans',
  pendingServices: 'Services provisioning',
  suspendedServices: 'Suspended services',
};

function Overview() {
  const { currency } = useSite();
  const { data, loading, error, reload } = useRows('/admin/overview');
  const stats = data?.stats || {};
  const recent = pickArray(data, 'recentOrders', 'orders');
  const payments = pickArray(data, 'pendingPayments', 'payments');

  const cards = useMemo(
    () => Object.keys(STAT_LABELS)
      .filter((key) => stats[key] !== undefined)
      .map((key) => ({
        key,
        label: STAT_LABELS[key],
        value: /revenue/i.test(key) ? money(stats[key], currency) : stats[key],
      })),
    [stats, currency],
  );

  if (loading) return <Loading label="Loading dashboard…" />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;

  return (
    <>
      <PageHeader
        title="Platform overview"
        sub="Live figures read from the database. Nothing on this page is simulated."
        actions={<Btn to="/admin/orders" variant="primary" icon="cart">Review orders</Btn>}
      />

      {cards.length ? (
        <div className="overview-grid">
          {cards.map((c) => <StatCard key={c.key} k={c.label} v={c.value} />)}
        </div>
      ) : (
        <Alert tone="info">No statistics are available yet. Create plans and orders to populate this dashboard.</Alert>
      )}

      <div className="admin-two">
        <Group title="Recent orders" actions={<Btn size="sm" to="/admin/orders">All orders</Btn>}>
          {recent.length ? (
            <div className="detail-list">
              {recent.slice(0, 8).map((o) => (
                <div key={o.id}>
                  <span>{o.number || `#${o.id}`} · {o.plan_name || o.planName || o.kind}</span>
                  <b><Badge tone={tone(o.status)}>{label(o.status)}</Badge></b>
                </div>
              ))}
            </div>
          ) : <Empty title="No orders yet" />}
        </Group>

        <Group title="Payments awaiting verification" actions={<Btn size="sm" to="/admin/payments">Open payments</Btn>}>
          {payments.length ? (
            <div className="detail-list">
              {payments.slice(0, 8).map((p) => (
                <div key={p.id}>
                  <span>{p.reference || p.order_number || `Payment #${p.id}`}</span>
                  <b>{money(p.amount, currency)}</b>
                </div>
              ))}
            </div>
          ) : <Empty title="No payments waiting" />}
        </Group>
      </div>

      <Group title="Shortcuts">
        <div className="quick-grid">
          <Link className="quick-link" to="/admin/plans"><Icon name="box" size={16} />Create or edit plans</Link>
          <Link className="quick-link" to="/admin/theme"><Icon name="palette" size={16} />Change the website theme</Link>
          <Link className="quick-link" to="/admin/settings"><Icon name="settings" size={16} />Website settings</Link>
          <Link className="quick-link" to="/admin/nodes"><Icon name="server" size={16} />Connect a node</Link>
          <Link className="quick-link" to="/admin/tickets"><Icon name="ticket" size={16} />Answer support tickets</Link>
          <Link className="quick-link" to="/admin/gifts"><Icon name="gift" size={16} />Gift a service</Link>
        </div>
      </Group>
    </>
  );
}

/* ------------------------------------------------------------------ users */

const USER_STATUSES = ['active', 'suspended', 'pending'];

function UsersPage() {
  const { currency, user: me } = useSite();
  const toast = useToast();
  const { rows, data, loading, error, reload } = useRows('/admin/users');
  const roles = useRows('/admin/roles');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [temp, setTemp] = useState('');
  const form = useForm({ name: '', email: '', password: '', role_id: '' });
  const wallet = useForm({ amount: '', note: '' });

  const roleList = roles.rows;
  const filtered = rows.filter((u) => {
    const q = query.trim().toLowerCase();
    const matchQ = !q || [u.name, u.email, u.role_name].some((v) => String(v || '').toLowerCase().includes(q));
    const matchS = !status || u.status === status;
    return matchQ && matchS;
  });

  const act = async (fn, message) => {
    setBusy(true);
    try {
      await fn();
      toast.success(message);
      await reload();
      setModal(null);
      setTemp('');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const saveUser = () => {
    if (modal === 'create') {
      return act(
        () => api('/admin/users', { method: 'POST', body: { ...form.values, role_id: form.values.role_id || null } }),
        'User account created.',
      );
    }
    return act(
      () => api(`/admin/users/${modal.id}`, { method: 'PUT', body: { name: form.values.name, email: form.values.email } }),
      'User updated.',
    );
  };

  return (
    <>
      <PageHeader
        title="User management"
        sub="Accounts, roles, wallet credit and access revocation."
        actions={<Btn variant="primary" icon="plus" onClick={() => { form.reset({ name: '', email: '', password: '', role_id: '' }); setModal('create'); }}>New user</Btn>}
      />

      <Toolbar>
        <Search value={query} onChange={setQuery} placeholder="Search name, email or role…" />
        <Select value={status} onChange={(e) => setStatus(e.target.value)} style={{ maxWidth: 170 }}>
          <option value="">All statuses</option>
          {USER_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </Select>
        <span className="muted" style={{ fontSize: '0.8rem' }}>{filtered.length} of {rows.length} accounts</span>
      </Toolbar>

      <AdminTable
        loading={loading}
        error={error}
        onRetry={reload}
        rows={filtered}
        empty="No accounts match this filter."
        cols={[
          { key: 'name', label: 'Customer', render: (u) => (
            <div>
              <b>{u.name || '—'}</b>
              <div className="muted" style={{ fontSize: '0.78rem' }}>{u.email}</div>
            </div>
          ) },
          { key: 'role', label: 'Role', render: (u) => (
            <Select
              value={u.role_id || ''}
              onChange={(e) => act(() => api(`/admin/users/${u.id}/role`, { method: 'POST', body: { role_id: Number(e.target.value) } }), 'Role updated.')}
              style={{ minWidth: 140 }}
              aria-label={`Role for ${u.email}`}
            >
              <option value="">No role</option>
              {roleList.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </Select>
          ) },
          { key: 'status', label: 'Status', render: (u) => (
            <span className="pill-row">
              <Badge tone={tone(u.status)} dot>{label(u.status)}</Badge>
              {u.is_super_owner ? <Badge tone="success">Super owner</Badge> : null}
            </span>
          ) },
          { key: 'wallet', label: 'Wallet', render: (u) => money(u.wallet_balance || 0, currency) },
          { key: 'last_login_at', label: 'Last login', render: (u) => (u.last_login_at ? date(u.last_login_at, true) : 'Never') },
          { key: 'actions', label: '', className: 'col-actions', render: (u) => (
            <div className="row">
              <Btn size="sm" icon="edit" onClick={() => { form.reset({ name: u.name || '', email: u.email, password: '', role_id: u.role_id || '' }); setModal(u); }}>Edit</Btn>
              <Btn size="sm" icon="wallet" onClick={() => { wallet.reset({ amount: '', note: '' }); setModal({ wallet: u }); }}>Credit</Btn>
              <Btn
                size="sm"
                icon={u.status === 'suspended' ? 'check' : 'ban'}
                onClick={() => act(
                  () => api(`/admin/users/${u.id}/status`, { method: 'POST', body: { status: u.status === 'suspended' ? 'active' : 'suspended' } }),
                  u.status === 'suspended' ? 'Account restored.' : 'Account suspended.',
                )}
              >
                {u.status === 'suspended' ? 'Restore' : 'Suspend'}
              </Btn>
              <Btn
                size="sm"
                icon="key"
                onClick={() => act(async () => {
                  const res = await api(`/admin/users/${u.id}/reset-password`, { method: 'POST' });
                  setTemp(res.temporaryPassword);
                  setModal({ password: u });
                }, 'Temporary password generated.')}
              >
                Reset
              </Btn>
              {u.admin_access || u.role_id ? (
                <Btn
                  size="sm"
                  variant="danger"
                  icon="shield"
                  disabled={u.is_super_owner || u.id === me?.id}
                  onClick={() => act(() => api(`/admin/users/${u.id}/revoke-admin`, { method: 'POST' }), 'Admin access revoked.')}
                >
                  Revoke
                </Btn>
              ) : null}
            </div>
          ) },
        ]}
      />

      <Modal
        open={modal === 'create' || (modal && !modal.wallet && !modal.password)}
        onClose={() => setModal(null)}
        title={modal === 'create' ? 'Create user account' : 'Edit user'}
        footer={<><Btn onClick={() => setModal(null)}>Cancel</Btn><Btn variant="primary" onClick={saveUser} loading={busy}>Save</Btn></>}
      >
        <FormGrid>
          <Field label="Full name"><Input value={form.values.name} onChange={form.set('name')} /></Field>
          <Field label="Email address"><Input type="email" value={form.values.email} onChange={form.set('email')} /></Field>
          {modal === 'create' ? (
            <>
              <Field label="Temporary password" hint="At least 8 characters."><Input type="text" value={form.values.password} onChange={form.set('password')} /></Field>
              <Field label="Role">
                <Select value={form.values.role_id} onChange={form.set('role_id')}>
                  <option value="">Customer (no admin access)</option>
                  {roleList.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </Select>
              </Field>
            </>
          ) : null}
        </FormGrid>
      </Modal>

      <Modal
        open={Boolean(modal && modal.wallet)}
        onClose={() => setModal(null)}
        title={`Wallet credit — ${modal?.wallet?.email || ''}`}
        footer={<>
          <Btn onClick={() => setModal(null)}>Cancel</Btn>
          <Btn
            variant="primary"
            loading={busy}
            onClick={() => act(() => api(`/admin/users/${modal.wallet.id}/wallet`, { method: 'POST', body: wallet.values }), 'Wallet updated.')}
          >
            Apply
          </Btn>
        </>}
      >
        <Alert tone="info">Use a negative amount to deduct credit. Every adjustment is written to the audit log.</Alert>
        <FormGrid>
          <Field label="Amount"><Input type="number" step="0.01" value={wallet.values.amount} onChange={wallet.set('amount')} /></Field>
          <Field label="Note"><Input value={wallet.values.note} onChange={wallet.set('note')} placeholder="Reason for the adjustment" /></Field>
        </FormGrid>
      </Modal>

      <Modal
        open={Boolean(modal && modal.password)}
        onClose={() => { setModal(null); setTemp(''); }}
        title="Temporary password"
        footer={<Btn variant="primary" onClick={() => { setModal(null); setTemp(''); }}>Done</Btn>}
      >
        <Alert tone="warning" title="Share this once">
          The user must change this password after signing in.
        </Alert>
        <Input readOnly value={temp} onFocus={(e) => e.target.select()} />
      </Modal>
    </>
  );
}

/* ------------------------------------------------------------------ roles */

function parsePerms(role) {
  if (Array.isArray(role?.permissions)) return role.permissions;
  try {
    const parsed = JSON.parse(role?.permissions || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function RolesPage() {
  const toast = useToast();
  const { rows, data, loading, error, reload } = useRows('/admin/roles');
  const allPermissions = data?.allPermissions || [];
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const form = useForm({ name: '', description: '', permissions: [] });

  const openNew = () => {
    form.reset({ name: '', description: '', permissions: [] });
    setModal('create');
  };

  const toggle = (key) => {
    const current = form.values.permissions;
    form.patch({ permissions: current.includes(key) ? current.filter((p) => p !== key) : [...current, key] });
  };

  const save = async () => {
    setBusy(true);
    try {
      if (modal === 'create') {
        await api('/admin/roles', { method: 'POST', body: form.values });
      } else {
        await api(`/admin/roles/${modal.id}`, { method: 'PUT', body: form.values });
      }
      toast.success('Role saved.');
      await reload();
      setModal(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (role) => {
    setBusy(true);
    try {
      await api(`/admin/roles/${role.id}`, { method: 'DELETE' });
      toast.success('Role deleted.');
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
        title="Roles & permissions"
        sub="Every permission is enforced by the backend on each request."
        actions={<Btn variant="primary" icon="plus" onClick={openNew}>New role</Btn>}
      />

      <AdminTable
        loading={loading}
        error={error}
        onRetry={reload}
        rows={rows}
        empty="No roles defined."
        cols={[
          { key: 'name', label: 'Role', render: (r) => (
            <div>
              <b>{r.name}</b>
              {r.is_system ? <div className="muted" style={{ fontSize: '0.75rem' }}>Built-in</div> : null}
            </div>
          ) },
          { key: 'description', label: 'Description', render: (r) => r.description || '—' },
          { key: 'permissions', label: 'Permissions', render: (r) => {
            const perms = parsePerms(r);
            return <span className="pill-row">{perms.slice(0, 4).map((p) => <Badge key={p} tone="info">{p}</Badge>)}{perms.length > 4 ? <Badge>+{perms.length - 4}</Badge> : null}</span>;
          } },
          { key: 'users', label: 'Users', render: (r) => r.user_count ?? '—' },
          { key: 'actions', label: '', className: 'col-actions', render: (r) => (
            <div className="row">
              <Btn size="sm" icon="edit" onClick={() => { form.reset({ name: r.name, description: r.description || '', permissions: parsePerms(r) }); setModal(r); }}>Edit</Btn>
              {!r.is_system ? <Btn size="sm" variant="danger" icon="trash" onClick={() => remove(r)}>Delete</Btn> : null}
            </div>
          ) },
        ]}
      />

      <Modal
        open={Boolean(modal)}
        onClose={() => setModal(null)}
        title={modal === 'create' ? 'Create role' : 'Edit role'}
        wide
        footer={<><Btn onClick={() => setModal(null)}>Cancel</Btn><Btn variant="primary" onClick={save} loading={busy}>Save role</Btn></>}
      >
        <FormGrid>
          <Field label="Role name"><Input value={form.values.name} onChange={form.set('name')} /></Field>
          <Field label="Description"><Input value={form.values.description} onChange={form.set('description')} /></Field>
        </FormGrid>
        <Field label="Permissions" hint="Only super owners can grant role-management permissions.">
          <div className="perm-grid">
            {allPermissions.map((p) => {
              const key = typeof p === 'string' ? p : p.key;
              const text = typeof p === 'string' ? p : p.label || p.key;
              return (
                <label className="perm-row" key={key}>
                  <input type="checkbox" checked={form.values.permissions.includes(key)} onChange={() => toggle(key)} />
                  <span>{text}</span>
                </label>
              );
            })}
          </div>
        </Field>
      </Modal>
    </>
  );
}

/* ------------------------------------------------------------------ plans */

const EMPTY_PLAN = {
  category: 'game', game_slug: '', game_name: '', name: '', slug: '', description: '',
  price_monthly: '', price_yearly: '', setup_fee: 0, discount_percent: 0,
  ram_mb: '', cpu_cores: '', cpu_desc: '', storage_gb: '', storage_type: 'NVMe',
  bandwidth_tb: '', network_speed: '', player_slots: '', ipv4_count: 1, os_options: '',
  location_id: '', stock: '', featured: false, active: true, sort_order: 0,
};

function PlansPage() {
  const { currency } = useSite();
  const toast = useToast();
  const { rows, loading, error, reload } = useRows('/admin/plans');
  const locations = useRows('/admin/locations');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const form = useForm(EMPTY_PLAN);

  const filtered = rows.filter((p) => {
    const q = query.trim().toLowerCase();
    return (!category || p.category === category)
      && (!q || [p.name, p.game_name, p.slug].some((v) => String(v || '').toLowerCase().includes(q)));
  });

  const openPlan = (plan) => {
    form.reset(plan ? {
      ...EMPTY_PLAN,
      ...plan,
      os_options: Array.isArray(plan.os_options) ? plan.os_options.join(', ') : String(plan.os_options || ''),
      featured: Boolean(plan.featured),
      active: Boolean(plan.active),
    } : EMPTY_PLAN);
    setModal(plan || 'create');
  };

  const save = async () => {
    setBusy(true);
    const body = {
      ...form.values,
      os_options: String(form.values.os_options || '').split(',').map((s) => s.trim()).filter(Boolean),
      location_id: form.values.location_id || null,
    };
    try {
      if (modal === 'create') await api('/admin/plans', { method: 'POST', body });
      else await api(`/admin/plans/${modal.id}`, { method: 'PUT', body });
      toast.success('Plan saved.');
      await reload();
      setModal(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const duplicate = async (plan) => {
    try {
      await api(`/admin/plans/${plan.id}/duplicate`, { method: 'POST' });
      toast.success('Plan duplicated.');
      await reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const remove = async (plan) => {
    try {
      const res = await api(`/admin/plans/${plan.id}`, { method: 'DELETE' });
      toast.success(res.disabled ? 'Plan has orders, so it was disabled instead.' : 'Plan deleted.');
      await reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <>
      <PageHeader
        title="Products & plans"
        sub="Game, VPS and dedicated plans. Only active plans with stock appear on the website."
        actions={<Btn variant="primary" icon="plus" onClick={() => openPlan(null)}>New plan</Btn>}
      />

      <Toolbar>
        <Search value={query} onChange={setQuery} placeholder="Search plans…" />
        <Select value={category} onChange={(e) => setCategory(e.target.value)} style={{ maxWidth: 170 }}>
          <option value="">All categories</option>
          <option value="game">Game hosting</option>
          <option value="vps">VPS</option>
          <option value="dedicated">Dedicated</option>
        </Select>
        <span className="muted" style={{ fontSize: '0.8rem' }}>{filtered.length} plans</span>
      </Toolbar>

      <AdminTable
        loading={loading}
        error={error}
        onRetry={reload}
        rows={filtered}
        empty="No plans yet. Create your first plan to start selling."
        cols={[
          { key: 'name', label: 'Plan', render: (p) => (
            <div>
              <b>{p.name}</b>
              <div className="muted" style={{ fontSize: '0.76rem' }}>
                {label(p.category)}{p.game_name ? ` · ${p.game_name}` : ''} · {p.slug}
              </div>
            </div>
          ) },
          { key: 'price', label: 'Price', render: (p) => (
            <div>
              <b>{money(p.price_monthly, currency)}</b>
              <div className="muted" style={{ fontSize: '0.75rem' }}>/mo · {money(p.price_yearly, currency)}/yr</div>
            </div>
          ) },
          { key: 'specs', label: 'Specs', render: (p) => (
            <span className="muted" style={{ fontSize: '0.78rem' }}>
              {[p.ram_mb ? `${Math.round(p.ram_mb / 1024 * 10) / 10} GB RAM` : null, p.cpu_cores ? `${p.cpu_cores} vCPU` : null, p.storage_gb ? `${p.storage_gb} GB` : null]
                .filter(Boolean).join(' · ') || '—'}
            </span>
          ) },
          { key: 'stock', label: 'Stock', render: (p) => (p.stock === null || p.stock === undefined ? <Badge tone="info">Unlimited</Badge> : p.stock > 0 ? `${p.stock}` : <Badge tone="danger">Out</Badge>) },
          { key: 'status', label: 'Status', render: (p) => (
            <span className="pill-row">
              <Badge tone={p.active ? 'success' : 'neutral'}>{p.active ? 'Active' : 'Disabled'}</Badge>
              {p.featured ? <Badge tone="info">Featured</Badge> : null}
            </span>
          ) },
          { key: 'actions', label: '', className: 'col-actions', render: (p) => (
            <div className="row">
              <Btn size="sm" icon="edit" onClick={() => openPlan(p)}>Edit</Btn>
              <Btn size="sm" icon="copy" onClick={() => duplicate(p)}>Duplicate</Btn>
              <Btn size="sm" variant="danger" icon="trash" onClick={() => remove(p)}>Delete</Btn>
            </div>
          ) },
        ]}
      />

      <Modal
        open={Boolean(modal)}
        onClose={() => setModal(null)}
        wide
        title={modal === 'create' ? 'Create plan' : 'Edit plan'}
        footer={<><Btn onClick={() => setModal(null)}>Cancel</Btn><Btn variant="primary" onClick={save} loading={busy}>Save plan</Btn></>}
      >
        <FormGrid>
          <Field label="Plan name"><Input value={form.values.name} onChange={form.set('name')} placeholder="Minecraft Iron" /></Field>
          <Field label="Slug" hint="Leave blank to generate from the name."><Input value={form.values.slug} onChange={form.set('slug')} /></Field>
          <Field label="Category">
            <Select value={form.values.category} onChange={form.set('category')}>
              <option value="game">Game hosting</option>
              <option value="vps">VPS</option>
              <option value="dedicated">Dedicated</option>
            </Select>
          </Field>
          <Field label="Game name" hint="Game plans only."><Input value={form.values.game_name} onChange={form.set('game_name')} /></Field>
          <Field label="Game slug"><Input value={form.values.game_slug} onChange={form.set('game_slug')} placeholder="minecraft-java" /></Field>
          <Field label="Location">
            <Select value={form.values.location_id} onChange={form.set('location_id')}>
              <option value="">Any location</option>
              {locations.rows.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </Select>
          </Field>
          <Field label={`Monthly price (${currency})`}><Input type="number" step="0.01" value={form.values.price_monthly} onChange={form.set('price_monthly')} /></Field>
          <Field label={`Yearly price (${currency})`}><Input type="number" step="0.01" value={form.values.price_yearly} onChange={form.set('price_yearly')} /></Field>
          <Field label="Setup fee"><Input type="number" step="0.01" value={form.values.setup_fee} onChange={form.set('setup_fee')} /></Field>
          <Field label="Discount %"><Input type="number" value={form.values.discount_percent} onChange={form.set('discount_percent')} /></Field>
          <Field label="RAM (MB)"><Input type="number" value={form.values.ram_mb} onChange={form.set('ram_mb')} /></Field>
          <Field label="CPU cores"><Input type="number" step="0.1" value={form.values.cpu_cores} onChange={form.set('cpu_cores')} /></Field>
          <Field label="CPU description"><Input value={form.values.cpu_desc} onChange={form.set('cpu_desc')} placeholder="Ryzen 9 7950X @ 5.7 GHz" /></Field>
          <Field label="Storage (GB)"><Input type="number" value={form.values.storage_gb} onChange={form.set('storage_gb')} /></Field>
          <Field label="Storage type"><Input value={form.values.storage_type} onChange={form.set('storage_type')} /></Field>
          <Field label="Bandwidth (TB)"><Input type="number" step="0.1" value={form.values.bandwidth_tb} onChange={form.set('bandwidth_tb')} /></Field>
          <Field label="Network speed"><Input value={form.values.network_speed} onChange={form.set('network_speed')} placeholder="1 Gbps" /></Field>
          <Field label="Player slots"><Input type="number" value={form.values.player_slots} onChange={form.set('player_slots')} /></Field>
          <Field label="IPv4 addresses"><Input type="number" value={form.values.ipv4_count} onChange={form.set('ipv4_count')} /></Field>
          <Field label="Operating systems" span={2} hint="Comma separated, e.g. Ubuntu 24.04, Debian 12.">
            <Input value={form.values.os_options} onChange={form.set('os_options')} />
          </Field>
          <Field label="Stock" hint="Leave blank for unlimited."><Input type="number" value={form.values.stock ?? ''} onChange={form.set('stock')} /></Field>
          <Field label="Sort order"><Input type="number" value={form.values.sort_order} onChange={form.set('sort_order')} /></Field>
          <Field label="Description" span={2}><Textarea rows={3} value={form.values.description} onChange={form.set('description')} /></Field>
          <Field label="Visibility">
            <div className="row" style={{ gap: '1rem' }}>
              <Switch checked={form.values.active} onChange={(v) => form.patch({ active: v })} label="Active" />
              <Switch checked={form.values.featured} onChange={(v) => form.patch({ featured: v })} label="Featured" />
            </div>
          </Field>
        </FormGrid>
      </Modal>
    </>
  );
}

/* -------------------------------------------------------------- locations */

function LocationsPage() {
  const toast = useToast();
  const { rows, loading, error, reload } = useRows('/admin/locations');
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const form = useForm({ name: '', city: '', country: '', region: '', flag: '', sort_order: 0, active: true });

  const save = async () => {
    setBusy(true);
    try {
      if (modal === 'create') await api('/admin/locations', { method: 'POST', body: form.values });
      else await api(`/admin/locations/${modal.id}`, { method: 'PUT', body: form.values });
      toast.success('Location saved.');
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
        title="Server locations"
        sub="Locations appear on plan pages, the homepage and the order form."
        actions={<Btn variant="primary" icon="plus" onClick={() => { form.reset({ name: '', city: '', country: '', region: '', flag: '', sort_order: 0, active: true }); setModal('create'); }}>New location</Btn>}
      />
      <AdminTable
        loading={loading}
        error={error}
        onRetry={reload}
        rows={rows}
        empty="No locations yet."
        cols={[
          { key: 'name', label: 'Location', render: (l) => <b>{l.flag ? `${l.flag} ` : ''}{l.name}</b> },
          { key: 'city', label: 'City' },
          { key: 'country', label: 'Country' },
          { key: 'region', label: 'Region' },
          { key: 'active', label: 'Active', render: (l) => <Bool value={l.active} /> },
          { key: 'actions', label: '', className: 'col-actions', render: (l) => (
            <div className="row">
              <Btn size="sm" icon="edit" onClick={() => { form.reset({ ...l, active: Boolean(l.active) }); setModal(l); }}>Edit</Btn>
              <Btn size="sm" variant="danger" icon="trash" onClick={async () => {
                try {
                  await api(`/admin/locations/${l.id}`, { method: 'DELETE' });
                  toast.success('Location deleted.');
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
        title={modal === 'create' ? 'New location' : 'Edit location'}
        footer={<><Btn onClick={() => setModal(null)}>Cancel</Btn><Btn variant="primary" onClick={save} loading={busy}>Save</Btn></>}
      >
        <FormGrid>
          <Field label="Name"><Input value={form.values.name} onChange={form.set('name')} placeholder="Frankfurt, Germany" /></Field>
          <Field label="City"><Input value={form.values.city} onChange={form.set('city')} /></Field>
          <Field label="Country"><Input value={form.values.country} onChange={form.set('country')} /></Field>
          <Field label="Region"><Input value={form.values.region} onChange={form.set('region')} placeholder="Europe" /></Field>
          <Field label="Flag emoji"><Input value={form.values.flag} onChange={form.set('flag')} placeholder="🇩🇪" /></Field>
          <Field label="Sort order"><Input type="number" value={form.values.sort_order} onChange={form.set('sort_order')} /></Field>
          <Field label="Status"><Switch checked={form.values.active} onChange={(v) => form.patch({ active: v })} label="Visible on website" /></Field>
        </FormGrid>
      </Modal>
    </>
  );
}

/* -------------------------------------------------------------- providers */

function ProvidersPage() {
  const toast = useToast();
  const { rows, data, loading, error, reload } = useRows('/admin/providers');
  const adapterTypes = data?.adapterTypes || [];
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const form = useForm({ name: '', adapter: 'manual', notes: '', active: true });

  const save = async () => {
    setBusy(true);
    try {
      if (modal === 'create') await api('/admin/providers', { method: 'POST', body: form.values });
      else await api(`/admin/providers/${modal.id}`, { method: 'PUT', body: form.values });
      toast.success('Provider saved.');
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
        title="Provider integrations"
        sub="Adapters translate panel actions into provider API calls. API keys are stored per node and never sent to the browser."
        actions={<Btn variant="primary" icon="plus" onClick={() => { form.reset({ name: '', adapter: 'manual', notes: '', active: true }); setModal('create'); }}>New provider</Btn>}
      />

      <Alert tone="info" title="How provisioning works">
        An order is only marked active after a real provider call succeeds, or after you approve it manually.
        Nothing is reported as online without verified provider data.
      </Alert>

      <AdminTable
        loading={loading}
        error={error}
        onRetry={reload}
        rows={rows}
        empty="No providers configured."
        cols={[
          { key: 'name', label: 'Provider', render: (p) => <b>{p.name}</b> },
          { key: 'adapter', label: 'Adapter', render: (p) => <Badge tone="info">{p.adapter || 'manual'}</Badge> },
          { key: 'notes', label: 'Notes', render: (p) => p.notes || '—' },
          { key: 'active', label: 'Active', render: (p) => <Bool value={p.active} /> },
          { key: 'actions', label: '', className: 'col-actions', render: (p) => (
            <div className="row">
              <Btn size="sm" icon="edit" onClick={() => { form.reset({ ...p, active: Boolean(p.active) }); setModal(p); }}>Edit</Btn>
              <Btn size="sm" variant="danger" icon="trash" onClick={async () => {
                try {
                  await api(`/admin/providers/${p.id}`, { method: 'DELETE' });
                  toast.success('Provider deleted.');
                  await reload();
                } catch (err) { toast.error(err.message); }
              }}>Delete</Btn>
            </div>
          ) },
        ]}
      />

      <Group title="Available adapters">
        <div className="detail-list">
          {adapterTypes.map((a) => (
            <div key={a.id}>
              <span><b>{a.label || a.name || a.id}</b> — {a.description || a.id}</span>
              <b>{a.id}</b>
            </div>
          ))}
          {!adapterTypes.length ? <Empty title="No adapters reported" /> : null}
        </div>
      </Group>

      <Modal
        open={Boolean(modal)}
        onClose={() => setModal(null)}
        title={modal === 'create' ? 'New provider' : 'Edit provider'}
        footer={<><Btn onClick={() => setModal(null)}>Cancel</Btn><Btn variant="primary" onClick={save} loading={busy}>Save</Btn></>}
      >
        <FormGrid>
          <Field label="Provider name"><Input value={form.values.name} onChange={form.set('name')} /></Field>
          <Field label="Adapter">
            <Select value={form.values.adapter} onChange={form.set('adapter')}>
              {adapterTypes.map((a) => <option key={a.id} value={a.id}>{a.label || a.id}</option>)}
              {!adapterTypes.length ? <option value="manual">manual</option> : null}
            </Select>
          </Field>
          <Field label="Notes" span={2}><Textarea rows={2} value={form.values.notes} onChange={form.set('notes')} /></Field>
          <Field label="Status"><Switch checked={form.values.active} onChange={(v) => form.patch({ active: v })} label="Enabled" /></Field>
        </FormGrid>
      </Modal>
    </>
  );
}

/* ------------------------------------------------------------------ nodes */

function NodesPage() {
  const toast = useToast();
  const { rows, data, loading, error, reload } = useRows('/admin/nodes');
  const providers = useRows('/admin/providers');
  const locations = useRows('/admin/locations');
  const adapterTypes = data?.adapterTypes || [];
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [test, setTest] = useState({});
  const form = useForm({
    name: '', provider_id: '', adapter: 'manual', hostname: '', api_endpoint: '', api_key: '',
    location_id: '', ram_mb: 0, cpu_cores: 0, storage_gb: 0, notes: '', active: true,
  });

  const save = async () => {
    setBusy(true);
    try {
      const body = { ...form.values, provider_id: form.values.provider_id || null, location_id: form.values.location_id || null };
      if (modal === 'create') await api('/admin/nodes', { method: 'POST', body });
      else await api(`/admin/nodes/${modal.id}`, { method: 'PUT', body });
      toast.success('Node saved.');
      await reload();
      setModal(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const runTest = async (node) => {
    setTest((t) => ({ ...t, [node.id]: { busy: true } }));
    try {
      const res = await api(`/admin/nodes/${node.id}/test`, { method: 'POST' });
      setTest((t) => ({ ...t, [node.id]: { busy: false, message: res.message || (res.ok ? 'Connection succeeded.' : 'Connection failed.'), ok: res.ok } }));
      await reload();
    } catch (err) {
      setTest((t) => ({ ...t, [node.id]: { busy: false, message: err.message, ok: false } }));
    }
  };

  return (
    <>
      <PageHeader
        title="Node management"
        sub="Capacity and connection details for every machine that hosts services."
        actions={<Btn variant="primary" icon="plus" onClick={() => { form.reset({ name: '', provider_id: '', adapter: 'manual', hostname: '', api_endpoint: '', api_key: '', location_id: '', ram_mb: 0, cpu_cores: 0, storage_gb: 0, notes: '', active: true }); setModal('create'); }}>Add node</Btn>}
      />

      <AdminTable
        loading={loading}
        error={error}
        onRetry={reload}
        rows={rows}
        empty="No nodes yet. Add a node before provisioning services."
        cols={[
          { key: 'name', label: 'Node', render: (n) => (
            <div>
              <b>{n.name}</b>
              <div className="muted" style={{ fontSize: '0.76rem' }}>{n.hostname || n.api_endpoint || 'No hostname'}</div>
            </div>
          ) },
          { key: 'provider', label: 'Provider', render: (n) => n.provider_name || n.provider || '—' },
          { key: 'adapter', label: 'Adapter', render: (n) => <Badge tone="info">{n.adapter || 'manual'}</Badge> },
          { key: 'location', label: 'Location', render: (n) => n.location_name || '—' },
          { key: 'capacity', label: 'Capacity', render: (n) => (
            <span className="muted" style={{ fontSize: '0.78rem' }}>
              {[n.ram_mb ? `${Math.round(n.ram_mb / 1024)} GB RAM` : null, n.cpu_cores ? `${n.cpu_cores} vCPU` : null, n.storage_gb ? `${n.storage_gb} GB` : null].filter(Boolean).join(' · ') || '—'}
            </span>
          ) },
          { key: 'status', label: 'Status', render: (n) => (
            <div>
              <Badge tone={n.active ? 'success' : 'neutral'} dot>{n.active ? 'Enabled' : 'Disabled'}</Badge>
              {n.api_key_set || n.has_api_key ? <div className="muted" style={{ fontSize: '0.72rem' }}>API key stored</div> : null}
            </div>
          ) },
          { key: 'actions', label: '', className: 'col-actions', render: (n) => (
            <div className="row">
              <Btn size="sm" icon="bolt" loading={test[n.id]?.busy} onClick={() => runTest(n)}>Test</Btn>
              <Btn size="sm" icon="edit" onClick={() => { form.reset({ ...n, api_key: '', provider_id: n.provider_id || '', location_id: n.location_id || '', active: Boolean(n.active) }); setModal(n); }}>Edit</Btn>
              <Btn size="sm" variant="danger" icon="trash" onClick={async () => {
                try {
                  await api(`/admin/nodes/${n.id}`, { method: 'DELETE' });
                  toast.success('Node deleted.');
                  await reload();
                } catch (err) { toast.error(err.message); }
              }}>Delete</Btn>
            </div>
          ) },
        ]}
      />

      {Object.entries(test).filter(([, v]) => v.message).map(([id, v]) => (
        <Alert key={id} tone={v.ok ? 'success' : 'error'} title={`Node #${id} connection test`}>{v.message}</Alert>
      ))}

      <Modal
        open={Boolean(modal)}
        onClose={() => setModal(null)}
        wide
        title={modal === 'create' ? 'Add node' : 'Edit node'}
        footer={<><Btn onClick={() => setModal(null)}>Cancel</Btn><Btn variant="primary" onClick={save} loading={busy}>Save node</Btn></>}
      >
        <Alert tone="info">API keys are encrypted at rest and never returned to the browser.</Alert>
        <FormGrid>
          <Field label="Node name"><Input value={form.values.name} onChange={form.set('name')} placeholder="DE-FRA-01" /></Field>
          <Field label="Provider">
            <Select value={form.values.provider_id} onChange={form.set('provider_id')}>
              <option value="">No provider</option>
              {providers.rows.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </Field>
          <Field label="Adapter">
            <Select value={form.values.adapter} onChange={form.set('adapter')}>
              {adapterTypes.map((a) => <option key={a.id} value={a.id}>{a.label || a.id}</option>)}
              {!adapterTypes.length ? <option value="manual">manual</option> : null}
            </Select>
          </Field>
          <Field label="Location">
            <Select value={form.values.location_id} onChange={form.set('location_id')}>
              <option value="">No location</option>
              {locations.rows.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </Select>
          </Field>
          <Field label="Hostname"><Input value={form.values.hostname} onChange={form.set('hostname')} placeholder="node1.example.com" /></Field>
          <Field label="API endpoint"><Input value={form.values.api_endpoint} onChange={form.set('api_endpoint')} placeholder="https://panel.example.com/api" /></Field>
          <Field label="API key" hint={modal && modal !== 'create' ? 'Leave blank to keep the stored key.' : 'Stored encrypted.'}>
            <Input type="password" value={form.values.api_key} onChange={form.set('api_key')} autoComplete="new-password" />
          </Field>
          <Field label="RAM (MB)"><Input type="number" value={form.values.ram_mb} onChange={form.set('ram_mb')} /></Field>
          <Field label="CPU cores"><Input type="number" step="0.1" value={form.values.cpu_cores} onChange={form.set('cpu_cores')} /></Field>
          <Field label="Storage (GB)"><Input type="number" value={form.values.storage_gb} onChange={form.set('storage_gb')} /></Field>
          <Field label="Notes" span={2}><Textarea rows={2} value={form.values.notes} onChange={form.set('notes')} /></Field>
          <Field label="Status"><Switch checked={form.values.active} onChange={(v) => form.patch({ active: v })} label="Accept new services" /></Field>
        </FormGrid>
      </Modal>
    </>
  );
}

/* --------------------------------------------------------------- services */

function ServicesPage() {
  const toast = useToast();
  const { rows, loading, error, reload } = useRows('/admin/services');
  const [query, setQuery] = useState('');

  const filtered = rows.filter((s) => {
    const q = query.trim().toLowerCase();
    return !q || [s.name, s.email, s.user_email, s.kind].some((v) => String(v || '').toLowerCase().includes(q));
  });

  return (
    <>
      <PageHeader title="Services" sub="Every provisioned or pending service, with its real status." />
      <Toolbar><Search value={query} onChange={setQuery} placeholder="Search services…" /></Toolbar>
      <AdminTable
        loading={loading}
        error={error}
        onRetry={reload}
        rows={filtered}
        empty="No services yet."
        cols={[
          { key: 'name', label: 'Service', render: (s) => (
            <div>
              <b>{s.name}</b>
              <div className="muted" style={{ fontSize: '0.76rem' }}>{label(s.kind)} · {s.node_name || 'No node'}</div>
            </div>
          ) },
          { key: 'user', label: 'Customer', render: (s) => s.user_email || s.email || '—' },
          { key: 'status', label: 'Status', render: (s) => <Badge tone={tone(s.status)} dot>{label(s.status)}</Badge> },
          { key: 'expires', label: 'Expires', render: (s) => (s.expires_at ? date(s.expires_at) : '—') },
          { key: 'actions', label: '', className: 'col-actions', render: (s) => (
            <Select
              value={s.status}
              style={{ minWidth: 150 }}
              aria-label={`Status for ${s.name}`}
              onChange={async (e) => {
                try {
                  await api(`/admin/services/${s.id}/status`, { method: 'POST', body: { status: e.target.value } });
                  toast.success('Service status updated.');
                  await reload();
                } catch (err) { toast.error(err.message); }
              }}
            >
              {['pending', 'active', 'suspended', 'cancelled', 'refunded'].map((st) => <option key={st} value={st}>{label(st)}</option>)}
            </Select>
          ) },
        ]}
      />
    </>
  );
}
