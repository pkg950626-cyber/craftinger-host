import express from 'express';
import db, { audit, notify, getSetting, nextNumber } from '../db.js';
import { requireAuth } from '../lib/auth.js';
import { adapterFor, nodeConfig } from '../lib/adapters.js';
import { upload, publicUploadUrl } from '../lib/upload.js';

const router = express.Router();
router.use(requireAuth);

function money(value) {
  return Number(Number(value || 0).toFixed(2));
}

function computeQuote(plan, cycle, quantity, code) {
  const unit = cycle === 'yearly' ? Number(plan.price_yearly) : Number(plan.price_monthly);
  const subtotal = money(unit * quantity);
  let discountAmount = 0;
  let discountCode = '';
  let discountMessage = '';
  if (code) {
    const row = db.prepare('SELECT * FROM discounts WHERE code = ?').get(code);
    const usable =
      row &&
      row.active === 1 &&
      (row.max_uses === null || row.uses < row.max_uses) &&
      (!row.expires_at || new Date(row.expires_at).getTime() > Date.now()) &&
      (row.applies_to === 'all' || row.applies_to === plan.category);
    if (!usable) discountMessage = 'That code is not valid for this plan.';
    else {
      discountCode = row.code;
      discountAmount =
        row.type === 'percent' ? money((subtotal * row.value) / 100) : money(Math.min(row.value, subtotal));
    }
  }
  const business = getSetting('business', {}) || {};
  const taxPercent = Number(business.taxPercent || 0);
  const tax = money(((subtotal - discountAmount) * taxPercent) / 100);
  return { unit, subtotal, discountAmount, discountCode, discountMessage, tax, total: money(subtotal - discountAmount + tax) };
}

function servicePayload(row) {
  let specs = {};
  let config = {};
  try {
    specs = JSON.parse(row.specs || '{}');
  } catch {
    specs = {};
  }
  try {
    config = JSON.parse(row.game_config || '{}');
  } catch {
    config = {};
  }
  return {
    id: row.id,
    name: row.name,
    label: row.label,
    kind: row.kind,
    status: row.status,
    nodeId: row.node_id,
    nodeName: row.node_name || null,
    nodeAdapter: row.node_adapter || null,
    locationName: row.location_name || null,
    externalId: row.external_id,
    specs,
    config,
    suspendedReason: row.suspended_reason,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    orderNumber: row.order_number || null,
    providerConnected: Boolean(row.node_adapter && row.node_adapter !== 'manual'),
  };
}

const SERVICE_SELECT = `SELECT s.*, n.name AS node_name, n.adapter AS node_adapter, l.name AS location_name, o.number AS order_number
  FROM services s LEFT JOIN nodes n ON n.id = s.node_id LEFT JOIN locations l ON l.id = s.location_id
  LEFT JOIN orders o ON o.id = s.order_id`;

function ownService(req) {
  const row = db.prepare(`${SERVICE_SELECT} WHERE s.id = ? AND s.user_id = ?`).get(req.params.id, req.user.id);
  return row || null;
}

