import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { useSite } from '../site.jsx';
import { api, money, bytes, ram, date, label } from '../api.js';
import {
  Icon, Btn, Card, Badge, tone, Alert, Loading, Empty, Field, Input, Select, Textarea,
  Modal, useToast, PageHeader, Tabs, ErrorBox, useApi, Switch,
} from '../ui.jsx';
import '../dashboard.css';
import MobileNavToggle from '../components/MobileNavToggle.jsx';

const NAV = [
  { group: 'Overview', items: [{ to: '/dashboard', label: 'Dashboard', icon: 'dashboard', end: true }] },
  {
    group: 'Services',
    items: [
      { to: '/dashboard/services', label: 'My Services', icon: 'server' },
      { to: '/dashboard/services?kind=game', label: 'Game Servers', icon: 'gamepad' },
      { to: '/dashboard/services?kind=vps', label: 'VPS Servers', icon: 'cpu' },
    ],
  },
  {
    group: 'Billing',
    items: [
      { to: '/dashboard/orders', label: 'My Orders', icon: 'cart' },
      { to: '/dashboard/invoices', label: 'Invoices', icon: 'receipt' },
    ],
  },
  {
    group: 'Help',
    items: [
      { to: '/dashboard/tickets', label: 'Support Tickets', icon: 'ticket' },
      { to: '/dashboard/notifications', label: 'Notifications', icon: 'bell' },
    ],
  },
  {
    group: 'Account',
    items: [{ to: '/dashboard/settings', label: 'Account Settings', icon: 'settings' }],
  },
];

function Stat({ k, v, s }) {
  return (
    <div className="stat-tile">
      <span className="k">{k}</span>
      <span className="v">{v}</span>
      {s ? <span className="s">{s}</span> : null}
    </div>
  );
}

function Shell() {
  const { user, setUser, general, reloadSite } = useSite();
  const toast = useToast();
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [open, setOpen] = useState(false);

  const refreshSummary = useCallback(() => {
    api('/customer/summary').then(setSummary).catch(() => setSummary(null));
  }, []);

  useEffect(() => {
    refreshSummary();
  }, [refreshSummary]);

  const unread = summary?.notifications?.unread ?? 0;
  const initials = String(user?.name || user?.email || 'C')
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  async function logout() {
    try {
      await api('/auth/logout', { method: 'POST' });
      setUser(null);
      reloadSite();
      toast.success('Signed out.');
      navigate('/');
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <div className="app-shell">
      <MobileNavToggle label="Open dashboard navigation" />
      <aside className="app-side" style={open ? undefined : undefined}>
        <Link to="/" className="side-brand">
          <span className="brand-mark"><Icon name="bolt" size={16} /></span>
          <span>
            {general.siteName || 'CRAFTINGER'}
            <small>Client area</small>
          </span>
        </Link>

        {NAV.map((g) => (
          <div key={g.group}>
            <div className="side-group">{g.group}</div>
            <nav className="side-nav">
              {g.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => `side-link${isActive ? ' active' : ''}`}
                >
                  <Icon name={item.icon} size={15} />
                  <span>{item.label}</span>
                  {item.label === 'Notifications' && unread > 0 ? <span className="count">{unread}</span> : null}
                </NavLink>
              ))}
            </nav>
          </div>
        ))}

        <div className="side-foot">
          {user?.admin_access ? (
            <Btn to="/admin" variant="soft" size="sm" icon="shield">Owner panel</Btn>
          ) : null}
          <div className="side-user">
            <span className="avatar">{initials}</span>
            <span className="side-user-meta">
              <b>{user?.name || 'Customer'}</b>
              <span>{user?.email}</span>
            </span>
          </div>
          <Btn variant="ghost" size="sm" icon="logout" onClick={logout}>Sign out</Btn>
        </div>
      </aside>

      <main className="app-main">
        <div className="app-top">
          <h1>Client area</h1>
          <div className="top-actions">
            <Btn to="/dashboard/notifications" variant="ghost" size="sm" icon="bell" className={unread ? 'notif-dot' : ''}>
              {unread ? `${unread} new` : 'Alerts'}
            </Btn>
            <Btn to="/" variant="ghost" size="sm" icon="globe">Website</Btn>
            <Btn to="/dashboard/tickets" variant="primary" size="sm" icon="ticket">Support</Btn>
          </div>
        </div>

        <div className="app-body">
          <Routes>
            <Route index element={<Overview summary={summary} refresh={refreshSummary} />} />
            <Route path="services" element={<Services />} />
            <Route path="services/:id" element={<ServiceDetail />} />
            <Route path="orders" element={<Orders />} />
            <Route path="orders/:id" element={<OrderDetail />} />
            <Route path="invoices" element={<Invoices />} />
            <Route path="tickets" element={<Tickets />} />
            <Route path="tickets/:id" element={<TicketDetail />} />
            <Route path="notifications" element={<Notifications onChange={refreshSummary} />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Empty title="Page not found">This dashboard page does not exist.</Empty>} />
          </Routes>
        </div>
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ overview */

