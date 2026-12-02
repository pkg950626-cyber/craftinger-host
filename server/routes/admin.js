import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import db, {
  BACKUP_DIR,
  getSetting,
  setSetting,
  patchSetting,
  audit,
  notify,
  nextNumber,
} from '../db.js';
import { requireAuth, requireAdmin } from '../lib/auth.js';
import { PERMISSIONS, ALL_PERMISSIONS, can, parsePermissions } from '../lib/permissions.js';
import { hashPassword, randomToken, encryptSecret, decryptSecret, maskSecret, slugify } from '../lib/crypto.js';
import { ADAPTER_TYPES, adapterFor, nodeConfig, integrationStatus } from '../lib/adapters.js';
import { THEME_PRESETS, FONT_STACKS, defaultAppearance } from '../lib/theme.js';
import { upload, publicUploadUrl } from '../lib/upload.js';

const router = express.Router();
router.use(requireAuth);

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function log(req, action, targetType, targetId, meta = {}) {
  audit({
    userId: req.user.id,
    actorEmail: req.user.email,
    action,
    targetType,
    targetId,
    meta,
    ip: req.ip,
  });
}

function fail(res, status, message, code = 'error') {
  return res.status(status).json({ error: code, message });
}

function number(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function bool(value, fallback = 0) {
  if (value === undefined || value === null || value === '') return fallback;
  return value === true || value === 1 || value === '1' || value === 'true' ? 1 : 0;
}

/* ------------------------------------------------------------------ dashboard */

router.get('/overview', requireAdmin('dashboard.view'), (req, res) => {
  const count = (sql, ...args) => db.prepare(sql).get(...args)?.c ?? 0;
  const revenue = db
    .prepare("SELECT COALESCE(SUM(total),0) AS s FROM orders WHERE status IN ('active','processing','approved') AND is_gift = 0")
    .get().s;
  const pendingRevenue = db
    .prepare("SELECT COALESCE(SUM(total),0) AS s FROM orders WHERE status IN ('pending','payment_submitted')")
    .get().s;
  const recentOrders = db
    .prepare(
      `SELECT o.id, o.number, o.status, o.total, o.currency, o.kind, o.created_at, u.email, p.name AS plan_name
       FROM orders o LEFT JOIN users u ON u.id = o.user_id LEFT JOIN plans p ON p.id = o.plan_id
       ORDER BY o.id DESC LIMIT 8`,
    )
    .all();
  const nodes = db.prepare('SELECT id, name, status, adapter, ram_mb, cpu_cores, storage_gb FROM nodes ORDER BY id').all();
  res.json({
    stats: {
      users: count('SELECT COUNT(*) AS c FROM users'),
      customers: count("SELECT COUNT(*) AS c FROM users WHERE status = 'active'"),
      services: count('SELECT COUNT(*) AS c FROM services'),
      activeServices: count("SELECT COUNT(*) AS c FROM services WHERE status = 'active'"),
      orders: count('SELECT COUNT(*) AS c FROM orders'),
      pendingOrders: count("SELECT COUNT(*) AS c FROM orders WHERE status IN ('pending','payment_submitted')"),
      openTickets: count("SELECT COUNT(*) AS c FROM tickets WHERE status IN ('open','pending')"),
      paymentsToReview: count("SELECT COUNT(*) AS c FROM payments WHERE status = 'submitted'"),
      revenue: Number(revenue.toFixed(2)),
      pendingRevenue: Number(pendingRevenue.toFixed(2)),
      nodes: nodes.length,
      verifiedNodes: nodes.filter((n) => n.status === 'online').length,
    },
    recentOrders,
    nodes,
    integrations: integrationStatus(),
  });
});

router.get('/permissions', requireAdmin('roles.view'), (req, res) => {
  res.json({ permissions: PERMISSIONS.map(([key, label]) => ({ key, label })) });
});

/* ---------------------------------------------------------------------- users */

router.get('/users', requireAdmin('users.view'), (req, res) => {
  const { search = '', status = '', role = '', sort = 'created_at', dir = 'desc' } = req.query;
  const sortable = ['created_at', 'email', 'name', 'status', 'wallet_balance', 'last_login_at'];
  const orderBy = sortable.includes(String(sort)) ? sort : 'created_at';
  const direction = String(dir).toLowerCase() === 'asc' ? 'ASC' : 'DESC';
  const where = [];
  const args = [];
  if (search) {
    where.push('(u.email LIKE ? OR u.name LIKE ?)');
    args.push(`%${search}%`, `%${search}%`);
  }
  if (status) {
    where.push('u.status = ?');
    args.push(status);
  }
  if (role) {
    where.push('u.role_id = ?');
    args.push(Number(role));
  }
  const sql = `SELECT u.id, u.email, u.name, u.status, u.is_super_owner, u.role_id, u.wallet_balance,
                      u.created_at, u.last_login_at, u.email_verified, r.name AS role_name, r.slug AS role_slug,
                      (SELECT COUNT(*) FROM services s WHERE s.user_id = u.id) AS services_count,
                      (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS orders_count
               FROM users u LEFT JOIN roles r ON r.id = u.role_id
               ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
               ORDER BY u.${orderBy} ${direction} LIMIT 300`;
  res.json({ users: db.prepare(sql).all(...args) });
});

router.post('/users', requireAdmin('users.manage'), (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const name = String(req.body.name || '').trim();
  const password = String(req.body.password || '');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail(res, 400, 'Enter a valid email address.', 'invalid_email');
  if (name.length < 2) return fail(res, 400, 'Enter the customer name.', 'invalid_name');
  if (password.length < 10) return fail(res, 400, 'Use a password of at least 10 characters.', 'weak_password');
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) return fail(res, 409, 'That email is already registered.', 'duplicate');
  const roleId = req.body.role_id ? Number(req.body.role_id) : null;
  if (roleId && !db.prepare('SELECT 1 FROM roles WHERE id = ?').get(roleId)) return fail(res, 400, 'Unknown role.', 'invalid_role');
  const info = db
    .prepare("INSERT INTO users (email, password_hash, name, role_id, status, must_change_password) VALUES (?, ?, ?, ?, 'active', 1)")
    .run(email, hashPassword(password), name, roleId);
  log(req, 'user.create', 'user', info.lastInsertRowid, { email });
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

router.put('/users/:id', requireAdmin('users.manage'), (req, res) => {
  const id = Number(req.params.id);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!user) return fail(res, 404, 'User not found.', 'not_found');
  const name = String(req.body.name ?? user.name).trim();
  const email = String(req.body.email ?? user.email).trim().toLowerCase();
  const phone = String(req.body.phone ?? user.phone ?? '');
  const company = String(req.body.company ?? user.company ?? '');
  const country = String(req.body.country ?? user.country ?? '');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail(res, 400, 'Enter a valid email address.', 'invalid_email');
  const clash = db.prepare('SELECT 1 FROM users WHERE email = ? AND id != ?').get(email, id);
  if (clash) return fail(res, 409, 'Another account already uses that email.', 'duplicate');
  db.prepare('UPDATE users SET name = ?, email = ?, phone = ?, company = ?, country = ? WHERE id = ?').run(
    name, email, phone, company, country, id,
  );
  log(req, 'user.update', 'user', id, { email });
  res.json({ ok: true });
});

router.post('/users/:id/role', requireAdmin('roles.manage'), (req, res) => {
  const id = Number(req.params.id);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!user) return fail(res, 404, 'User not found.', 'not_found');
  const roleId = req.body.role_id ? Number(req.body.role_id) : null;
  if (roleId && !db.prepare('SELECT 1 FROM roles WHERE id = ?').get(roleId)) return fail(res, 400, 'Unknown role.', 'invalid_role');
  if (user.is_super_owner && !req.user.is_super_owner) {
    return fail(res, 403, 'Only a super owner can change another super owner.', 'forbidden');
  }
  db.prepare('UPDATE users SET role_id = ? WHERE id = ?').run(roleId, id);
  log(req, 'user.role', 'user', id, { role_id: roleId });
  res.json({ ok: true });
});

router.post('/users/:id/status', requireAdmin('users.manage'), (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body.status || '');
  if (!['active', 'suspended', 'pending'].includes(status)) return fail(res, 400, 'Unknown status.', 'invalid_status');
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!user) return fail(res, 404, 'User not found.', 'not_found');
  if (user.is_super_owner) return fail(res, 403, 'Super owner accounts cannot be suspended.', 'protected');
  db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, id);
  if (status === 'suspended') db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
  notify({
    userId: id,
    type: status === 'suspended' ? 'warning' : 'success',
    title: status === 'suspended' ? 'Your account was suspended' : 'Your account was restored',
    body: String(req.body.reason || ''),
    link: '/dashboard',
  });
  log(req, `user.${status === 'suspended' ? 'suspend' : 'restore'}`, 'user', id, { reason: req.body.reason || '' });
  res.json({ ok: true });
});

router.post('/users/:id/revoke-admin', requireAdmin('roles.manage'), (req, res) => {
  const id = Number(req.params.id);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!user) return fail(res, 404, 'User not found.', 'not_found');
  if (user.is_super_owner) return fail(res, 403, 'Remove super owner status in the database directly; it cannot be revoked from the panel.', 'protected');
  const customerRole = db.prepare("SELECT id FROM roles WHERE slug = 'customer'").get();
  db.prepare('UPDATE users SET role_id = ? WHERE id = ?').run(customerRole?.id ?? null, id);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
  log(req, 'user.revoke_admin', 'user', id, {});
  res.json({ ok: true });
});