router.get('/summary', (req, res) => {
  const userId = req.user.id;
  const services = db.prepare('SELECT status, kind FROM services WHERE user_id = ?').all(userId);
  const orders = db.prepare('SELECT status FROM orders WHERE user_id = ?').all(userId);
  const invoices = db.prepare("SELECT COUNT(*) AS c, COALESCE(SUM(amount),0) AS total FROM invoices WHERE user_id = ? AND status = 'unpaid'").get(userId);
  const tickets = db.prepare("SELECT COUNT(*) AS c FROM tickets WHERE user_id = ? AND status != 'closed'").get(userId);
  const unread = db.prepare('SELECT COUNT(*) AS c FROM notifications WHERE (user_id = ? OR user_id IS NULL) AND read_at IS NULL').get(userId);
  const business = getSetting('business', {}) || {};
  res.json({
    services: {
      total: services.length,
      active: services.filter((s) => s.status === 'active').length,
      game: services.filter((s) => s.kind === 'game').length,
      vps: services.filter((s) => s.kind === 'vps').length,
      dedicated: services.filter((s) => s.kind === 'dedicated').length,
      pending: services.filter((s) => ['pending', 'provisioning'].includes(s.status)).length,
    },
    orders: {
      total: orders.length,
      pending: orders.filter((o) => ['pending', 'payment_submitted', 'processing', 'approved'].includes(o.status)).length,
      active: orders.filter((o) => o.status === 'active').length,
    },
    invoices: { unpaid: invoices.c, amountDue: money(invoices.total) },
    tickets: { open: tickets.c },
    notifications: { unread: unread.c },
    wallet: { enabled: Boolean(business.walletEnabled), balance: money(req.user.wallet_balance) },
    recentServices: db.prepare(`${SERVICE_SELECT} WHERE s.user_id = ? ORDER BY s.created_at DESC LIMIT 4`).all(userId).map(servicePayload),
    recentOrders: db
      .prepare('SELECT id, number, kind, total, currency, status, created_at FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 5')
      .all(userId),
  });
});

router.get('/services', (req, res) => {
  const kind = req.query.kind ? String(req.query.kind) : null;
  const rows = kind
    ? db.prepare(`${SERVICE_SELECT} WHERE s.user_id = ? AND s.kind = ? ORDER BY s.created_at DESC`).all(req.user.id, kind)
    : db.prepare(`${SERVICE_SELECT} WHERE s.user_id = ? ORDER BY s.created_at DESC`).all(req.user.id);
  res.json({ services: rows.map(servicePayload) });
});

router.get('/services/:id', (req, res) => {
  const row = ownService(req);
  if (!row) return res.status(404).json({ error: 'not_found', message: 'Service not found.' });
  const commands = db
    .prepare('SELECT action, status, message, created_at, completed_at FROM service_commands WHERE service_id = ? ORDER BY id DESC LIMIT 12')
    .all(row.id);
  res.json({ service: servicePayload(row), commands });
});

router.post('/services/:id/power', async (req, res) => {
  const action = String(req.body?.action || '');
  if (!['start', 'stop', 'restart'].includes(action)) {
    return res.status(400).json({ error: 'invalid_action', message: 'Action must be start, stop or restart.' });
  }
  const row = ownService(req);
  if (!row) return res.status(404).json({ error: 'not_found', message: 'Service not found.' });
  if (row.status !== 'active') {
    return res.status(409).json({
      error: 'service_not_active',
      message: `This service is ${row.status}. Power actions are only available once it is active.`,
    });
  }
  const node = row.node_id ? db.prepare('SELECT * FROM nodes WHERE id = ?').get(row.node_id) : null;
  const adapter = adapterFor(node);
  const info = db
    .prepare('INSERT INTO service_commands (service_id, action, status, requested_by) VALUES (?, ?, ?, ?)')
    .run(row.id, action, 'pending', req.user.id);
  const result = await adapter.power(node, nodeConfig(node), row, action);
  const status = result.ok ? 'sent' : 'unavailable';
  db.prepare("UPDATE service_commands SET status = ?, message = ?, completed_at = datetime('now') WHERE id = ?").run(
    status,
    result.message || '',
    info.lastInsertRowid,
  );
  db.prepare('INSERT INTO service_logs (service_id, source, message) VALUES (?, ?, ?)').run(
    row.id,
    'power',
    `${action} requested by ${req.user.email}: ${result.ok ? 'accepted by provider' : 'not executed'} — ${result.message || ''}`,
  );
  audit({ userId: req.user.id, actorEmail: req.user.email, action: `service.${action}`, targetType: 'service', targetId: row.id, meta: { ok: result.ok }, ip: req.ip });
  if (!result.ok) {
    return res.status(409).json({
      error: 'provider_unavailable',
      message: result.message || 'This action could not be executed because no provider is connected to this service.',
      executed: false,
    });
  }
  notify({ userId: req.user.id, type: 'service', title: `Server ${action} accepted`, body: `${row.name}: ${result.message}`, link: `/dashboard/services/${row.id}` });
  res.json({ ok: true, executed: true, message: result.message, provider: node?.adapter || 'manual' });
});