function Overview({ summary, refresh }) {
  const { currency } = useSite();
  const services = useApi('/customer/services');
  const orders = useApi('/customer/orders');

  const svc = summary?.services || {};
  const list = services.data?.services || [];
  const orderList = orders.data?.orders || [];
  const openOrders = orderList.filter((o) => !['active', 'cancelled', 'refunded', 'completed'].includes(o.status));
  const unpaid = (summary?.invoices?.unpaidTotal ?? summary?.invoices?.total ?? 0) || 0;
  const unpaidCount = summary?.invoices?.unpaid ?? summary?.invoices?.count ?? 0;

  return (
    <>
      <PageHeader
        title="Overview"
        sub="Your services, orders and billing at a glance."
        actions={<Btn to="/dashboard/services" variant="primary" size="sm" icon="server">Manage services</Btn>}
      />

      <div className="stat-grid">
        <Stat k="Active services" v={svc.active ?? 0} s={`${svc.total ?? 0} total`} />
        <Stat k="Game servers" v={svc.game ?? 0} s={`${svc.pending ?? 0} provisioning`} />
        <Stat k="VPS & dedicated" v={(svc.vps ?? 0) + (svc.dedicated ?? 0)} s="Running machines" />
        <Stat k="Unpaid invoices" v={unpaidCount} s={money(unpaid, currency)} />
      </div>

      <div className="split" style={{ alignItems: 'start' }}>
        <Card>
          <div className="row-between mb-2">
            <h3 style={{ margin: 0 }}>Your services</h3>
            <Link to="/dashboard/services" className="small">View all</Link>
          </div>
          {services.loading ? <Loading /> : list.length === 0 ? (
            <Empty title="No services yet" action={<Btn to="/game-hosting" variant="primary" size="sm">Browse hosting</Btn>}>
              Once an order is approved your service appears here.
            </Empty>
          ) : (
            <div style={{ display: 'grid', gap: '0.55rem' }}>
              {list.slice(0, 4).map((s) => (
                <Link key={s.id} to={`/dashboard/services/${s.id}`} className="file-row" style={{ textDecoration: 'none', color: 'inherit' }}>
                  <Icon name={s.kind === 'game' ? 'gamepad' : s.kind === 'vps' ? 'cpu' : 'server'} size={16} />
                  <span className="name">{s.name}</span>
                  <Badge tone={tone(s.status)}>{label(s.status)}</Badge>
                  <Icon name="chevronRight" size={14} />
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="row-between mb-2">
            <h3 style={{ margin: 0 }}>Recent orders</h3>
            <Link to="/dashboard/orders" className="small">All orders</Link>
          </div>
          {orders.loading ? <Loading /> : orderList.length === 0 ? (
            <Empty title="No orders yet" />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Order</th><th>Total</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {orderList.slice(0, 5).map((o) => (
                    <tr key={o.id}>
                      <td><Link to={`/dashboard/orders/${o.id}`}>{o.number}</Link><div className="tiny muted">{o.planName || o.kind}</div></td>
                      <td>{money(o.total, o.currency || currency)}</td>
                      <td><Badge tone={tone(o.status)}>{label(o.status)}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {openOrders.length > 0 ? (
        <Alert tone="info" title="Orders waiting for you">
          You have {openOrders.length} order{openOrders.length > 1 ? 's' : ''} that are not active yet. Submit payment proof or wait for owner verification.
        </Alert>
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------------ services */

function Services() {
  const { currency } = useSite();
  const [kind, setKind] = useState(() => new URLSearchParams(window.location.search).get('kind') || 'all');
  const { data, loading, error, reload } = useApi('/customer/services');

  const list = (data?.services || []).filter((s) => (kind === 'all' ? true : s.kind === kind));

  return (
    <>
      <PageHeader
        title="My services"
        sub="Every server you own, with live status from your provider."
        actions={<Btn onClick={reload} variant="ghost" size="sm" icon="refresh">Refresh</Btn>}
      />
      <div className="filter-row">
        {[
          ['all', 'All'],
          ['game', 'Game servers'],
          ['vps', 'VPS'],
          ['dedicated', 'Dedicated'],
        ].map(([id, text]) => (
          <Btn key={id} size="sm" variant={kind === id ? 'primary' : 'ghost'} onClick={() => setKind(id)}>{text}</Btn>
        ))}
      </div>

      {loading ? <Loading /> : error ? <ErrorBox error={error} onRetry={reload} /> : list.length === 0 ? (
        <Empty title="Nothing in this category" action={<Btn to="/pricing" variant="primary" size="sm">See plans</Btn>}>
          Order a plan and it will show up here once provisioned.
        </Empty>
      ) : (
        <div className="svc-grid">
          {list.map((s) => (
            <div className="svc-card" key={s.id}>
              <div className="svc-head">
                <div>
                  <h3>{s.name}</h3>
                  <div className="tiny muted">{s.label || s.kind} · {s.locationName || 'Location not set'}</div>
                </div>
                <Badge tone={tone(s.status)}>{label(s.status)}</Badge>
              </div>
              <div className="svc-specs">
                {s.specs?.ramMb ? <div><span>Memory</span><span>{ram(s.specs.ramMb)}</span></div> : null}
                {s.specs?.cpuCores ? <div><span>CPU</span><span>{s.specs.cpuCores} vCore</span></div> : null}
                {s.specs?.storageGb ? <div><span>Storage</span><span>{s.specs.storageGb} GB</span></div> : null}
                {s.specs?.playerSlots ? <div><span>Slots</span><span>{s.specs.playerSlots}</span></div> : null}
              </div>
              <div className="svc-meta">
                <Badge tone={s.providerConnected ? 'success' : 'neutral'} dot>
                  {s.providerConnected ? `Provider: ${s.nodeAdapter}` : 'Manual node'}
                </Badge>
                {s.expiresAt ? <Badge tone="info">Renews {date(s.expiresAt)}</Badge> : null}
              </div>
              {s.suspendedReason ? <Alert tone="warning">{s.suspendedReason}</Alert> : null}
              <div className="svc-actions">
                <Btn to={`/dashboard/services/${s.id}`} variant="primary" size="sm" icon="settings">Manage</Btn>
                {s.orderNumber ? <span className="tiny muted">Order {s.orderNumber}</span> : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------- service detail page */

function ServiceDetail() {
  const { id } = useParams();
  const toast = useToast();
  const { currency } = useSite();
  const { data, loading, error, reload } = useApi(`/customer/services/${id}`);
  const [tab, setTab] = useState('console');
  const [busy, setBusy] = useState('');
  const [lastResult, setLastResult] = useState(null);

  const service = data?.service;
  const commands = data?.commands || [];

  async function power(action) {
    setBusy(action);
    setLastResult(null);
    try {
      const res = await api(`/customer/services/${id}/power`, { method: 'POST', body: { action } });
      setLastResult(res);
      if (res.ok) toast.success(res.message || `${action} confirmed by the provider.`);
      else toast.error(res.message || 'The provider did not confirm this action.');
      reload();
    } catch (err) {
      toast.error(err.message);
      setLastResult({ ok: false, message: err.message });
    } finally {
      setBusy('');
    }
  }

  if (loading) return <Loading label="Loading service…" />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!service) return <Empty title="Service not found" />;

  return (
    <>
      <PageHeader
        title={service.name}
        sub={`${service.label || service.kind} · ${service.nodeName || 'No node assigned'} · ${service.locationName || '—'}`}
        actions={<Btn to="/dashboard/services" variant="ghost" size="sm" icon="arrowLeft">All services</Btn>}
      />

      <div className="stat-grid">
        <Stat k="Status" v={label(service.status)} s={service.expiresAt ? `Renews ${date(service.expiresAt)}` : 'No renewal date'} />
        <Stat k="Provider" v={service.providerConnected ? service.nodeAdapter : 'Manual'} s={service.nodeName || 'Not assigned'} />
        <Stat k="External ID" v={service.externalId || '—'} s="Provider reference" />
        <Stat k="Created" v={date(service.createdAt)} s={service.orderNumber ? `Order ${service.orderNumber}` : ''} />
      </div>

      {!service.providerConnected ? (
        <Alert tone="warning" title="No hosting provider connected">
          This service is assigned to a manual node. Power, console, file and resource actions stay disabled until the owner
          connects a real provider node (Settings → Nodes) with a working API key. Nothing is simulated here.
        </Alert>
      ) : null}

      <Card>
        <div className="row-between mb-2" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
          <h3 style={{ margin: 0 }}>Power controls</h3>
          <div className="svc-actions">
            <Btn variant="success" size="sm" icon="play" loading={busy === 'start'} disabled={Boolean(busy)} onClick={() => power('start')}>Start</Btn>
            <Btn variant="ghost" size="sm" icon="refresh" loading={busy === 'restart'} disabled={Boolean(busy)} onClick={() => power('restart')}>Restart</Btn>
            <Btn variant="danger" size="sm" icon="stop" loading={busy === 'stop'} disabled={Boolean(busy)} onClick={() => power('stop')}>Stop</Btn>
          </div>
        </div>
        {lastResult ? (
          <Alert tone={lastResult.ok ? 'success' : 'danger'} title={lastResult.ok ? 'Provider confirmed' : 'Action not confirmed'}>
            {lastResult.message}
          </Alert>
        ) : (
          <p className="small muted" style={{ margin: 0 }}>
            Actions are sent to the provider API. A success message only appears after the provider confirms the request.
          </p>
        )}
      </Card>

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'console', label: 'Console' },
          { id: 'files', label: 'File manager' },
          { id: 'config', label: 'Configuration' },
          { id: 'players', label: 'Players' },
          { id: 'usage', label: 'Resources' },
          { id: 'history', label: 'Command log' },
        ]}
      />

      {tab === 'console' ? <ConsoleTab id={id} /> : null}
      {tab === 'files' ? <FilesTab id={id} /> : null}
      {tab === 'config' ? <ConfigTab id={id} service={service} onSaved={reload} /> : null}
      {tab === 'players' ? <PlayersTab id={id} /> : null}
      {tab === 'usage' ? <UsageTab id={id} /> : null}
      {tab === 'history' ? (
        <Card>
          {commands.length === 0 ? <Empty title="No commands yet">Power actions you run will be logged here.</Empty> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Action</th><th>Status</th><th>Message</th><th>Requested</th></tr></thead>
                <tbody>
                  {commands.map((c) => (
                    <tr key={c.id}>
                      <td>{label(c.action)}</td>
                      <td><Badge tone={c.status === 'done' ? 'success' : c.status === 'failed' ? 'danger' : 'info'}>{label(c.status)}</Badge></td>
                      <td className="small">{c.message || '—'}</td>
                      <td className="small muted">{date(c.created_at, true)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : null}
    </>
  );
}

function ConsoleTab({ id }) {
  const { data, loading, error, reload } = useApi(`/customer/services/${id}/console`);
  const logs = data?.logs || [];
  return (
    <Card>
      <div className="row-between mb-2">
        <h3 style={{ margin: 0 }}>Live console</h3>
        <Btn variant="ghost" size="sm" icon="refresh" onClick={reload}>Refresh</Btn>
      </div>
      {loading ? <Loading /> : error ? <ErrorBox error={error} onRetry={reload} /> : (
        <>
          {data?.message ? <Alert tone={data.providerConnected ? 'info' : 'warning'}>{data.message}</Alert> : null}
          <div className="console">
            {logs.length === 0 ? (
              <div className="console-empty">No console output available yet.</div>
            ) : logs.map((l, i) => (
              <div className="console-line" key={i}>
                <time>{date(l.created_at, true)}</time>
                <span className="src">[{l.source}]</span>
                <span>{l.message}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}

function FilesTab({ id }) {
  const toast = useToast();
  const { data, loading, error, reload } = useApi(`/customer/services/${id}/files`);
  const [file, setFile] = useState(null);
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [opening, setOpening] = useState('');

  const files = data?.files || [];

  async function open(path) {
    setOpening(path);
    try {
      const res = await api(`/customer/services/${id}/files/content?path=${encodeURIComponent(path)}`);
      const f = res.file || {};
      setFile(f);
      setContent(f.content ?? f.data ?? '');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setOpening('');
    }
  }

  async function save() {
    setSaving(true);
    try {
      await api(`/customer/services/${id}/files/content`, { method: 'PUT', body: { path: file.path || file.name, content } });
      toast.success('File saved on the server.');
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <div className="row-between mb-2">
        <h3 style={{ margin: 0 }}>File manager</h3>
        <Btn variant="ghost" size="sm" icon="refresh" onClick={reload}>Refresh</Btn>
      </div>
      {loading ? <Loading /> : error ? <ErrorBox error={error} onRetry={reload} /> : (
        <>
          {data?.message ? <Alert tone="info">{data.message}</Alert> : null}
          {files.length === 0 ? <Empty title="No files listed" /> : (
            <div>
              {files.map((f) => {
                const p = f.path || f.name;
                return (
                  <div className="file-row" key={p}>
                    <Icon name={f.isDir || f.type === 'dir' ? 'folder' : 'file'} size={15} />
                    <span className="name">{p}</span>
                    <span className="size">{f.size ? bytes(f.size) : ''}</span>
                    {!f.isDir ? (
                      <Btn size="sm" variant="ghost" loading={opening === p} onClick={() => open(p)}>Open</Btn>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      <Modal
        open={Boolean(file)}
        onClose={() => setFile(null)}
        title={file?.path || file?.name || 'File'}
        wide
        footer={<><Btn variant="ghost" onClick={() => setFile(null)}>Close</Btn><Btn variant="primary" loading={saving} onClick={save}>Save file</Btn></>}
      >
        <Textarea className="file-editor" value={content} onChange={(e) => setContent(e.target.value)} spellCheck={false} />
      </Modal>
    </Card>
  );
}

function ConfigTab({ id, service, onSaved }) {
  const toast = useToast();
  const [text, setText] = useState(() => JSON.stringify(service.config || {}, null, 2));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setText(JSON.stringify(service.config || {}, null, 2));
  }, [service.config]);

  async function save() {
    let parsed;
    try {
      parsed = JSON.parse(text || '{}');
    } catch {
      toast.error('Configuration must be valid JSON.');
      return;
    }
    setSaving(true);
    try {
      await api(`/customer/services/${id}/config`, { method: 'PUT', body: { config: parsed } });
      toast.success('Configuration saved.');
      onSaved();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <div className="row-between mb-2">
        <h3 style={{ margin: 0 }}>Server configuration</h3>
        <Btn variant="primary" size="sm" loading={saving} onClick={save}>Save configuration</Btn>
      </div>
      <p className="small muted">Stored as JSON on your service. The provider applies these values on the next restart.</p>
      <Textarea className="file-editor" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
    </Card>
  );
}

function PlayersTab({ id }) {
  const { data, loading, error, reload } = useApi(`/customer/services/${id}/players`);
  const players = data?.players || [];
  return (
    <Card>
      <div className="row-between mb-2">
        <h3 style={{ margin: 0 }}>Players</h3>
        <Btn variant="ghost" size="sm" icon="refresh" onClick={reload}>Refresh</Btn>
      </div>
      {loading ? <Loading /> : error ? <ErrorBox error={error} onRetry={reload} /> : (
        <>
          {data?.message ? <Alert tone={data.supported ? 'info' : 'warning'}>{data.message}</Alert> : null}
          {players.length === 0 ? <Empty title="No player data" /> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Player</th><th>Info</th></tr></thead>
                <tbody>
                  {players.map((p, i) => (
                    <tr key={i}><td>{p.name || p.player || '—'}</td><td className="small">{p.info || p.address || '—'}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </Card>
  );
}

function UsageTab({ id }) {
  const { data, loading, error, reload } = useApi(`/customer/services/${id}/usage`);
  const usage = data?.usage || {};
  const entries = Object.entries(usage).filter(([, v]) => typeof v === 'number');
  return (
    <Card>
      <div className="row-between mb-2">
        <h3 style={{ margin: 0 }}>Resource usage</h3>
        <Btn variant="ghost" size="sm" icon="refresh" onClick={reload}>Refresh</Btn>
      </div>
      {loading ? <Loading /> : error ? <ErrorBox error={error} onRetry={reload} /> : (
        <>
          {data?.message ? <Alert tone={data.available ? 'info' : 'warning'}>{data.message}</Alert> : null}
          {entries.length === 0 ? <Empty title="No usage metrics" /> : (
            <div style={{ display: 'grid', gap: '0.7rem' }}>
              {entries.map(([k, v]) => (
                <div className="metric" key={k}>
                  <div className="label"><span>{label(k)}</span><span>{Math.round(v)}%</span></div>
                  <div className="bar-track"><div className="bar-fill" style={{ width: `${Math.max(0, Math.min(100, v))}%` }} /></div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </Card>
  );
}

/* -------------------------------------------------------------------- orders */

function Orders() {
  const { currency } = useSite();
  const { data, loading, error, reload } = useApi('/customer/orders');
  const orders = data?.orders || [];
  return (
    <>
      <PageHeader title="My orders" sub="Every order and its current state." actions={<Btn onClick={reload} variant="ghost" size="sm" icon="refresh">Refresh</Btn>} />
      {loading ? <Loading /> : error ? <ErrorBox error={error} onRetry={reload} /> : orders.length === 0 ? (
        <Empty title="No orders yet" action={<Btn to="/pricing" variant="primary" size="sm">Browse plans</Btn>} />
      ) : (
        <Card>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Order</th><th>Plan</th><th>Cycle</th><th>Total</th><th>Status</th><th>Created</th><th /></tr></thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td>{o.number}{o.isGift ? <Badge tone="accent">Gift</Badge> : null}</td>
                    <td className="small">{o.planName || o.kind}</td>
                    <td className="small">{label(o.billingCycle)}</td>
                    <td>{money(o.total, o.currency || currency)}</td>
                    <td><Badge tone={tone(o.status)}>{label(o.status)}</Badge></td>
                    <td className="small muted">{date(o.createdAt)}</td>
                    <td><Btn to={`/dashboard/orders/${o.id}`} size="sm" variant="ghost" icon="chevronRight">Open</Btn></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}

function OrderDetail() {
  const { id } = useParams();
  const toast = useToast();
  const { currency } = useSite();
  const { data, loading, error, reload } = useApi(`/customer/orders/${id}`);
  const methods = useApi('/public/payment-methods');
  const [methodId, setMethodId] = useState('');
  const [reference, setReference] = useState('');
  const [senderName, setSenderName] = useState('');
  const [proof, setProof] = useState(null);
  const [sending, setSending] = useState(false);

  const order = data?.order;
  const payments = data?.payments || [];
  const invoice = data?.invoice;
  const methodList = methods.data?.methods || [];
  const selected = methodList.find((m) => String(m.id) === String(methodId));

  useEffect(() => {
    if (!methodId && methodList.length === 1) setMethodId(String(methodList[0].id));
  }, [methodList, methodId]);

  async function submitPayment(e) {
    e.preventDefault();
    if (!methodId) return toast.error('Choose a payment method.');
    const fd = new FormData();
    fd.append('orderId', id);
    fd.append('methodId', methodId);
    fd.append('reference', reference);
    fd.append('senderName', senderName);
    if (proof) fd.append('proof', proof);
    setSending(true);
    try {
      await api('/customer/payments', { method: 'POST', body: fd });
      toast.success('Payment proof submitted. It stays pending until the billing team verifies it.');
      setReference('');
      setSenderName('');
      setProof(null);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSending(false);
    }
  }

  async function cancelOrder() {
    try {
      await api(`/customer/orders/${id}/cancel`, { method: 'POST' });
      toast.success('Order cancelled.');
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  }

  if (loading) return <Loading />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!order) return <Empty title="Order not found" />;

  const steps = ['pending', 'payment_submitted', 'approved', 'processing', 'active'];
  const currentIndex = steps.indexOf(order.status);

  return (
    <>
      <PageHeader
        title={`Order ${order.number}`}
        sub={order.plan_name || order.kind}
        actions={<Btn to="/dashboard/orders" variant="ghost" size="sm" icon="arrowLeft">All orders</Btn>}
      />

      <div className="stat-grid">
        <Stat k="Status" v={label(order.status)} s={order.provision_state ? `Provisioning: ${label(order.provision_state)}` : ''} />
        <Stat k="Total" v={money(order.total, order.currency || currency)} s={`${label(order.billing_cycle)} billing`} />
        <Stat k="Created" v={date(order.created_at)} s={order.approved_at ? `Approved ${date(order.approved_at)}` : 'Awaiting approval'} />
        <Stat k="Invoice" v={invoice ? invoice.number : '—'} s={invoice ? label(invoice.status) : 'Not issued'} />
      </div>

      <Card>
        <h3 style={{ marginTop: 0 }}>Progress</h3>
        <div className="timeline">
          {steps.map((s, i) => (
            <div className={`timeline-item${i <= currentIndex ? ' done' : ''}`} key={s}>
              <span className="dot" />
              <div>
                <div className="t">{label(s)}</div>
                <div className="d">{i <= currentIndex ? 'Reached' : 'Waiting'}</div>
              </div>
            </div>
          ))}
        </div>
        {order.provision_message ? <Alert tone="info">{order.provision_message}</Alert> : null}
      </Card>

      {['pending', 'payment_submitted'].includes(order.status) ? (
        <Card>
          <h3 style={{ marginTop: 0 }}>Submit payment</h3>
          {methodList.length === 0 ? (
            <Alert tone="warning" title="No payment methods enabled">
              The owner has not enabled a payment method yet. Open a support ticket and the billing team will help.
            </Alert>
          ) : (
            <form onSubmit={submitPayment} className="form-grid">
              <Field label="Payment method" span>
                <Select value={methodId} onChange={(e) => setMethodId(e.target.value)} required>
                  <option value="">Choose a method…</option>
                  {methodList.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </Select>
              </Field>
              {selected ? (
                <div className="span-2">
                  <Alert tone="info" title={`Pay with ${selected.name}`}>
                    {selected.instructions || 'Follow the instructions from the owner.'}
                    {selected.accountName ? <div className="small mt-1">Account name: {selected.accountName}</div> : null}
                    {selected.accountNumber ? <div className="small">Account / number: {selected.accountNumber}</div> : null}
                    {selected.qrUrl ? <div className="mt-1"><img src={selected.qrUrl} alt="Payment QR" style={{ maxWidth: 160, borderRadius: 8 }} /></div> : null}
                  </Alert>
                </div>
              ) : null}
              <Field label="Amount to send"><Input value={money(order.total, order.currency || currency)} readOnly /></Field>
              <Field label="Sender name"><Input value={senderName} onChange={(e) => setSenderName(e.target.value)} placeholder="Name on the transfer" /></Field>
              <Field label="Transaction reference" span><Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="TID / reference number" required /></Field>
              <Field label="Payment proof" hint="Screenshot or receipt (image or PDF)" span>
                <input className="input" type="file" accept="image/*,.pdf" onChange={(e) => setProof(e.target.files?.[0] || null)} />
              </Field>
              <div className="span-2 row" style={{ gap: '0.5rem' }}>
                <Btn type="submit" variant="primary" loading={sending} icon="upload">Submit payment proof</Btn>
                <Btn variant="ghost" onClick={cancelOrder}>Cancel order</Btn>
              </div>
            </form>
          )}
        </Card>
      ) : null}

      <Card>
        <h3 style={{ marginTop: 0 }}>Payment history</h3>
        {payments.length === 0 ? <Empty title="No payments submitted" /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Method</th><th>Amount</th><th>Reference</th><th>Status</th><th>Note</th><th>Date</th></tr></thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td>{p.method_name}</td>
                    <td>{money(p.amount, order.currency || currency)}</td>
                    <td className="small">{p.reference || '—'}</td>
                    <td><Badge tone={tone(p.status)}>{label(p.status)}</Badge></td>
                    <td className="small">{p.admin_note || '—'}</td>
                    <td className="small muted">{date(p.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}

/* ------------------------------------------------------------------ invoices */

function Invoices() {
  const { currency } = useSite();
  const { data, loading, error, reload } = useApi('/customer/invoices');
  const invoices = data?.invoices || [];
  return (
    <>
      <PageHeader title="Invoices" sub="Issued invoices for your orders." actions={<Btn onClick={reload} variant="ghost" size="sm" icon="refresh">Refresh</Btn>} />
      {loading ? <Loading /> : error ? <ErrorBox error={error} onRetry={reload} /> : invoices.length === 0 ? <Empty title="No invoices" /> : (
        <Card>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Invoice</th><th>Order</th><th>Amount</th><th>Status</th><th>Due</th><th>Issued</th></tr></thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td>{inv.number}</td>
                    <td className="small">{inv.order_number || inv.order_id}</td>
                    <td>{money(inv.amount, inv.currency || currency)}</td>
                    <td><Badge tone={tone(inv.status)}>{label(inv.status)}</Badge></td>
                    <td className="small muted">{inv.due_date ? date(inv.due_date) : '—'}</td>
                    <td className="small muted">{date(inv.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}

/* ------------------------------------------------------------------- tickets */

function Tickets() {
  const toast = useToast();
  const { data, loading, error, reload } = useApi('/customer/tickets');
  const services = useApi('/customer/services');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ subject: '', department: 'general', priority: 'normal', serviceId: '', message: '' });
  const [saving, setSaving] = useState(false);

  const tickets = data?.tickets || [];

  async function create(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api('/customer/tickets', { method: 'POST', body: form });
      toast.success(`Ticket ${res.ticket?.number || res.number || ''} created.`);
      setOpen(false);
      setForm({ subject: '', department: 'general', priority: 'normal', serviceId: '', message: '' });
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Support tickets"
        sub="Talk directly to the team that runs your servers."
        actions={<Btn variant="primary" size="sm" icon="plus" onClick={() => setOpen(true)}>New ticket</Btn>}
      />
      {loading ? <Loading /> : error ? <ErrorBox error={error} onRetry={reload} /> : tickets.length === 0 ? (
        <Empty title="No tickets" action={<Btn variant="primary" size="sm" onClick={() => setOpen(true)}>Open a ticket</Btn>} />
      ) : (
        <Card>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Ticket</th><th>Subject</th><th>Priority</th><th>Status</th><th>Updated</th><th /></tr></thead>
              <tbody>
                {tickets.map((t) => (
                  <tr key={t.id}>
                    <td>{t.number}</td>
                    <td className="small">{t.subject}</td>
                    <td><Badge tone={t.priority === 'urgent' ? 'danger' : t.priority === 'high' ? 'warning' : 'neutral'}>{label(t.priority)}</Badge></td>
                    <td><Badge tone={tone(t.status)}>{label(t.status)}</Badge></td>
                    <td className="small muted">{date(t.updated_at || t.created_at, true)}</td>
                    <td><Btn to={`/dashboard/tickets/${t.id}`} size="sm" variant="ghost" icon="chevronRight">Open</Btn></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New support ticket"
        footer={<><Btn variant="ghost" onClick={() => setOpen(false)}>Cancel</Btn><Btn variant="primary" loading={saving} onClick={create}>Create ticket</Btn></>}
      >
        <form className="form-grid" onSubmit={create}>
          <Field label="Subject" span><Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} required minLength={4} /></Field>
          <Field label="Department">
            <Select value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}>
              <option value="general">General</option>
              <option value="billing">Billing</option>
              <option value="technical">Technical</option>
              <option value="abuse">Abuse</option>
            </Select>
          </Field>
          <Field label="Priority">
            <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </Select>
          </Field>
          <Field label="Related service" span hint="Optional">
            <Select value={form.serviceId} onChange={(e) => setForm({ ...form, serviceId: e.target.value })}>
              <option value="">Not related to a service</option>
              {(services.data?.services || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
          <Field label="Message" span><Textarea rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required minLength={10} /></Field>
        </form>
      </Modal>
    </>
  );
}

function TicketDetail() {
  const { id } = useParams();
  const toast = useToast();
  const { data, loading, error, reload } = useApi(`/customer/tickets/${id}`);
  const [message, setMessage] = useState('');
  const [file, setFile] = useState(null);
  const [sending, setSending] = useState(false);

  const ticket = data?.ticket;
  const messages = data?.messages || [];

  async function reply(e) {
    e.preventDefault();
    const fd = new FormData();
    fd.append('message', message);
    if (file) fd.append('attachment', file);
    setSending(true);
    try {
      await api(`/customer/tickets/${id}/messages`, { method: 'POST', body: fd });
      setMessage('');
      setFile(null);
      toast.success('Reply sent.');
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSending(false);
    }
  }

  if (loading) return <Loading />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!ticket) return <Empty title="Ticket not found" />;

  return (
    <>
      <PageHeader
        title={`${ticket.number} · ${ticket.subject}`}
        sub={`${label(ticket.department)} · ${label(ticket.priority)} priority`}
        actions={<Btn to="/dashboard/tickets" variant="ghost" size="sm" icon="arrowLeft">All tickets</Btn>}
      />
      <Card>
        <div className="row-between mb-2">
          <h3 style={{ margin: 0 }}>Conversation</h3>
          <Badge tone={tone(ticket.status)}>{label(ticket.status)}</Badge>
        </div>
        <div className="thread">
          {messages.length === 0 ? <Empty title="No messages yet" /> : messages.map((m) => (
            <div className={`msg${m.is_staff || m.author_role === 'staff' || m.author_role === 'admin' ? ' staff' : ''}`} key={m.id}>
              <div className="msg-head">
                <span>{m.author_name || m.author || 'Support'}{m.is_staff ? ' · Staff' : ''}</span>
                <span>{date(m.created_at, true)}</span>
              </div>
              <div className="msg-body">{m.body || m.message}</div>
              {m.attachments?.length ? (
                <div className="msg-attach">
                  {m.attachments.map((a, i) => <a key={i} href={a.url || a} target="_blank" rel="noreferrer">{a.name || 'Attachment'}</a>)}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </Card>

      {ticket.status !== 'closed' ? (
        <Card>
          <h3 style={{ marginTop: 0 }}>Reply</h3>
          <form className="form-grid" onSubmit={reply}>
            <Field label="Message" span><Textarea rows={4} value={message} onChange={(e) => setMessage(e.target.value)} required minLength={2} /></Field>
            <Field label="Attachment" span hint="Optional screenshot or log file">
              <input className="input" type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            </Field>
            <div className="span-2"><Btn type="submit" variant="primary" loading={sending} icon="send">Send reply</Btn></div>
          </form>
        </Card>
      ) : <Alert tone="info">This ticket is closed. Open a new ticket if you need more help.</Alert>}
    </>
  );
}

/* ------------------------------------------------------------- notifications */

function Notifications({ onChange }) {
  const toast = useToast();
  const { data, loading, error, reload } = useApi('/customer/notifications');
  const list = data?.notifications || [];
  const unreadCount = list.filter((n) => !n.read_at).length;

  // The API exposes POST /customer/notifications/read-all (the old code called
  // /read, which 404'd and silently did nothing).
  async function markAll() {
    try {
      await api('/customer/notifications/read-all', { method: 'POST' });
      await reload();
      onChange?.();
      toast.success('All notifications marked as read.');
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function markOne(id) {
    try {
      await api(`/customer/notifications/${id}/read`, { method: 'POST' });
      await reload();
      onChange?.();
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <>
      <PageHeader
        title="Notifications"
        sub="Order, payment, service and support updates."
        actions={<Btn variant="ghost" size="sm" icon="check" onClick={markAll} disabled={!unreadCount}>{unreadCount ? `Mark all read (${unreadCount})` : 'All read'}</Btn>}
      />
      {loading ? <Loading /> : error ? <ErrorBox error={error} onRetry={reload} /> : list.length === 0 ? <Empty title="No notifications" /> : (
        <Card>
          {list.map((n) => (
            <div className={`notif-row${n.read_at ? '' : ' unread'}`} key={n.id}>
              <Icon name="bell" size={16} />
              <div style={{ minWidth: 0 }}>
                <div className="row-between">
                  <b className="small">{n.title}</b>
                  <span className="tiny muted">{date(n.created_at, true)}</span>
                </div>
                <div className="small muted" style={{ whiteSpace: 'pre-wrap' }}>{n.body}</div>
                <div className="row" style={{ gap: '0.5rem', marginTop: '0.35rem' }}>
                  {n.link ? (
                    <Link className="small" to={n.link} onClick={() => { if (!n.read_at) markOne(n.id); }}>Open</Link>
                  ) : null}
                  {!n.read_at ? (
                    <button type="button" className="link-btn small" onClick={() => markOne(n.id)}>Mark as read</button>
                  ) : null}
                </div>
              </div>
            </div>
          ))}
        </Card>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ settings */

function Settings() {
  const { user, setUser, reloadUser } = useSite();
  const toast = useToast();
  const [profile, setProfile] = useState({ name: '', phone: '', company: '', country: '', address: '' });
  const [savingProfile, setSavingProfile] = useState(false);
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [savingPw, setSavingPw] = useState(false);
  const sessions = useApi('/auth/sessions');
  const history = useApi('/auth/login-history');

  useEffect(() => {
    if (user) {
      setProfile({
        name: user.name || '',
        phone: user.phone || '',
        company: user.company || '',
        country: user.country || '',
        address: user.address || '',
      });
    }
  }, [user]);

  async function saveProfile(e) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api('/auth/profile', { method: 'PATCH', body: profile });
      if (res.user) setUser(res.user);
      await reloadUser();
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingProfile(false);
    }
  }

  async function changePassword(e) {
    e.preventDefault();
    if (pw.newPassword !== pw.confirm) return toast.error('New passwords do not match.');
    setSavingPw(true);
    try {
      await api('/auth/password', { method: 'POST', body: { currentPassword: pw.currentPassword, newPassword: pw.newPassword } });
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
      toast.success('Password changed.');
      sessions.reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPw(false);
    }
  }

  async function revoke(sessionId) {
    try {
      await api(`/auth/sessions/${sessionId}`, { method: 'DELETE' });
      toast.success('Session revoked.');
      sessions.reload();
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <>
      <PageHeader title="Account settings" sub="Profile, password and active sessions." />

      <div className="split" style={{ alignItems: 'start' }}>
        <Card>
          <h3 style={{ marginTop: 0 }}>Profile</h3>
          <form className="form-grid" onSubmit={saveProfile}>
            <Field label="Full name"><Input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} required /></Field>
            <Field label="Email"><Input value={user?.email || ''} readOnly /></Field>
            <Field label="Phone"><Input value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} /></Field>
            <Field label="Company"><Input value={profile.company} onChange={(e) => setProfile({ ...profile, company: e.target.value })} /></Field>
            <Field label="Country"><Input value={profile.country} onChange={(e) => setProfile({ ...profile, country: e.target.value })} /></Field>
            <Field label="Address"><Input value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} /></Field>
            <div className="span-2"><Btn type="submit" variant="primary" loading={savingProfile} icon="check">Save profile</Btn></div>
          </form>
        </Card>

        <Card>
          <h3 style={{ marginTop: 0 }}>Security</h3>
          <form className="form-grid" onSubmit={changePassword}>
            <Field label="Current password" span><Input type="password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} required /></Field>
            <Field label="New password"><Input type="password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} required minLength={8} /></Field>
            <Field label="Confirm password"><Input type="password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} required minLength={8} /></Field>
            <div className="span-2"><Btn type="submit" variant="primary" loading={savingPw} icon="lock">Change password</Btn></div>
          </form>

          <h4 className="mt-3">Active sessions</h4>
          {sessions.loading ? <Loading label="Loading sessions…" /> : sessions.error ? (
            <p className="small muted">Session details are unavailable right now.</p>
          ) : (sessions.data?.sessions || []).length === 0 ? <p className="small muted">No other sessions.</p> : (
            <div style={{ display: 'grid', gap: '0.4rem' }}>
              {(sessions.data?.sessions || []).map((s) => (
                <div className="file-row" key={s.id}>
                  <Icon name="globe" size={14} />
                  <span className="small">{s.user_agent ? String(s.user_agent).slice(0, 46) : 'Unknown device'}</span>
                  <span className="size">{date(s.created_at, true)}</span>
                  <Btn size="sm" variant="danger" onClick={() => revoke(s.id)}>Revoke</Btn>
                </div>
              ))}
            </div>
          )}

          <h4 className="mt-3">Login history</h4>
          {history.loading ? <Loading label="Loading history…" /> : history.error ? (
            <p className="small muted">Login history is unavailable right now.</p>
          ) : (history.data?.history || []).length === 0 ? <p className="small muted">No login attempts recorded.</p> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>When</th><th>IP</th><th>Result</th></tr></thead>
                <tbody>
                  {(history.data?.history || []).slice(0, 8).map((h) => (
                    <tr key={h.id}>
                      <td className="small">{date(h.created_at, true)}</td>
                      <td className="small">{h.ip || '—'}</td>
                      <td><Badge tone={h.success ? 'success' : 'danger'}>{h.success ? 'Success' : 'Failed'}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

export default Shell;