router.post('/users/:id/reset-password', requireAdmin('users.manage'), (req, res) => {
  const id = Number(req.params.id);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!user) return fail(res, 404, 'User not found.', 'not_found');
  const temp = `Craft-${randomToken(6)}`;
  db.prepare('UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?').run(hashPassword(temp), id);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
  log(req, 'user.password_reset', 'user', id, {});
  res.json({ ok: true, temporaryPassword: temp });
});

router.post('/users/:id/wallet', requireAdmin('users.manage'), (req, res) => {
  const id = Number(req.params.id);
  const amount = number(req.body.amount);
  if (!amount) return fail(res, 400, 'Enter a non-zero amount.', 'invalid_amount');
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!user) return fail(res, 404, 'User not found.', 'not_found');
  const next = Number((Number(user.wallet_balance || 0) + amount).toFixed(2));
  if (next < 0) return fail(res, 400, 'The wallet balance cannot go below zero.', 'invalid_amount');
  db.prepare('UPDATE users SET wallet_balance = ? WHERE id = ?').run(next, id);
  notify({
    userId: id,
    type: 'info',
    title: amount > 0 ? 'Credit added to your wallet' : 'Wallet adjustment',
    body: `${amount > 0 ? '+' : ''}${amount.toFixed(2)} ${getSetting('general', {}).currency || 'USD'}. ${String(req.body.note || '')}`,
    link: '/dashboard/invoices',
  });
  log(req, 'user.wallet', 'user', id, { amount });
  res.json({ ok: true, wallet_balance: next });
});

/* ---------------------------------------------------------------------- roles */

router.get('/roles', requireAdmin('roles.view'), (req, res) => {
  const roles = db
    .prepare(
      `SELECT r.*, (SELECT COUNT(*) FROM users u WHERE u.role_id = r.id) AS user_count FROM roles r ORDER BY r.id`,
    )
    .all()
    .map((r) => ({ ...r, permissions: parsePermissions(r.permissions) }));
  res.json({ roles, allPermissions: ALL_PERMISSIONS });
});