router.get('/services/:id/console', (req, res) => {
  const row = ownService(req);
  if (!row) return res.status(404).json({ error: 'not_found', message: 'Service not found.' });
  const logs = db
    .prepare('SELECT source, message, created_at FROM service_logs WHERE service_id = ? ORDER BY id DESC LIMIT 100')
    .all(row.id);
  res.json({
    live: false,
    providerConnected: Boolean(row.node_adapter && row.node_adapter !== 'manual'),
    message:
      row.node_adapter && row.node_adapter !== 'manual'
        ? 'Provider events and staff actions are listed below. Live streaming console output requires a provider console websocket, which is not configured for this node.'
        : 'This node is staff-managed, so there is no live console stream. Actions and provisioning events are recorded here.',
    logs,
  });
});

router.get('/services/:id/files', (req, res) => {
  const row = ownService(req);
  if (!row) return res.status(404).json({ error: 'not_found', message: 'Service not found.' });
  const files = db.prepare('SELECT id, path, length(content) AS size, updated_at FROM service_files WHERE service_id = ? ORDER BY path').all(row.id);
  res.json({
    files,
    message:
      row.node_adapter && row.node_adapter !== 'manual'
        ? 'These files live in the CRAFTINGER service workspace. Files on the provider node are managed through the provider panel.'
        : 'These files live in the CRAFTINGER service workspace for staff-managed servers.',
  });
});

router.get('/services/:id/files/content', (req, res) => {
  const row = ownService(req);
  if (!row) return res.status(404).json({ error: 'not_found', message: 'Service not found.' });
  const file = db.prepare('SELECT path, content, updated_at FROM service_files WHERE service_id = ? AND path = ?').get(row.id, String(req.query.path || ''));
  if (!file) return res.status(404).json({ error: 'not_found', message: 'File not found.' });
  res.json({ file });
});

router.put('/services/:id/files/content', (req, res) => {
  const row = ownService(req);
  if (!row) return res.status(404).json({ error: 'not_found', message: 'Service not found.' });
  const filePath = String(req.body?.path || '').trim();
  const content = String(req.body?.content ?? '');
  if (!filePath || filePath.length > 200) return res.status(400).json({ error: 'invalid_path', message: 'Provide a file path.' });
  if (content.length > 512 * 1024) return res.status(413).json({ error: 'too_large', message: 'Files are limited to 512 KB in the editor.' });
  db.prepare(
    `INSERT INTO service_files (service_id, path, content, updated_at) VALUES (?, ?, ?, datetime('now'))
     ON CONFLICT(service_id, path) DO UPDATE SET content = excluded.content, updated_at = datetime('now')`,
  ).run(row.id, filePath, content);
  db.prepare('INSERT INTO service_logs (service_id, source, message) VALUES (?, ?, ?)').run(row.id, 'files', `${filePath} saved by ${req.user.email}`);
  audit({ userId: req.user.id, actorEmail: req.user.email, action: 'service.file_saved', targetType: 'service', targetId: row.id, meta: { path: filePath }, ip: req.ip });
  res.json({ ok: true });
});

router.delete('/services/:id/files', (req, res) => {
  const row = ownService(req);
  if (!row) return res.status(404).json({ error: 'not_found', message: 'Service not found.' });
  db.prepare('DELETE FROM service_files WHERE service_id = ? AND path = ?').run(row.id, String(req.query.path || ''));
  res.json({ ok: true });
});

router.put('/services/:id/config', (req, res) => {
  const row = ownService(req);
  if (!row) return res.status(404).json({ error: 'not_found', message: 'Service not found.' });
  const config = req.body?.config;
  if (!config || typeof config !== 'object') return res.status(400).json({ error: 'invalid_config', message: 'Provide a configuration object.' });
  db.prepare("UPDATE services SET game_config = ?, updated_at = datetime('now') WHERE id = ?").run(JSON.stringify(config), row.id);
  db.prepare('INSERT INTO service_logs (service_id, source, message) VALUES (?, ?, ?)').run(row.id, 'config', `Configuration updated by ${req.user.email}`);
  audit({ userId: req.user.id, actorEmail: req.user.email, action: 'service.config_updated', targetType: 'service', targetId: row.id, ip: req.ip });
  res.json({ ok: true, message: 'Configuration saved. Restart the server to apply changes.' });
});

router.get('/services/:id/players', async (req, res) => {
  const row = ownService(req);
  if (!row) return res.status(404).json({ error: 'not_found', message: 'Service not found.' });
  if (!row.node_adapter || row.node_adapter === 'manual') {
    return res.json({
      supported: false,
      message: 'Player information requires a connected game provider API. This node is staff-managed, so no live player list is available.',
      players: [],
    });
  }
  res.json({
    supported: false,
    message: 'The connected provider does not expose a player list endpoint through this adapter. Player counts are not estimated.',
    players: [],
  });
});

router.get('/services/:id/usage', async (req, res) => {
  const row = ownService(req);
  if (!row) return res.status(404).json({ error: 'not_found', message: 'Service not found.' });
  const node = row.node_id ? db.prepare('SELECT * FROM nodes WHERE id = ?').get(row.node_id) : null;
  const adapter = adapterFor(node);
  const result = await adapter.resources(node, nodeConfig(node), row);
  if (!result.ok) return res.json({ available: false, message: result.message, usage: null });
  res.json({ available: true, usage: result.usage, message: 'Usage reported by the connected provider.' });
});

// Orders
router.get('/orders', (req, res) => {
  const rows = db
    .prepare(
      `SELECT o.*, p.name AS plan_name, p.slug AS plan_slug FROM orders o LEFT JOIN plans p ON p.id = o.plan_id
       WHERE o.user_id = ? ORDER BY o.created_at DESC`,
    )
    .all(req.user.id);
  res.json({
    orders: rows.map((o) => ({
      id: o.id,
      number: o.number,
      kind: o.kind,
      planName: o.plan_name,
      planSlug: o.plan_slug,
      billingCycle: o.billing_cycle,
      quantity: o.quantity,
      subtotal: o.subtotal,
      discountAmount: o.discount_amount,
      total: o.total,
      currency: o.currency,
      status: o.status,
      isGift: o.is_gift === 1,
      provisionState: o.provision_state,
      provisionMessage: o.provision_message,
      createdAt: o.created_at,
      approvedAt: o.approved_at,
    })),
  });
});

router.get('/orders/:id', (req, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!order) return res.status(404).json({ error: 'not_found', message: 'Order not found.' });
  const payments = db
    .prepare('SELECT id, method_name, amount, reference, status, admin_note, proof_file, created_at FROM payments WHERE order_id = ? ORDER BY id DESC')
    .all(order.id);
  const invoice = db.prepare('SELECT * FROM invoices WHERE order_id = ?').get(order.id);
  res.json({ order, payments, invoice: invoice || null });
});