router.post('/roles', requireAdmin('roles.manage'), (req, res) => {
  const name = String(req.body.name || '').trim();
  if (name.length < 2) return fail(res, 400, 'Enter a role name.', 'invalid_name');
  const perms = (Array.isArray(req.body.permissions) ? req.body.permissions : []).filter((p) => ALL_PERMISSIONS.includes(p));
  if (!req.user.is_super_owner && perms.includes('roles.manage')) {
    return fail(res, 403, 'Only a super owner can grant role management.', 'forbidden');
  }
  let slug = slugify(name);
  if (db.prepare('SELECT 1 FROM roles WHERE slug = ?').get(slug)) slug = `${slug}-${randomToken(2).toLowerCase()}`;
  const info = db
    .prepare("INSERT INTO roles (name, slug, description, permissions, is_system) VALUES (?, ?, ?, ?, 0)")
    .run(name, slug, String(req.body.description || ''), JSON.stringify(perms));
  log(req, 'role.create', 'role', info.lastInsertRowid, { name, permissions: perms });
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

router.put('/roles/:id', requireAdmin('roles.manage'), (req, res) => {
  const id = Number(req.params.id);
  const role = db.prepare('SELECT * FROM roles WHERE id = ?').get(id);
  if (!role) return fail(res, 404, 'Role not found.', 'not_found');
  const perms = (Array.isArray(req.body.permissions) ? req.body.permissions : parsePermissions(role.permissions)).filter((p) =>
    ALL_PERMISSIONS.includes(p),
  );
  if (!req.user.is_super_owner) {
    const current = parsePermissions(role.permissions);
    const gained = perms.filter((p) => !current.includes(p));
    const lost = current.filter((p) => !perms.includes(p));
    if (gained.length || lost.length) {
      return fail(res, 403, 'Only a super owner can change permissions on an existing role.', 'forbidden');
    }
  }
  db.prepare('UPDATE roles SET name = ?, description = ?, permissions = ? WHERE id = ?').run(
    String(req.body.name ?? role.name),
    String(req.body.description ?? role.description ?? ''),
    JSON.stringify(perms),
    id,
  );
  log(req, 'role.update', 'role', id, { permissions: perms });
  res.json({ ok: true });
});

router.delete('/roles/:id', requireAdmin('roles.manage'), (req, res) => {
  const id = Number(req.params.id);
  const role = db.prepare('SELECT * FROM roles WHERE id = ?').get(id);
  if (!role) return fail(res, 404, 'Role not found.', 'not_found');
  if (role.is_system) return fail(res, 400, 'Built-in roles cannot be deleted.', 'protected');
  const used = db.prepare('SELECT COUNT(*) AS c FROM users WHERE role_id = ?').get(id).c;
  if (used) return fail(res, 400, 'Move those users to another role first.', 'in_use');
  db.prepare('DELETE FROM roles WHERE id = ?').run(id);
  log(req, 'role.delete', 'role', id, { name: role.name });
  res.json({ ok: true });
});

/* ---------------------------------------------------------------------- plans */

const PLAN_FIELDS = [
  'category', 'game_slug', 'game_name', 'name', 'slug', 'description', 'price_monthly', 'price_yearly',
  'setup_fee', 'discount_percent', 'ram_mb', 'cpu_cores', 'cpu_desc', 'storage_gb', 'storage_type',
  'bandwidth_tb', 'network_speed', 'player_slots', 'ipv4_count', 'os_options', 'location_id', 'stock',
  'featured', 'active', 'sort_order',
];

function planPayload(body, existing = {}) {
  const out = {};
  out.category = String(body.category ?? existing.category ?? 'game');
  if (!['game', 'vps', 'dedicated'].includes(out.category)) out.category = 'game';
  out.game_slug = String(body.game_slug ?? existing.game_slug ?? '');
  out.game_name = String(body.game_name ?? existing.game_name ?? '');
  out.name = String(body.name ?? existing.name ?? '').trim();
  out.slug = slugify(String(body.slug ?? existing.slug ?? out.name));
  out.description = String(body.description ?? existing.description ?? '');
  out.price_monthly = Math.max(0, number(body.price_monthly, existing.price_monthly ?? 0));
  out.price_yearly = Math.max(0, number(body.price_yearly, existing.price_yearly ?? 0));
  out.setup_fee = Math.max(0, number(body.setup_fee, existing.setup_fee ?? 0));
  out.discount_percent = Math.min(90, Math.max(0, number(body.discount_percent, existing.discount_percent ?? 0)));
  out.ram_mb = body.ram_mb === '' || body.ram_mb === null ? null : Math.round(number(body.ram_mb, existing.ram_mb ?? 0)) || null;
  out.cpu_cores = body.cpu_cores === '' || body.cpu_cores === null ? null : number(body.cpu_cores, existing.cpu_cores ?? 0) || null;
  out.cpu_desc = String(body.cpu_desc ?? existing.cpu_desc ?? '');
  out.storage_gb = body.storage_gb === '' || body.storage_gb === null ? null : Math.round(number(body.storage_gb, existing.storage_gb ?? 0)) || null;
  out.storage_type = String(body.storage_type ?? existing.storage_type ?? 'NVMe');
  out.bandwidth_tb = body.bandwidth_tb === '' || body.bandwidth_tb === null ? null : number(body.bandwidth_tb, existing.bandwidth_tb ?? 0) || null;
  out.network_speed = String(body.network_speed ?? existing.network_speed ?? '');
  out.player_slots = body.player_slots === '' || body.player_slots === null ? null : Math.round(number(body.player_slots, existing.player_slots ?? 0)) || null;
  out.ipv4_count = Math.max(0, Math.round(number(body.ipv4_count, existing.ipv4_count ?? 1)));
  const os = body.os_options ?? existing.os_options ?? [];
  out.os_options = JSON.stringify(Array.isArray(os) ? os : String(os).split(',').map((s) => s.trim()).filter(Boolean));
  out.location_id = body.location_id ? Number(body.location_id) : null;
  out.stock = body.stock === '' || body.stock === null || body.stock === undefined ? null : Math.max(0, Math.round(number(body.stock, 0)));
  out.featured = bool(body.featured, existing.featured ?? 0);
  out.active = bool(body.active, existing.active ?? 1);
  out.sort_order = Math.round(number(body.sort_order, existing.sort_order ?? 0));
  return out;
}

router.get('/plans', requireAdmin('plans.view'), (req, res) => {
  const rows = db
    .prepare(
      `SELECT p.*, l.name AS location_name FROM plans p LEFT JOIN locations l ON l.id = p.location_id
       ORDER BY p.category, p.sort_order, p.price_monthly`,
    )
    .all()
    .map((p) => ({ ...p, os_options: JSON.parse(p.os_options || '[]') }));
  res.json({ plans: rows, categories: ['game', 'vps', 'dedicated'] });
});

router.post('/plans', requireAdmin('plans.manage'), (req, res) => {
  const p = planPayload(req.body);
  if (p.name.length < 2) return fail(res, 400, 'Enter a plan name.', 'invalid_name');
  if (db.prepare('SELECT 1 FROM plans WHERE slug = ?').get(p.slug)) p.slug = `${p.slug}-${randomToken(2).toLowerCase()}`;
  if (p.location_id && !db.prepare('SELECT 1 FROM locations WHERE id = ?').get(p.location_id)) p.location_id = null;
  const cols = PLAN_FIELDS.join(', ');
  const marks = PLAN_FIELDS.map(() => '?').join(', ');
  const info = db.prepare(`INSERT INTO plans (${cols}) VALUES (${marks})`).run(...PLAN_FIELDS.map((f) => p[f]));
  log(req, 'plan.create', 'plan', info.lastInsertRowid, { name: p.name, category: p.category });
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

router.put('/plans/:id', requireAdmin('plans.manage'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM plans WHERE id = ?').get(id);
  if (!existing) return fail(res, 404, 'Plan not found.', 'not_found');
  const p = planPayload(req.body, existing);
  if (db.prepare('SELECT 1 FROM plans WHERE slug = ? AND id != ?').get(p.slug, id)) {
    p.slug = `${p.slug}-${randomToken(2).toLowerCase()}`;
  }
  db.prepare(`UPDATE plans SET ${PLAN_FIELDS.map((f) => `${f} = ?`).join(', ')}, updated_at = datetime('now') WHERE id = ?`).run(
    ...PLAN_FIELDS.map((f) => p[f]),
    id,
  );
  log(req, 'plan.update', 'plan', id, { name: p.name });
  res.json({ ok: true });
});

router.post('/plans/:id/duplicate', requireAdmin('plans.manage'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM plans WHERE id = ?').get(id);
  if (!existing) return fail(res, 404, 'Plan not found.', 'not_found');
  const copy = { ...existing, name: `${existing.name} copy`, slug: `${existing.slug}-copy-${randomToken(2).toLowerCase()}` };
  const info = db
    .prepare(`INSERT INTO plans (${PLAN_FIELDS.join(', ')}) VALUES (${PLAN_FIELDS.map(() => '?').join(', ')})`)
    .run(...PLAN_FIELDS.map((f) => copy[f]));
  log(req, 'plan.duplicate', 'plan', info.lastInsertRowid, { from: id });
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

router.delete('/plans/:id', requireAdmin('plans.manage'), (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM plans WHERE id = ?').get(id);
  if (!existing) return fail(res, 404, 'Plan not found.', 'not_found');
  const ordered = db.prepare('SELECT COUNT(*) AS c FROM orders WHERE plan_id = ?').get(id).c;
  if (ordered) {
    db.prepare('UPDATE plans SET active = 0 WHERE id = ?').run(id);
    log(req, 'plan.disable', 'plan', id, { reason: 'has orders' });
    return res.json({ ok: true, disabled: true, message: 'This plan has orders, so it was disabled instead of deleted.' });
  }
  db.prepare('DELETE FROM plans WHERE id = ?').run(id);
  log(req, 'plan.delete', 'plan', id, { name: existing.name });
  res.json({ ok: true });
});

/* ------------------------------------------------------------------ locations */

router.get('/locations', requireAdmin('locations.view'), (req, res) => {
  res.json({ locations: db.prepare('SELECT * FROM locations ORDER BY sort_order, name').all() });
});

router.post('/locations', requireAdmin('locations.manage'), (req, res) => {
  const name = String(req.body.name || '').trim();
  if (name.length < 2) return fail(res, 400, 'Enter a location name.', 'invalid_name');
  const info = db
    .prepare('INSERT INTO locations (name, city, country, region, flag, active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(name, String(req.body.city || ''), String(req.body.country || ''), String(req.body.region || ''),
      String(req.body.flag || ''), bool(req.body.active, 1), Math.round(number(req.body.sort_order)));
  log(req, 'location.create', 'location', info.lastInsertRowid, { name });
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

router.put('/locations/:id', requireAdmin('locations.manage'), (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM locations WHERE id = ?').get(id);
  if (!row) return fail(res, 404, 'Location not found.', 'not_found');
  db.prepare('UPDATE locations SET name = ?, city = ?, country = ?, region = ?, flag = ?, active = ?, sort_order = ? WHERE id = ?').run(
    String(req.body.name ?? row.name), String(req.body.city ?? row.city), String(req.body.country ?? row.country),
    String(req.body.region ?? row.region), String(req.body.flag ?? row.flag), bool(req.body.active, row.active),
    Math.round(number(req.body.sort_order, row.sort_order)), id,
  );
  log(req, 'location.update', 'location', id, {});
  res.json({ ok: true });
});

router.delete('/locations/:id', requireAdmin('locations.manage'), (req, res) => {
  const id = Number(req.params.id);
  const used = db.prepare('SELECT COUNT(*) AS c FROM plans WHERE location_id = ?').get(id).c;
  if (used) return fail(res, 400, 'Plans still use this location. Disable it instead.', 'in_use');
  db.prepare('DELETE FROM locations WHERE id = ?').run(id);
  log(req, 'location.delete', 'location', id, {});
  res.json({ ok: true });
});

/* ---------------------------------------------------- providers and nodes */

function publicNode(row) {
  return {
    ...row,
    api_key: row.api_key ? maskSecret(row.api_key) : '',
    has_key: Boolean(row.api_key),
    config: undefined,
    config_masked: Object.fromEntries(
      Object.entries(nodeConfig(row)).map(([k, v]) => [k, /key|token|secret|password/i.test(k) ? (v ? '••••••' : '') : v]),
    ),
  };
}

router.get('/providers', requireAdmin('providers.view'), (req, res) => {
  const providers = db.prepare('SELECT * FROM providers ORDER BY id').all().map((p) => ({
    ...p,
    api_key: p.api_key ? maskSecret(p.api_key) : '',
    has_key: Boolean(p.api_key),
  }));
  res.json({ providers, adapterTypes: ADAPTER_TYPES, integrations: integrationStatus() });
});

router.post('/providers', requireAdmin('providers.manage'), (req, res) => {
  const name = String(req.body.name || '').trim();
  if (name.length < 2) return fail(res, 400, 'Enter a provider name.', 'invalid_name');
  const adapter = ADAPTER_TYPES.some((a) => a.id === req.body.adapter) ? req.body.adapter : 'manual';
  const info = db
    .prepare('INSERT INTO providers (name, adapter, api_endpoint, api_key, notes, active) VALUES (?, ?, ?, ?, ?, ?)')
    .run(name, adapter, String(req.body.api_endpoint || ''), req.body.api_key ? encryptSecret(String(req.body.api_key)) : '',
      String(req.body.notes || ''), bool(req.body.active, 1));
  log(req, 'provider.create', 'provider', info.lastInsertRowid, { name, adapter });
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

router.put('/providers/:id', requireAdmin('providers.manage'), (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM providers WHERE id = ?').get(id);
  if (!row) return fail(res, 404, 'Provider not found.', 'not_found');
  const key = req.body.api_key === undefined || req.body.api_key === '' ? row.api_key : encryptSecret(String(req.body.api_key));
  db.prepare('UPDATE providers SET name = ?, adapter = ?, api_endpoint = ?, api_key = ?, notes = ?, active = ? WHERE id = ?').run(
    String(req.body.name ?? row.name), req.body.adapter ?? row.adapter, String(req.body.api_endpoint ?? row.api_endpoint),
    key, String(req.body.notes ?? row.notes), bool(req.body.active, row.active), id,
  );
  log(req, 'provider.update', 'provider', id, {});
  res.json({ ok: true });
});

router.delete('/providers/:id', requireAdmin('providers.manage'), (req, res) => {
  const id = Number(req.params.id);
  const used = db.prepare('SELECT COUNT(*) AS c FROM nodes WHERE provider_id = ?').get(id).c;
  if (used) return fail(res, 400, 'Nodes still reference this provider.', 'in_use');
  db.prepare('DELETE FROM providers WHERE id = ?').run(id);
  log(req, 'provider.delete', 'provider', id, {});
  res.json({ ok: true });
});

router.get('/nodes', requireAdmin('nodes.view'), (req, res) => {
  const rows = db
    .prepare(
      `SELECT n.*, l.name AS location_name, p.name AS provider_name FROM nodes n
       LEFT JOIN locations l ON l.id = n.location_id LEFT JOIN providers p ON p.id = n.provider_id
       ORDER BY n.id`,
    )
    .all();
  res.json({ nodes: rows.map(publicNode), adapterTypes: ADAPTER_TYPES });
});

function nodePayload(body, existing = {}) {
  return {
    name: String(body.name ?? existing.name ?? '').trim(),
    provider_id: body.provider_id ? Number(body.provider_id) : null,
    provider: String(body.provider ?? existing.provider ?? ''),
    adapter: ADAPTER_TYPES.some((a) => a.id === body.adapter) ? body.adapter : existing.adapter || 'manual',
    hostname: String(body.hostname ?? existing.hostname ?? ''),
    api_endpoint: String(body.api_endpoint ?? existing.api_endpoint ?? ''),
    location_id: body.location_id ? Number(body.location_id) : null,
    ram_mb: Math.round(number(body.ram_mb, existing.ram_mb ?? 0)),
    cpu_cores: number(body.cpu_cores, existing.cpu_cores ?? 0),
    storage_gb: Math.round(number(body.storage_gb, existing.storage_gb ?? 0)),
    notes: String(body.notes ?? existing.notes ?? ''),
    active: bool(body.active, existing.active ?? 1),
  };
}

router.post('/nodes', requireAdmin('nodes.manage'), (req, res) => {
  const n = nodePayload(req.body);
  if (n.name.length < 2) return fail(res, 400, 'Enter a node name.', 'invalid_name');
  const key = req.body.api_key ? encryptSecret(String(req.body.api_key)) : '';
  const config = req.body.config ? JSON.stringify(req.body.config) : '{}';
  const info = db
    .prepare(
      `INSERT INTO nodes (name, provider_id, provider, adapter, hostname, api_endpoint, api_key, location_id, ram_mb, cpu_cores, storage_gb, status, notes, active, config)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'unverified', ?, ?, ?)`,
    )
    .run(n.name, n.provider_id, n.provider, n.adapter, n.hostname, n.api_endpoint, key, n.location_id, n.ram_mb, n.cpu_cores,
      n.storage_gb, n.notes, n.active, config);
  log(req, 'node.create', 'node', info.lastInsertRowid, { name: n.name, adapter: n.adapter });
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

router.put('/nodes/:id', requireAdmin('nodes.manage'), (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM nodes WHERE id = ?').get(id);
  if (!row) return fail(res, 404, 'Node not found.', 'not_found');
  const n = nodePayload(req.body, row);
  const key = req.body.api_key === undefined || req.body.api_key === '' ? row.api_key : encryptSecret(String(req.body.api_key));
  const config = req.body.config ? JSON.stringify(req.body.config) : row.config || '{}';
  db.prepare(
    `UPDATE nodes SET name = ?, provider_id = ?, provider = ?, adapter = ?, hostname = ?, api_endpoint = ?, api_key = ?,
       location_id = ?, ram_mb = ?, cpu_cores = ?, storage_gb = ?, notes = ?, active = ?, config = ? WHERE id = ?`,
  ).run(n.name, n.provider_id, n.provider, n.adapter, n.hostname, n.api_endpoint, key, n.location_id, n.ram_mb, n.cpu_cores,
    n.storage_gb, n.notes, n.active, config, id);
  log(req, 'node.update', 'node', id, {});
  res.json({ ok: true });
});

router.delete('/nodes/:id', requireAdmin('nodes.manage'), (req, res) => {
  const id = Number(req.params.id);
  const used = db.prepare('SELECT COUNT(*) AS c FROM services WHERE node_id = ?').get(id).c;
  if (used) return fail(res, 400, 'Services are still assigned to this node.', 'in_use');
  db.prepare('DELETE FROM nodes WHERE id = ?').run(id);
  log(req, 'node.delete', 'node', id, {});
  res.json({ ok: true });
});

router.post('/nodes/:id/test', requireAdmin('nodes.manage'), wrap(async (req, res) => {
  const id = Number(req.params.id);
  const node = db.prepare('SELECT * FROM nodes WHERE id = ?').get(id);
  if (!node) return fail(res, 404, 'Node not found.', 'not_found');
  const adapter = adapterFor(node);
  const key = node.api_key ? decryptSecret(node.api_key) : '';
  const result = await adapter.test(node, key);
  const status = result.ok ? 'online' : result.reachable ? 'reachable' : 'unverified';
  db.prepare("UPDATE nodes SET status = ?, status_message = ?, last_checked_at = datetime('now') WHERE id = ?").run(
    status, String(result.message || '').slice(0, 500), id,
  );
  log(req, 'node.test', 'node', id, { status });
  res.json({ ok: result.ok, status, message: result.message });
}));

/* --------------------------------------------------------------------- orders */

const ORDER_STATUSES = ['pending', 'payment_submitted', 'approved', 'processing', 'active', 'suspended', 'cancelled', 'refunded'];

function serviceFromOrder(order, actorId, nodeId = null) {
  const plan = JSON.parse(order.plan_snapshot || '{}');
  const cycle = order.billing_cycle === 'yearly' ? 365 : 30;
  const expires = new Date(Date.now() + cycle * 864e5).toISOString().slice(0, 19).replace('T', ' ');
  const specs = {
    ram_mb: plan.ram_mb ?? null,
    cpu_cores: plan.cpu_cores ?? null,
    storage_gb: plan.storage_gb ?? null,
    storage_type: plan.storage_type || 'NVMe',
    bandwidth_tb: plan.bandwidth_tb ?? null,
    network_speed: plan.network_speed || '',
    player_slots: plan.player_slots ?? null,
    ipv4_count: plan.ipv4_count ?? 1,
    os_options: plan.os_options || [],
    location: plan.location_name || '',
  };
  const existing = db.prepare('SELECT * FROM services WHERE order_id = ?').get(order.id);
  if (existing) {
    db.prepare("UPDATE services SET status = 'active', node_id = COALESCE(?, node_id), expires_at = ?, updated_at = datetime('now') WHERE id = ?").run(
      nodeId, expires, existing.id,
    );
    return existing.id;
  }
  const info = db
    .prepare(
      `INSERT INTO services (user_id, order_id, plan_id, kind, name, status, node_id, location_id, specs, game_config, expires_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?, '{}', ?, datetime('now'), datetime('now'))`,
    )
    .run(order.user_id, order.id, order.plan_id, order.kind, `${plan.name || 'Service'} — ${order.number}`, nodeId,
      plan.location_id ?? null, JSON.stringify(specs), expires);
  db.prepare("INSERT INTO service_logs (service_id, source, message) VALUES (?, 'system', ?)").run(
    info.lastInsertRowid, `Service created from order ${order.number} by staff #${actorId}.`,
  );
  return Number(info.lastInsertRowid);
}

function pickNode(plan) {
  const rows = db.prepare("SELECT * FROM nodes WHERE active = 1 AND adapter != 'manual' ORDER BY id").all();
  if (!rows.length) return null;
  return rows.find((n) => n.location_id && n.location_id === plan.location_id) || rows[0];
}

router.get('/orders', requireAdmin('orders.view'), (req, res) => {
  const { status = '', search = '', kind = '' } = req.query;
  const where = [];
  const args = [];
  if (status) { where.push('o.status = ?'); args.push(status); }
  if (kind) { where.push('o.kind = ?'); args.push(kind); }
  if (search) { where.push('(o.number LIKE ? OR u.email LIKE ?)'); args.push(`%${search}%`, `%${search}%`); }
  const orders = db
    .prepare(
      `SELECT o.*, u.email, u.name AS customer_name, p.name AS plan_name,
              (SELECT COUNT(*) FROM payments pay WHERE pay.order_id = o.id AND pay.status = 'submitted') AS pending_payments
       FROM orders o LEFT JOIN users u ON u.id = o.user_id LEFT JOIN plans p ON p.id = o.plan_id
       ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY o.id DESC LIMIT 300`,
    )
    .all(...args);
  res.json({ orders, statuses: ORDER_STATUSES });
});

router.get('/orders/:id', requireAdmin('orders.view'), (req, res) => {
  const id = Number(req.params.id);
  const order = db
    .prepare(
      `SELECT o.*, u.email, u.name AS customer_name, p.name AS plan_name FROM orders o
       LEFT JOIN users u ON u.id = o.user_id LEFT JOIN plans p ON p.id = o.plan_id WHERE o.id = ?`,
    )
    .get(id);
  if (!order) return fail(res, 404, 'Order not found.', 'not_found');
  const payments = db.prepare('SELECT * FROM payments WHERE order_id = ? ORDER BY id DESC').all(id);
  const service = db.prepare('SELECT * FROM services WHERE order_id = ?').get(id);
  res.json({ order: { ...order, plan_snapshot: JSON.parse(order.plan_snapshot || '{}') }, payments, service });
});

router.post('/orders/:id/status', requireAdmin('orders.manage'), (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body.status || '');
  if (!ORDER_STATUSES.includes(status)) return fail(res, 400, 'Unknown order status.', 'invalid_status');
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!order) return fail(res, 404, 'Order not found.', 'not_found');
  db.prepare("UPDATE orders SET status = ?, admin_note = ?, updated_at = datetime('now') WHERE id = ?").run(
    status, String(req.body.admin_note ?? order.admin_note ?? ''), id,
  );
  if (status === 'suspended') db.prepare("UPDATE services SET status = 'suspended', suspended_reason = ? WHERE order_id = ?").run(String(req.body.admin_note || 'Suspended by staff'), id);
  if (status === 'active') db.prepare("UPDATE services SET status = 'active' WHERE order_id = ?").run(id);
  notify({
    userId: order.user_id,
    type: status === 'cancelled' || status === 'refunded' ? 'warning' : 'info',
    title: `Order ${order.number} is now ${status.replace('_', ' ')}`,
    body: String(req.body.admin_note || ''),
    link: `/dashboard/orders/${order.id}`,
  });
  log(req, 'order.status', 'order', id, { status });
  res.json({ ok: true });
});

router.post('/orders/:id/provision', requireAdmin('orders.manage'), wrap(async (req, res) => {
  const id = Number(req.params.id);
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!order) return fail(res, 404, 'Order not found.', 'not_found');
  if (!['approved', 'processing', 'active'].includes(order.status)) {
    return fail(res, 400, 'Approve the order before provisioning it.', 'invalid_status');
  }
  const plan = JSON.parse(order.plan_snapshot || '{}');
  const node = pickNode(plan);
  if (!node) {
    const serviceId = serviceFromOrder(order, req.user.id, null);
    db.prepare("UPDATE orders SET provision_state = 'manual', provision_message = ?, status = 'active', updated_at = datetime('now') WHERE id = ?").run(
      'No provider API node is configured. The service was created as staff-managed.', id,
    );
    log(req, 'order.provision_manual', 'order', id, { serviceId });
    return res.json({
      ok: true,
      manual: true,
      serviceId,
      message: 'No provider API node is connected. The service was created as staff-managed; configure a node to provision automatically.',
    });
  }
  const adapter = adapterFor(node);
  const key = node.api_key ? decryptSecret(node.api_key) : '';
  const result = await adapter.createServer(node, key, { plan, order });
  if (!result.ok) {
    db.prepare("UPDATE orders SET provision_state = 'failed', provision_message = ?, status = 'processing', updated_at = datetime('now') WHERE id = ?").run(
      String(result.message).slice(0, 500), id,
    );
    log(req, 'order.provision_failed', 'order', id, { message: result.message });
    return fail(res, 502, result.message, 'provision_failed');
  }
  const serviceId = serviceFromOrder(order, req.user.id, node.id);
  db.prepare('UPDATE services SET external_id = ? WHERE id = ?').run(result.externalId || '', serviceId);
  db.prepare("UPDATE orders SET provision_state = 'provisioned', provision_message = ?, status = 'active', approved_at = COALESCE(approved_at, datetime('now')), updated_at = datetime('now') WHERE id = ?").run(
    String(result.message).slice(0, 500), id,
  );
  notify({ userId: order.user_id, type: 'success', title: `Service activated for ${order.number}`, body: result.message, link: '/dashboard/services' });
  log(req, 'order.provision', 'order', id, { node: node.id, serviceId });
  res.json({ ok: true, serviceId, message: result.message });
}));

router.post('/orders/:id/approve', requireAdmin('payments.manage'), wrap(async (req, res) => {
  const id = Number(req.params.id);
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!order) return fail(res, 404, 'Order not found.', 'not_found');
  const pending = db.prepare("SELECT * FROM payments WHERE order_id = ? AND status = 'submitted'").get(id);
  if (pending) {
    db.prepare("UPDATE payments SET status = 'approved', reviewed_by = ?, reviewed_at = datetime('now'), admin_note = ? WHERE id = ?").run(
      req.user.id, String(req.body.note || 'Approved by billing.'), pending.id,
    );
  }
  db.prepare("UPDATE orders SET status = 'approved', approved_at = datetime('now'), updated_at = datetime('now') WHERE id = ?").run(id);
  db.prepare("UPDATE invoices SET status = 'paid', paid_at = datetime('now') WHERE order_id = ? AND status = 'unpaid'").run(id);
  notify({ userId: order.user_id, type: 'success', title: `Payment verified for ${order.number}`, body: 'Your order is approved and being prepared.', link: `/dashboard/orders/${id}` });
  log(req, 'order.approve', 'order', id, { paymentId: pending?.id ?? null });
  res.json({ ok: true });
}));

/* ------------------------------------------------------------------- payments */

router.get('/payments', requireAdmin('payments.view'), (req, res) => {
  const status = String(req.query.status || '');
  const rows = db
    .prepare(
      `SELECT pay.*, o.number AS order_number, o.total AS order_total, u.email
       FROM payments pay JOIN orders o ON o.id = pay.order_id LEFT JOIN users u ON u.id = pay.user_id
       ${status ? 'WHERE pay.status = ?' : ''} ORDER BY pay.id DESC LIMIT 300`,
    )
    .all(...(status ? [status] : []));
  res.json({ payments: rows });
});

router.post('/payments/:id/approve', requireAdmin('payments.manage'), (req, res) => {
  const id = Number(req.params.id);
  const payment = db.prepare('SELECT * FROM payments WHERE id = ?').get(id);
  if (!payment) return fail(res, 404, 'Payment not found.', 'not_found');
  if (payment.status !== 'submitted') return fail(res, 400, 'This payment was already reviewed.', 'already_reviewed');
  db.prepare("UPDATE payments SET status = 'approved', reviewed_by = ?, reviewed_at = datetime('now'), admin_note = ? WHERE id = ?").run(
    req.user.id, String(req.body.note || ''), id,
  );
  db.prepare("UPDATE orders SET status = 'approved', approved_at = datetime('now'), updated_at = datetime('now') WHERE id = ?").run(payment.order_id);
  db.prepare("UPDATE invoices SET status = 'paid', paid_at = datetime('now') WHERE order_id = ? AND status = 'unpaid'").run(payment.order_id);
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(payment.order_id);
  notify({ userId: payment.user_id, type: 'success', title: `Payment verified for ${order.number}`, body: 'Your payment is confirmed.', link: `/dashboard/orders/${order.id}` });
  log(req, 'payment.approve', 'payment', id, { order: payment.order_id });
  res.json({ ok: true });
});

router.post('/payments/:id/reject', requireAdmin('payments.manage'), (req, res) => {
  const id = Number(req.params.id);
  const note = String(req.body.note || '').trim();
  if (note.length < 3) return fail(res, 400, 'Add a verification note explaining the rejection.', 'note_required');
  const payment = db.prepare('SELECT * FROM payments WHERE id = ?').get(id);
  if (!payment) return fail(res, 404, 'Payment not found.', 'not_found');
  if (payment.status !== 'submitted') return fail(res, 400, 'This payment was already reviewed.', 'already_reviewed');
  db.prepare("UPDATE payments SET status = 'rejected', reviewed_by = ?, reviewed_at = datetime('now'), admin_note = ? WHERE id = ?").run(
    req.user.id, note, id,
  );
  db.prepare("UPDATE orders SET status = 'pending', updated_at = datetime('now') WHERE id = ?").run(payment.order_id);
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(payment.order_id);
  notify({ userId: payment.user_id, type: 'warning', title: `Payment rejected for ${order.number}`, body: note, link: `/dashboard/orders/${order.id}` });
  log(req, 'payment.reject', 'payment', id, { note });
  res.json({ ok: true });
});

router.get('/payment-methods', requireAdmin('payments.view'), (req, res) => {
  res.json({ methods: db.prepare('SELECT * FROM payment_methods ORDER BY sort_order, id').all() });
});

router.post('/payment-methods', requireAdmin('payments.manage'), (req, res) => {
  const name = String(req.body.name || '').trim();
  if (name.length < 2) return fail(res, 400, 'Enter a payment method name.', 'invalid_name');
  const accountNumber = String(req.body.account_number || '').trim();
  const instructions = String(req.body.instructions || '').trim();
  const enabled = bool(req.body.enabled, 1);
  // A method customers can pick must carry the details they need to pay.
  if (enabled && !accountNumber && !instructions) {
    return fail(res, 400, 'Add an account number or payment instructions before enabling this method.', 'missing_details');
  }
  const info = db
    .prepare('INSERT INTO payment_methods (name, type, account_title, account_number, instructions, qr_image, logo, enabled, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(name, String(req.body.type || 'manual'), String(req.body.account_title || ''), accountNumber,
      instructions, String(req.body.qr_image || ''), String(req.body.logo || ''),
      enabled, Math.round(number(req.body.sort_order)));
  log(req, 'payment_method.create', 'payment_method', info.lastInsertRowid, { name });
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

router.put('/payment-methods/:id', requireAdmin('payments.manage'), (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM payment_methods WHERE id = ?').get(id);
  if (!row) return fail(res, 404, 'Payment method not found.', 'not_found');
  const next = {
    name: String(req.body.name ?? row.name),
    type: String(req.body.type ?? row.type),
    account_title: String(req.body.account_title ?? row.account_title),
    account_number: String(req.body.account_number ?? row.account_number).trim(),
    instructions: String(req.body.instructions ?? row.instructions).trim(),
    qr_image: String(req.body.qr_image ?? row.qr_image),
    logo: String(req.body.logo ?? row.logo),
    enabled: bool(req.body.enabled, row.enabled),
    sort_order: Math.round(number(req.body.sort_order, row.sort_order)),
  };
  if (next.enabled && !next.account_number && !next.instructions) {
    return fail(res, 400, 'Add an account number or payment instructions before enabling this method.', 'missing_details');
  }
  db.prepare('UPDATE payment_methods SET name = ?, type = ?, account_title = ?, account_number = ?, instructions = ?, qr_image = ?, logo = ?, enabled = ?, sort_order = ? WHERE id = ?').run(
    next.name, next.type, next.account_title, next.account_number, next.instructions,
    next.qr_image, next.logo, next.enabled, next.sort_order, id,
  );
  log(req, 'payment_method.update', 'payment_method', id, {});
  res.json({ ok: true });
});

router.delete('/payment-methods/:id', requireAdmin('payments.manage'), (req, res) => {
  const id = Number(req.params.id);
  const used = db.prepare('SELECT COUNT(*) AS c FROM payments WHERE method_id = ?').get(id).c;
  if (used) {
    db.prepare('UPDATE payment_methods SET enabled = 0 WHERE id = ?').run(id);
    return res.json({ ok: true, disabled: true, message: 'This method has payments, so it was disabled instead of deleted.' });
  }
  db.prepare('DELETE FROM payment_methods WHERE id = ?').run(id);
  log(req, 'payment_method.delete', 'payment_method', id, {});
  res.json({ ok: true });
});

/* ------------------------------------------------------------------ uploads */

// QR codes, payment logos and content images. Files are stored on the server and
// only the resulting URL is returned, so no binary data or secret enters the client.
router.post('/uploads', requireAdmin('payments.manage'), upload.single('file'), (req, res) => {
  if (!req.file) return fail(res, 400, 'Choose an image file to upload.', 'no_file');
  const url = publicUploadUrl(req.file.filename);
  log(req, 'upload.create', 'upload', req.file.filename, { size: req.file.size, url });
  res.status(201).json({ ok: true, url, filename: req.file.filename });
});

/* ------------------------------------------------------------------- invoices */

router.get('/invoices', requireAdmin('invoices.view'), (req, res) => {
  res.json({
    invoices: db
      .prepare(
        `SELECT i.*, u.email, o.number AS order_number FROM invoices i
         LEFT JOIN users u ON u.id = i.user_id LEFT JOIN orders o ON o.id = i.order_id ORDER BY i.id DESC LIMIT 300`,
      )
      .all(),
  });
});

router.post('/invoices', requireAdmin('invoices.manage'), (req, res) => {
  const userId = Number(req.body.user_id);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!user) return fail(res, 400, 'Choose a customer.', 'invalid_user');
  const amount = number(req.body.amount);
  if (amount <= 0) return fail(res, 400, 'Enter an invoice amount.', 'invalid_amount');
  const dueDays = Number(getSetting('business', {}).invoiceDueDays ?? 7);
  const due = new Date(Date.now() + dueDays * 864e5).toISOString().slice(0, 19).replace('T', ' ');
  const number = nextNumber('INV', 'invoices', 'number');
  const info = db
    .prepare("INSERT INTO invoices (number, order_id, user_id, amount, currency, status, description, due_at) VALUES (?, ?, ?, ?, ?, 'unpaid', ?, ?)")
    .run(number, req.body.order_id ? Number(req.body.order_id) : null, userId, amount,
      String(req.body.currency || getSetting('general', {}).currency || 'USD'), String(req.body.description || ''), due);
  notify({ userId, type: 'info', title: `Invoice ${number} issued`, body: `Amount due: ${amount.toFixed(2)}`, link: '/dashboard/invoices' });
  log(req, 'invoice.create', 'invoice', info.lastInsertRowid, { number, amount });
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid), number });
});

router.post('/invoices/:id/status', requireAdmin('invoices.manage'), (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body.status || '');
  if (!['unpaid', 'paid', 'void', 'refunded'].includes(status)) return fail(res, 400, 'Unknown invoice status.', 'invalid_status');
  const invoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(id);
  if (!invoice) return fail(res, 404, 'Invoice not found.', 'not_found');
  db.prepare("UPDATE invoices SET status = ?, paid_at = CASE WHEN ? = 'paid' THEN datetime('now') ELSE paid_at END WHERE id = ?").run(status, status, id);
  notify({ userId: invoice.user_id, type: 'info', title: `Invoice ${invoice.number} is now ${status}`, body: '', link: '/dashboard/invoices' });
  log(req, 'invoice.status', 'invoice', id, { status });
  res.json({ ok: true });
});

/* ------------------------------------------------------------------ discounts */

router.get('/discounts', requireAdmin('discounts.view'), (req, res) => {
  res.json({ discounts: db.prepare('SELECT * FROM discounts ORDER BY id DESC').all() });
});

router.post('/discounts', requireAdmin('discounts.manage'), (req, res) => {
  const code = String(req.body.code || '').trim().toUpperCase();
  if (code.length < 3) return fail(res, 400, 'Enter a coupon code of at least 3 characters.', 'invalid_code');
  if (db.prepare('SELECT 1 FROM discounts WHERE code = ?').get(code)) return fail(res, 409, 'That code already exists.', 'duplicate');
  const type = req.body.type === 'fixed' ? 'fixed' : 'percent';
  const value = number(req.body.value);
  if (value <= 0 || (type === 'percent' && value > 100)) return fail(res, 400, 'Enter a valid discount value.', 'invalid_value');
  const info = db
    .prepare('INSERT INTO discounts (code, type, value, applies_to, max_uses, active, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(code, type, value, String(req.body.applies_to || 'all'),
      req.body.max_uses === '' || req.body.max_uses == null ? null : Math.round(number(req.body.max_uses)),
      bool(req.body.active, 1), req.body.expires_at ? String(req.body.expires_at) : null);
  log(req, 'discount.create', 'discount', info.lastInsertRowid, { code });
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

router.put('/discounts/:id', requireAdmin('discounts.manage'), (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM discounts WHERE id = ?').get(id);
  if (!row) return fail(res, 404, 'Coupon not found.', 'not_found');
  db.prepare('UPDATE discounts SET type = ?, value = ?, applies_to = ?, max_uses = ?, active = ?, expires_at = ? WHERE id = ?').run(
    req.body.type === 'fixed' ? 'fixed' : 'percent', number(req.body.value, row.value), String(req.body.applies_to ?? row.applies_to),
    req.body.max_uses === '' || req.body.max_uses == null ? null : Math.round(number(req.body.max_uses)),
    bool(req.body.active, row.active), req.body.expires_at ? String(req.body.expires_at) : null, id,
  );
  log(req, 'discount.update', 'discount', id, {});
  res.json({ ok: true });
});

router.delete('/discounts/:id', requireAdmin('discounts.manage'), (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM discounts WHERE id = ?').run(id);
  log(req, 'discount.delete', 'discount', id, {});
  res.json({ ok: true });
});

/* ---------------------------------------------------------------------- gifts */

router.get('/gifts', requireAdmin('gifts.manage'), (req, res) => {
  res.json({
    gifts: db
      .prepare(
        `SELECT o.*, u.email, p.name AS plan_name FROM orders o
         LEFT JOIN users u ON u.id = o.user_id LEFT JOIN plans p ON p.id = o.plan_id
         WHERE o.is_gift = 1 ORDER BY o.id DESC`,
      )
      .all(),
  });
});

router.post('/gifts', requireAdmin('gifts.manage'), (req, res) => {
  const userId = Number(req.body.user_id);
  const planId = Number(req.body.plan_id);
  const reason = String(req.body.reason || '').trim();
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!user) return fail(res, 400, 'Choose a customer.', 'invalid_user');
  const plan = db.prepare('SELECT * FROM plans WHERE id = ?').get(planId);
  if (!plan) return fail(res, 400, 'Choose a plan.', 'invalid_plan');
  if (reason.length < 3) return fail(res, 400, 'Add a reason for the gift.', 'reason_required');
  // Double-submit guard: the same customer must not receive the same plan twice
  // within a couple of minutes (double-clicked button or repeated request).
  const duplicate = db
    .prepare(
      `SELECT id, number FROM orders WHERE is_gift = 1 AND user_id = ? AND plan_id = ? AND status = 'active'
       AND created_at >= datetime('now', '-2 minutes') ORDER BY id DESC LIMIT 1`,
    )
    .get(userId, planId);
  if (duplicate) {
    return fail(res, 409, `This gift was just created as ${duplicate.number}. Check the gifted orders list before sending it again.`, 'duplicate_gift');
  }
  const cycle = req.body.billing_cycle === 'yearly' ? 'yearly' : 'monthly';
  const days = req.body.duration_days ? Math.max(1, Math.round(number(req.body.duration_days))) : cycle === 'yearly' ? 365 : 30;
  const location = plan.location_id ? db.prepare('SELECT name FROM locations WHERE id = ?').get(plan.location_id) : null;
  const snapshot = {
    ...plan,
    os_options: JSON.parse(plan.os_options || '[]'),
    location_name: location?.name || '',
  };
  const orderNumber = nextNumber('ORD', 'orders', 'number');
  const info = db
    .prepare(
      `INSERT INTO orders (number, user_id, plan_id, plan_snapshot, kind, billing_cycle, quantity, unit_price, subtotal, total,
        currency, status, is_gift, gift_reason, created_by, provision_state, approved_at, notes)
       VALUES (?, ?, ?, ?, ?, ?, 1, 0, 0, 0, ?, 'active', 1, ?, ?, 'manual', datetime('now'), ?)`,
    )
    .run(orderNumber, userId, plan.id, JSON.stringify(snapshot), plan.category, cycle,
      getSetting('general', {}).currency || 'USD', reason, req.user.id, `Gift service for ${days} days.`);
  const orderId = Number(info.lastInsertRowid);
  const expires = new Date(Date.now() + days * 864e5).toISOString().slice(0, 19).replace('T', ' ');
  const serviceInfo = db
    .prepare(
      `INSERT INTO services (user_id, order_id, plan_id, kind, name, status, location_id, specs, game_config, expires_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'active', ?, ?, '{}', ?, datetime('now'), datetime('now'))`,
    )
    .run(userId, orderId, plan.id, plan.category, `${plan.name} — gift ${orderNumber}`, plan.location_id ?? null,
      JSON.stringify({
        ram_mb: plan.ram_mb, cpu_cores: plan.cpu_cores, storage_gb: plan.storage_gb, storage_type: plan.storage_type,
        bandwidth_tb: plan.bandwidth_tb, network_speed: plan.network_speed, player_slots: plan.player_slots,
        ipv4_count: plan.ipv4_count, os_options: JSON.parse(plan.os_options || '[]'), location: location?.name || '',
      }), expires);
  db.prepare("INSERT INTO service_logs (service_id, source, message) VALUES (?, 'system', ?)").run(
    serviceInfo.lastInsertRowid, `Gift service created by staff #${req.user.id}: ${reason}`,
  );
  notify({ userId, type: 'success', title: `You received ${plan.name}`, body: `Reason: ${reason}`, link: '/dashboard/services' });
  log(req, 'gift.create', 'order', orderId, { plan: plan.id, days });
  res.status(201).json({ ok: true, orderId, serviceId: Number(serviceInfo.lastInsertRowid), days });
});

router.post('/gifts/:id/revoke', requireAdmin('gifts.manage'), (req, res) => {
  const id = Number(req.params.id);
  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND is_gift = 1').get(id);
  if (!order) return fail(res, 404, 'Gift order not found.', 'not_found');
  db.prepare("UPDATE orders SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?").run(id);
  db.prepare("UPDATE services SET status = 'cancelled', updated_at = datetime('now') WHERE order_id = ?").run(id);
  notify({ userId: order.user_id, type: 'warning', title: 'A gifted service was revoked', body: String(req.body.reason || ''), link: '/dashboard/services' });
  log(req, 'gift.revoke', 'order', id, {});
  res.json({ ok: true });
});

/* ------------------------------------------------------------------- services */

router.get('/services', requireAdmin('orders.view'), (req, res) => {
  const rows = db
    .prepare(
      `SELECT s.*, u.email, n.name AS node_name, l.name AS location_name FROM services s
       LEFT JOIN users u ON u.id = s.user_id LEFT JOIN nodes n ON n.id = s.node_id LEFT JOIN locations l ON l.id = s.location_id
       ORDER BY s.id DESC LIMIT 300`,
    )
    .all();
  res.json({ services: rows.map((s) => ({ ...s, specs: JSON.parse(s.specs || '{}') })) });
});

router.post('/services/:id/status', requireAdmin('orders.manage'), (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body.status || '');
  if (!['active', 'suspended', 'cancelled', 'pending'].includes(status)) return fail(res, 400, 'Unknown service status.', 'invalid_status');
  const service = db.prepare('SELECT * FROM services WHERE id = ?').get(id);
  if (!service) return fail(res, 404, 'Service not found.', 'not_found');
  db.prepare("UPDATE services SET status = ?, suspended_reason = ?, updated_at = datetime('now') WHERE id = ?").run(
    status, status === 'suspended' ? String(req.body.reason || 'Suspended by staff') : '', id,
  );
  db.prepare("INSERT INTO service_logs (service_id, source, message) VALUES (?, 'staff', ?)").run(
    id, `Status changed to ${status} by ${req.user.email}. ${req.body.reason || ''}`,
  );
  notify({ userId: service.user_id, type: status === 'suspended' ? 'warning' : 'info', title: `${service.name} is now ${status}`, body: String(req.body.reason || ''), link: `/dashboard/services/${id}` });
  log(req, 'service.status', 'service', id, { status });
  res.json({ ok: true });
});

router.put('/services/:id', requireAdmin('orders.manage'), (req, res) => {
  const id = Number(req.params.id);
  const service = db.prepare('SELECT * FROM services WHERE id = ?').get(id);
  if (!service) return fail(res, 404, 'Service not found.', 'not_found');
  const expires = req.body.expires_at ? String(req.body.expires_at) : service.expires_at;
  const nodeId = req.body.node_id === undefined ? service.node_id : req.body.node_id ? Number(req.body.node_id) : null;
  const label = String(req.body.label ?? service.label ?? '');
  db.prepare("UPDATE services SET expires_at = ?, node_id = ?, label = ?, updated_at = datetime('now') WHERE id = ?").run(expires, nodeId, label, id);
  log(req, 'service.update', 'service', id, {});
  res.json({ ok: true });
});

/* -------------------------------------------------------------------- tickets */

router.get('/tickets', requireAdmin('tickets.view'), (req, res) => {
  const status = String(req.query.status || '');
  res.json({
    tickets: db
      .prepare(
        `SELECT t.*, u.email, u.name, (SELECT COUNT(*) FROM ticket_messages m WHERE m.ticket_id = t.id) AS message_count,
                (SELECT m.body FROM ticket_messages m WHERE m.ticket_id = t.id ORDER BY m.id DESC LIMIT 1) AS last_message
         FROM tickets t LEFT JOIN users u ON u.id = t.user_id ${status ? 'WHERE t.status = ?' : ''} ORDER BY t.updated_at DESC`,
      )
      .all(...(status ? [status] : [])),
  });
});

router.get('/tickets/:id', requireAdmin('tickets.view'), (req, res) => {
  const id = Number(req.params.id);
  const ticket = db.prepare('SELECT t.*, u.email FROM tickets t LEFT JOIN users u ON u.id = t.user_id WHERE t.id = ?').get(id);
  if (!ticket) return fail(res, 404, 'Ticket not found.', 'not_found');
  const messages = db.prepare('SELECT * FROM ticket_messages WHERE ticket_id = ? ORDER BY id').all(id)
    .map((m) => ({ ...m, attachments: JSON.parse(m.attachments || '[]') }));
  res.json({ ticket, messages });
});

router.post('/tickets/:id/reply', requireAdmin('tickets.manage'), (req, res) => {
  const id = Number(req.params.id);
  const body = String(req.body.body || '').trim();
  if (body.length < 2) return fail(res, 400, 'Write a reply first.', 'empty_reply');
  const ticket = db.prepare('SELECT * FROM tickets WHERE id = ?').get(id);
  if (!ticket) return fail(res, 404, 'Ticket not found.', 'not_found');
  const info = db
    .prepare("INSERT INTO ticket_messages (ticket_id, user_id, author_name, is_staff, body) VALUES (?, ?, ?, 1, ?)")
    .run(id, req.user.id, req.user.name, body);
  db.prepare("UPDATE tickets SET status = 'answered', updated_at = datetime('now') WHERE id = ?").run(id);
  notify({ userId: ticket.user_id, type: 'info', title: `Staff replied to ${ticket.number}`, body: body.slice(0, 140), link: `/dashboard/tickets/${id}` });
  log(req, 'ticket.reply', 'ticket', id, {});
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

router.post('/tickets/:id/status', requireAdmin('tickets.manage'), (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body.status || '');
  if (!['open', 'pending', 'answered', 'closed'].includes(status)) return fail(res, 400, 'Unknown ticket status.', 'invalid_status');
  const ticket = db.prepare('SELECT * FROM tickets WHERE id = ?').get(id);
  if (!ticket) return fail(res, 404, 'Ticket not found.', 'not_found');
  db.prepare("UPDATE tickets SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, id);
  log(req, 'ticket.status', 'ticket', id, { status });
  res.json({ ok: true });
});

/* -------------------------------------------------------------- notifications */

router.get('/notifications', requireAdmin('notifications.view'), (req, res) => {
  res.json({ notifications: db.prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT 200').all() });
});

router.post('/announce', requireAdmin('notifications.manage'), (req, res) => {
  const title = String(req.body.title || '').trim();
  const body = String(req.body.body || '').trim();
  if (title.length < 3) return fail(res, 400, 'Enter an announcement title.', 'invalid_title');
  const audience = req.body.audience === 'admins' ? 'admins' : 'all';
  const users =
    audience === 'admins'
      ? db.prepare('SELECT id FROM users WHERE role_id IS NOT NULL').all()
      : db.prepare("SELECT id FROM users WHERE status = 'active'").all();
  for (const u of users) {
    notify({ userId: u.id, type: 'announcement', title, body, link: String(req.body.link || '/dashboard/notifications') });
  }
  log(req, 'announce', 'notification', '', { title, audience, count: users.length });
  res.json({ ok: true, recipients: users.length });
});

router.delete('/notifications/:id', requireAdmin('notifications.manage'), (req, res) => {
  db.prepare('DELETE FROM notifications WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

/* ------------------------------------------------------------------- content */

router.get('/content', requireAdmin('settings.view'), (req, res) => {
  res.json({
    faqs: db.prepare('SELECT * FROM faqs ORDER BY sort_order, id').all(),
    articles: db.prepare('SELECT * FROM kb_articles ORDER BY category, title').all(),
    testimonials: db.prepare('SELECT * FROM testimonials ORDER BY id DESC').all(),
    messages: db.prepare('SELECT * FROM contact_messages ORDER BY id DESC LIMIT 100').all(),
  });
});

router.post('/content/faqs', requireAdmin('settings.manage'), (req, res) => {
  const question = String(req.body.question || '').trim();
  const answer = String(req.body.answer || '').trim();
  if (question.length < 4 || answer.length < 4) return fail(res, 400, 'Enter a question and answer.', 'invalid');
  const info = db.prepare('INSERT INTO faqs (question, answer, category, sort_order, active) VALUES (?, ?, ?, ?, ?)').run(
    question, answer, String(req.body.category || 'general'), Math.round(number(req.body.sort_order)), bool(req.body.active, 1),
  );
  log(req, 'faq.create', 'faq', info.lastInsertRowid, {});
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

router.put('/content/faqs/:id', requireAdmin('settings.manage'), (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM faqs WHERE id = ?').get(id);
  if (!row) return fail(res, 404, 'FAQ not found.', 'not_found');
  db.prepare('UPDATE faqs SET question = ?, answer = ?, category = ?, sort_order = ?, active = ? WHERE id = ?').run(
    String(req.body.question ?? row.question), String(req.body.answer ?? row.answer), String(req.body.category ?? row.category),
    Math.round(number(req.body.sort_order, row.sort_order)), bool(req.body.active, row.active), id,
  );
  res.json({ ok: true });
});

router.delete('/content/faqs/:id', requireAdmin('settings.manage'), (req, res) => {
  db.prepare('DELETE FROM faqs WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

router.post('/content/articles', requireAdmin('settings.manage'), (req, res) => {
  const title = String(req.body.title || '').trim();
  if (title.length < 4) return fail(res, 400, 'Enter an article title.', 'invalid_title');
  let slug = slugify(title);
  if (db.prepare('SELECT 1 FROM kb_articles WHERE slug = ?').get(slug)) slug = `${slug}-${randomToken(2).toLowerCase()}`;
  const info = db.prepare('INSERT INTO kb_articles (title, slug, category, body, published) VALUES (?, ?, ?, ?, ?)').run(
    title, slug, String(req.body.category || 'Getting Started'), String(req.body.body || ''), bool(req.body.published, 1),
  );
  log(req, 'kb.create', 'kb', info.lastInsertRowid, { title });
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid), slug });
});

router.put('/content/articles/:id', requireAdmin('settings.manage'), (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM kb_articles WHERE id = ?').get(id);
  if (!row) return fail(res, 404, 'Article not found.', 'not_found');
  db.prepare("UPDATE kb_articles SET title = ?, category = ?, body = ?, published = ?, updated_at = datetime('now') WHERE id = ?").run(
    String(req.body.title ?? row.title), String(req.body.category ?? row.category), String(req.body.body ?? row.body),
    bool(req.body.published, row.published), id,
  );
  res.json({ ok: true });
});

router.delete('/content/articles/:id', requireAdmin('settings.manage'), (req, res) => {
  db.prepare('DELETE FROM kb_articles WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

router.post('/content/testimonials', requireAdmin('settings.manage'), (req, res) => {
  const name = String(req.body.name || '').trim();
  const quote = String(req.body.quote || '').trim();
  if (name.length < 2 || quote.length < 8) return fail(res, 400, 'Enter the reviewer name and a real quote.', 'invalid');
  const info = db.prepare('INSERT INTO testimonials (name, role, quote, rating, approved) VALUES (?, ?, ?, ?, ?)').run(
    name, String(req.body.role || ''), quote, Math.min(5, Math.max(1, Math.round(number(req.body.rating, 5)))), bool(req.body.approved, 1),
  );
  log(req, 'testimonial.create', 'testimonial', info.lastInsertRowid, {});
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

router.delete('/content/testimonials/:id', requireAdmin('settings.manage'), (req, res) => {
  db.prepare('DELETE FROM testimonials WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

router.post('/content/messages/:id/handled', requireAdmin('settings.manage'), (req, res) => {
  db.prepare('UPDATE contact_messages SET handled = 1 WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

/* ------------------------------------------------------------------ settings */

const SETTING_KEYS = ['general', 'content', 'seo', 'business', 'integrations', 'security', 'pages'];

function sanitizeCss(css) {
  return String(css || '')
    .replace(/<\/?style/gi, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/expression\s*\(/gi, '')
    .replace(/@import/gi, '')
    .slice(0, 20000);
}

router.get('/settings', requireAdmin('settings.view'), (req, res) => {
  const out = {};
  for (const key of SETTING_KEYS) out[key] = getSetting(key, {});
  res.json({ settings: out });
});

router.put('/settings/:key', requireAdmin('settings.manage'), (req, res) => {
  const key = String(req.params.key);
  if (!SETTING_KEYS.includes(key)) return fail(res, 400, 'Unknown settings group.', 'invalid_key');
  const patch = req.body && typeof req.body === 'object' ? req.body : {};
  const current = getSetting(key, {});
  const merged = { ...current, ...patch };
  if (key === 'pages' && merged) {
    for (const pageKey of Object.keys(merged)) {
      if (merged[pageKey] && typeof merged[pageKey] === 'object') {
        merged[pageKey].body = String(merged[pageKey].body || '').slice(0, 40000);
      }
    }
  }
  if (key === 'integrations' && merged.smtp) {
    merged.smtp = { ...merged.smtp, pass: merged.smtp.pass ? encryptSecret(String(merged.smtp.pass)) : current.smtp?.pass || '' };
  }
  setSetting(key, merged);
  log(req, `settings.${key}`, 'settings', key, {});
  res.json({ ok: true, settings: merged });
});

/* --------------------------------------------------------------------- theme */

router.get('/theme', requireAdmin('theme.manage'), (req, res) => {
  res.json({
    appearance: getSetting('appearance', defaultAppearance()),
    presets: THEME_PRESETS,
    fonts: FONT_STACKS,
  });
});

router.put('/theme', requireAdmin('theme.manage'), (req, res) => {
  const body = req.body || {};
  const preset = THEME_PRESETS.find((p) => p.id === body.preset) || THEME_PRESETS[0];
  const base = preset.colors || THEME_PRESETS[0].colors;
  const colors = {};
  for (const [k, v] of Object.entries(base)) {
    const candidate = body.colors?.[k];
    colors[k] = typeof candidate === 'string' && /^#[0-9a-f]{3,8}$/i.test(candidate) ? candidate : v;
  }
  const appearance = {
    preset: preset.id,
    colors,
    radius: Math.min(32, Math.max(0, Math.round(number(body.radius, preset.radius)))),
    font: FONT_STACKS[body.font] ? body.font : preset.font,
    headingFont: FONT_STACKS[body.headingFont] ? body.headingFont : preset.headingFont,
    headerStyle: ['glass', 'solid', 'minimal', 'gradient'].includes(body.headerStyle) ? body.headerStyle : preset.headerStyle,
    footerStyle: ['columns', 'compact', 'minimal'].includes(body.footerStyle) ? body.footerStyle : preset.footerStyle,
    cardStyle: ['glass', 'bordered', 'neon', 'flat', 'elevated'].includes(body.cardStyle) ? body.cardStyle : preset.cardStyle,
    backgroundEffect: ['none', 'glow', 'grid', 'mesh', 'stars'].includes(body.backgroundEffect) ? body.backgroundEffect : preset.backgroundEffect,
    animations: body.animations === undefined ? preset.animations : Boolean(body.animations),
    customCss: sanitizeCss(body.customCss),
    publishedAt: new Date().toISOString(),
  };
  setSetting('appearance', appearance);
  log(req, 'theme.update', 'settings', 'appearance', { preset: appearance.preset });
  res.json({ ok: true, appearance });
});

/* ---------------------------------------------------------------- audit/backup */

router.get('/audit', requireAdmin('audit.view'), (req, res) => {
  res.json({
    logs: db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 300').all().map((l) => ({ ...l, meta: JSON.parse(l.meta || '{}') })),
    logins: db.prepare('SELECT * FROM login_history ORDER BY id DESC LIMIT 200').all(),
  });
});

router.get('/backups', requireAdmin('backup.manage'), (req, res) => {
  res.json({ backups: db.prepare('SELECT * FROM backups ORDER BY id DESC').all() });
});

router.post('/backups', requireAdmin('backup.manage'), (req, res) => {
  const filename = `craftinger-${new Date().toISOString().replace(/[:.]/g, '-')}.db`;
  const target = path.join(BACKUP_DIR, filename);
  db.backup(target);
  const size = fs.existsSync(target) ? fs.statSync(target).size : 0;
  const info = db.prepare('INSERT INTO backups (filename, size_bytes, created_by) VALUES (?, ?, ?)').run(filename, size, req.user.id);
  log(req, 'backup.create', 'backup', info.lastInsertRowid, { filename, size });
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid), filename, size_bytes: size });
});

router.get('/backups/:id/download', requireAdmin('backup.manage'), (req, res) => {
  const row = db.prepare('SELECT * FROM backups WHERE id = ?').get(Number(req.params.id));
  if (!row) return fail(res, 404, 'Backup not found.', 'not_found');
  const file = path.join(BACKUP_DIR, path.basename(row.filename));
  if (!fs.existsSync(file)) return fail(res, 404, 'Backup file is missing on disk.', 'missing_file');
  res.download(file, row.filename);
});

router.delete('/backups/:id', requireAdmin('backup.manage'), (req, res) => {
  const row = db.prepare('SELECT * FROM backups WHERE id = ?').get(Number(req.params.id));
  if (!row) return fail(res, 404, 'Backup not found.', 'not_found');
  const file = path.join(BACKUP_DIR, path.basename(row.filename));
  if (fs.existsSync(file)) fs.unlinkSync(file);
  db.prepare('DELETE FROM backups WHERE id = ?').run(row.id);
  log(req, 'backup.delete', 'backup', row.id, {});
  res.json({ ok: true });
});

export default router;