router.post('/orders', (req, res) => {
  const planId = Number(req.body?.planId);
  const cycle = req.body?.cycle === 'yearly' ? 'yearly' : 'monthly';
  const quantity = Math.max(1, Math.min(20, Number(req.body?.quantity) || 1));
  const code = String(req.body?.code || '').trim().toUpperCase();
  const notes = String(req.body?.notes || '').slice(0, 500);
  const plan = db.prepare('SELECT * FROM plans WHERE id = ? AND active = 1').get(planId);
  if (!plan) return res.status(404).json({ error: 'not_found', message: 'That plan is not available.' });
  if (plan.stock !== null && plan.stock < quantity) {
    return res.status(409).json({ error: 'out_of_stock', message: 'Not enough stock is available for this plan.' });
  }
  const quote = computeQuote(plan, cycle, quantity, code);
  const business = getSetting('business', {}) || {};
  const number = nextNumber('ORD', 'orders', 'number');
  const info = db
    .prepare(
      `INSERT INTO orders (number, user_id, plan_id, plan_snapshot, kind, billing_cycle, quantity, unit_price, subtotal,
        discount_code, discount_amount, total, currency, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
    )
    .run(
      number,
      req.user.id,
      plan.id,
      JSON.stringify({
        name: plan.name,
        slug: plan.slug,
        ram_mb: plan.ram_mb,
        cpu_cores: plan.cpu_cores,
        storage_gb: plan.storage_gb,
        player_slots: plan.player_slots,
        bandwidth_tb: plan.bandwidth_tb,
        location_id: plan.location_id,
        os_options: plan.os_options,
        game_name: plan.game_name,
      }),
      plan.category,
      cycle,
      quantity,
      quote.unit,
      quote.subtotal,
      quote.discountCode,
      quote.discountAmount,
      quote.total,
      business.defaultCurrency || 'USD',
      notes,
    );
  db.prepare(
    'INSERT INTO invoices (number, order_id, user_id, amount, currency, status, description, due_at) VALUES (?, ?, ?, ?, ?, ?, ?, datetime(\'now\', ?))',
  ).run(
    nextNumber('INV', 'invoices', 'number'),
    info.lastInsertRowid,
    req.user.id,
    quote.total,
    business.defaultCurrency || 'USD',
    'unpaid',
    `Order ${number} — ${plan.name} (${cycle})`,
    `+${Number(business.invoiceDueDays || 7)} days`,
  );
  notify({ userId: req.user.id, type: 'order', title: `Order ${number} created`, body: 'Submit your payment to start verification.', link: `/dashboard/orders/${info.lastInsertRowid}` });
  const admins = db.prepare('SELECT id FROM users WHERE is_super_owner = 1').all();
  for (const admin of admins) {
    notify({ userId: admin.id, type: 'order', title: `New order ${number}`, body: `${req.user.email} ordered ${plan.name} (${cycle}).`, link: `/admin/orders/${info.lastInsertRowid}` });
  }
  audit({ userId: req.user.id, actorEmail: req.user.email, action: 'order.created', targetType: 'order', targetId: info.lastInsertRowid, meta: { plan: plan.slug, total: quote.total }, ip: req.ip });
  res.status(201).json({ ok: true, orderId: info.lastInsertRowid, number, total: quote.total, discountMessage: quote.discountMessage });
});

router.post('/orders/:id/cancel', (req, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!order) return res.status(404).json({ error: 'not_found', message: 'Order not found.' });
  if (!['pending', 'payment_submitted'].includes(order.status)) {
    return res.status(409).json({ error: 'invalid_state', message: 'This order can no longer be cancelled. Open a ticket for help.' });
  }
  db.prepare("UPDATE orders SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?").run(order.id);
  db.prepare("UPDATE invoices SET status = 'void' WHERE order_id = ? AND status = 'unpaid'").run(order.id);
  db.prepare("UPDATE payments SET status = 'rejected', admin_note = COALESCE(NULLIF(admin_note,''), 'Order cancelled by customer') WHERE order_id = ? AND status = 'submitted'").run(order.id);
  audit({ userId: req.user.id, actorEmail: req.user.email, action: 'order.cancelled_by_customer', targetType: 'order', targetId: order.id, ip: req.ip });
  res.json({ ok: true });
});

router.post('/payments', upload.single('proof'), (req, res) => {
  const orderId = Number(req.body?.orderId);
  const methodId = Number(req.body?.methodId);
  const reference = String(req.body?.reference || '').slice(0, 120);
  const senderName = String(req.body?.senderName || '').slice(0, 120);
  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(orderId, req.user.id);
  if (!order) return res.status(404).json({ error: 'not_found', message: 'Order not found.' });
  if (!['pending', 'payment_submitted'].includes(order.status)) {
    return res.status(409).json({ error: 'invalid_state', message: 'This order is not accepting payment submissions.' });
  }
  const method = db.prepare('SELECT * FROM payment_methods WHERE id = ? AND enabled = 1').get(methodId);
  if (!method) return res.status(400).json({ error: 'invalid_method', message: 'Choose an enabled payment method.' });
  if (!reference && !req.file) {
    return res.status(400).json({ error: 'missing_reference', message: 'Add a transaction reference or upload a payment proof.' });
  }
  const info = db
    .prepare(
      `INSERT INTO payments (order_id, user_id, method_id, method_name, amount, currency, reference, sender_name, proof_file, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted')`,
    )
    .run(order.id, req.user.id, method.id, method.name, order.total, order.currency, reference, senderName, publicUploadUrl(req.file?.filename));
  db.prepare("UPDATE orders SET status = 'payment_submitted', updated_at = datetime('now') WHERE id = ?").run(order.id);
  notify({ userId: req.user.id, type: 'payment', title: 'Payment submitted for review', body: `Order ${order.number} is awaiting verification.`, link: `/dashboard/orders/${order.id}` });
  const admins = db.prepare('SELECT id FROM users WHERE is_super_owner = 1').all();
  for (const admin of admins) {
    notify({ userId: admin.id, type: 'payment', title: `Payment proof for ${order.number}`, body: `${req.user.email} submitted a ${method.name} payment of ${order.currency} ${order.total}.`, link: '/admin/payments' });
  }
  audit({ userId: req.user.id, actorEmail: req.user.email, action: 'payment.submitted', targetType: 'payment', targetId: info.lastInsertRowid, meta: { order: order.number, method: method.name }, ip: req.ip });
  res.status(201).json({ ok: true, message: 'Payment proof submitted. Our billing team will verify it.' });
});

router.get('/payments', (req, res) => {
  const rows = db
    .prepare(
      `SELECT p.*, o.number AS order_number FROM payments p JOIN orders o ON o.id = p.order_id WHERE p.user_id = ? ORDER BY p.created_at DESC`,
    )
    .all(req.user.id);
  res.json({ payments: rows });
});

router.get('/invoices', (req, res) => {
  const rows = db.prepare('SELECT * FROM invoices WHERE user_id = ? ORDER BY issued_at DESC').all(req.user.id);
  res.json({ invoices: rows });
});

router.get('/invoices/:id', (req, res) => {
  const invoice = db.prepare('SELECT * FROM invoices WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!invoice) return res.status(404).json({ error: 'not_found', message: 'Invoice not found.' });
  const order = invoice.order_id ? db.prepare('SELECT * FROM orders WHERE id = ?').get(invoice.order_id) : null;
  res.json({ invoice, order });
});

// Tickets
router.get('/tickets', (req, res) => {
  const rows = db.prepare('SELECT * FROM tickets WHERE user_id = ? ORDER BY updated_at DESC').all(req.user.id);
  res.json({ tickets: rows });
});

router.post('/tickets', (req, res) => {
  const subject = String(req.body?.subject || '').trim().slice(0, 200);
  const message = String(req.body?.message || '').trim();
  const department = String(req.body?.department || 'general');
  const priority = String(req.body?.priority || 'normal');
  const serviceId = req.body?.serviceId ? Number(req.body.serviceId) : null;
  if (subject.length < 4) return res.status(400).json({ error: 'invalid_subject', message: 'Add a subject of at least 4 characters.' });
  if (message.length < 10) return res.status(400).json({ error: 'invalid_message', message: 'Describe your issue in at least 10 characters.' });
  if (!['general', 'billing', 'technical', 'sales'].includes(department)) {
    return res.status(400).json({ error: 'invalid_department', message: 'Choose a valid department.' });
  }
  if (!['low', 'normal', 'high', 'urgent'].includes(priority)) {
    return res.status(400).json({ error: 'invalid_priority', message: 'Choose a valid priority.' });
  }
  if (serviceId) {
    const svc = db.prepare('SELECT id FROM services WHERE id = ? AND user_id = ?').get(serviceId, req.user.id);
    if (!svc) return res.status(400).json({ error: 'invalid_service', message: 'That service does not belong to your account.' });
  }
  const number = nextNumber('TKT', 'tickets', 'number');
  const info = db
    .prepare('INSERT INTO tickets (number, user_id, subject, department, priority, status) VALUES (?, ?, ?, ?, ?, ?)')
    .run(number, req.user.id, subject, department, priority, 'open');
  db.prepare('INSERT INTO ticket_messages (ticket_id, user_id, author_name, is_staff, body) VALUES (?, ?, ?, 0, ?)').run(
    info.lastInsertRowid,
    req.user.id,
    req.user.name,
    serviceId ? `${message}\n\n[Related service #${serviceId}]` : message,
  );
  const admins = db.prepare('SELECT id FROM users WHERE is_super_owner = 1').all();
  for (const admin of admins) {
    notify({ userId: admin.id, type: 'ticket', title: `New ticket ${number}`, body: `${req.user.email}: ${subject}`, link: `/admin/tickets/${info.lastInsertRowid}` });
  }
  audit({ userId: req.user.id, actorEmail: req.user.email, action: 'ticket.created', targetType: 'ticket', targetId: info.lastInsertRowid, ip: req.ip });
  res.status(201).json({ ok: true, ticketId: info.lastInsertRowid, number });
});

router.get('/tickets/:id', (req, res) => {
  const ticket = db.prepare('SELECT * FROM tickets WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!ticket) return res.status(404).json({ error: 'not_found', message: 'Ticket not found.' });
  const messages = db.prepare('SELECT * FROM ticket_messages WHERE ticket_id = ? ORDER BY id').all(ticket.id);
  res.json({ ticket, messages });
});

router.post('/tickets/:id/messages', upload.array('attachments', 4), (req, res) => {
  const ticket = db.prepare('SELECT * FROM tickets WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!ticket) return res.status(404).json({ error: 'not_found', message: 'Ticket not found.' });
  if (ticket.status === 'closed') return res.status(409).json({ error: 'closed', message: 'This ticket is closed. Open a new ticket.' });
  const body = String(req.body?.message || '').trim();
  if (body.length < 2) return res.status(400).json({ error: 'invalid_message', message: 'Write a reply first.' });
  const files = (req.files || []).map((f) => publicUploadUrl(f.filename));
  db.prepare('INSERT INTO ticket_messages (ticket_id, user_id, author_name, is_staff, body, attachments) VALUES (?, ?, ?, 0, ?, ?)').run(
    ticket.id,
    req.user.id,
    req.user.name,
    body,
    JSON.stringify(files),
  );
  db.prepare("UPDATE tickets SET status = 'open', updated_at = datetime('now') WHERE id = ?").run(ticket.id);
  const admins = db.prepare('SELECT id FROM users WHERE is_super_owner = 1').all();
  for (const admin of admins) {
    notify({ userId: admin.id, type: 'ticket', title: `Reply on ${ticket.number}`, body: body.slice(0, 120), link: `/admin/tickets/${ticket.id}` });
  }
  res.status(201).json({ ok: true });
});

router.post('/tickets/:id/close', (req, res) => {
  const ticket = db.prepare('SELECT * FROM tickets WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!ticket) return res.status(404).json({ error: 'not_found', message: 'Ticket not found.' });
  db.prepare("UPDATE tickets SET status = 'closed', updated_at = datetime('now') WHERE id = ?").run(ticket.id);
  res.json({ ok: true });
});

// Notifications
router.get('/notifications', (req, res) => {
  const rows = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? OR user_id IS NULL ORDER BY created_at DESC LIMIT 50')
    .all(req.user.id);
  res.json({ notifications: rows });
});

router.post('/notifications/:id/read', (req, res) => {
  db.prepare("UPDATE notifications SET read_at = datetime('now') WHERE id = ? AND (user_id = ? OR user_id IS NULL)").run(
    req.params.id,
    req.user.id,
  );
  res.json({ ok: true });
});

router.post('/notifications/read-all', (req, res) => {
  db.prepare("UPDATE notifications SET read_at = datetime('now') WHERE (user_id = ? OR user_id IS NULL) AND read_at IS NULL").run(req.user.id);
  res.json({ ok: true });
});

export default router;
