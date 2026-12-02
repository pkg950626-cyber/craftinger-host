import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 3999;
const BASE = `http://127.0.0.1:${PORT}`;
const OWNER_EMAIL = 'pkg950626@gmail.com';
const OWNER_PASSWORD = 'TestOwnern#2026Pass';
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'craftinger-test-'));
let child;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function request(pathname, { method = 'GET', body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (cookie) headers.cookie = cookie;
  const res = await fetch(BASE + pathname, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data, cookie: (res.headers.getSetCookie() || [])[0] || '' };
}

async function waitForServer() {
  for (let i = 0; i < 100; i += 1) {
    try {
      const res = await fetch(BASE + '/api/public/site');
      if (res.ok) return;
    } catch {
      /* not ready yet */
    }
    await sleep(150);
  }
  throw new Error('server did not become ready');
}

before(async () => {
  child = spawn(process.execPath, ['server/index.js'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(PORT),
      DATA_DIR: dataDir,
      SECRET_KEY: 'test-secret-key-for-regression-suite',
      OWNER_INITIAL_PASSWORD: OWNER_PASSWORD,
    },
    stdio: 'pipe',
  });
  child.stderr.on('data', (chunk) => process.stderr.write(`[server] ${chunk}`));
  await waitForServer();
});

after(async () => {
  if (child) {
    await new Promise((resolve) => {
      child.once('exit', resolve);
      child.kill('SIGTERM');
    });
  }
  fs.rmSync(dataDir, { recursive: true, force: true });
});

test('public site exposes branding, six themes and real catalogue data', async () => {
  const site = await request('/api/public/site');
  assert.equal(site.status, 200);
  assert.ok(site.data.presets.length >= 9, 'expanded theme palette is published');
  const presetIds = site.data.presets.map((p) => p.id);
  for (const id of ['premium-dark', 'premium-light', 'cyber-gaming', 'minimal-professional', 'luxury-hosting', 'ocean-blue', 'emerald-green', 'royal-purple']) {
    assert.ok(presetIds.includes(id), `preset ${id} is available`);
  }
  assert.ok(site.data.general.siteName, 'site name is configured');
  assert.ok(site.data.stats.plans > 0, 'seeded plans are advertised');

  const plans = await request('/api/public/plans');
  assert.equal(plans.status, 200);
  const categories = new Set(plans.data.plans.map((p) => p.category));
  for (const needed of ['game', 'vps', 'dedicated']) {
    assert.ok(categories.has(needed), `catalogue includes ${needed} plans`);
  }
});

test('customer can register, sees own dashboard and is blocked from the owner API', async () => {
  const email = `regression-${Date.now()}@example.com`;
  const reg = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Regress Ion', email, password: 'Customer#Pass123' },
  });
  assert.equal(reg.status, 201);
  assert.ok(reg.cookie, 'session cookie was issued');

  const summary = await request('/api/customer/summary', { cookie: reg.cookie });
  assert.equal(summary.status, 200);

  const anon = await request('/api/customer/summary');
  assert.equal(anon.status, 401);

  const forbidden = await request('/api/admin/overview', { cookie: reg.cookie });
  assert.equal(forbidden.status, 403);
});

test('a customer order is persisted with a pending status and a real total', async () => {
  const email = `order-${Date.now()}@example.com`;
  const reg = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Order Tester', email, password: 'Customer#Pass123' },
  });
  assert.equal(reg.status, 201);

  const plans = await request('/api/public/plans?category=game');
  const plan = plans.data.plans[0];
  assert.ok(plan, 'a game plan exists');

  const created = await request('/api/customer/orders', {
    method: 'POST',
    cookie: reg.cookie,
    body: { planId: plan.id, cycle: 'monthly', quantity: 1 },
  });
  assert.ok([200, 201].includes(created.status), `order accepted (${created.status})`);

  const list = await request('/api/customer/orders', { cookie: reg.cookie });
  assert.equal(list.status, 200);
  const order = list.data.orders.find((o) => o.planName === plan.name);
  assert.ok(order, 'the order is returned to its owner');
  assert.equal(order.status, 'pending');
  assert.ok(Number(order.total) > 0, 'total is priced from the plan');
});

test('super owner reaches the admin panel and publishing a theme changes the public site', async () => {
  const login = await request('/api/auth/login', {
    method: 'POST',
    body: { email: OWNER_EMAIL, password: OWNER_PASSWORD },
  });
  assert.equal(login.status, 200);
  assert.ok(login.cookie, 'owner session cookie was issued');

  const overview = await request('/api/admin/overview', { cookie: login.cookie });
  assert.equal(overview.status, 200);
  assert.ok(overview.data.stats, 'dashboard statistics are returned');

  const saved = await request('/api/admin/theme', {
    method: 'PUT',
    cookie: login.cookie,
    body: { preset: 'luxury-hosting', radius: 18 },
  });
  assert.equal(saved.status, 200);

  const site = await request('/api/public/site');
  assert.equal(site.data.appearance.preset, 'luxury-hosting');
  assert.equal(site.data.appearance.radius, 18);
});

/* ------------------------------------------------------------------ helpers */

function listOf(data, key) {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data[key])) return data[key];
  if (data && Array.isArray(data.items)) return data.items;
  return [];
}

async function ownerLogin() {
  const login = await request('/api/auth/login', {
    method: 'POST',
    body: { email: OWNER_EMAIL, password: OWNER_PASSWORD },
  });
  assert.equal(login.status, 200, 'owner signs in');
  return login.cookie;
}

async function registerCustomer(prefix) {
  const email = `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}@example.com`;
  const reg = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Workflow Tester', email, password: 'Customer#Pass123' },
  });
  assert.equal(reg.status, 201, 'customer registers');
  return { ...reg, email };
}

test('a payment method cannot be enabled without account details, and enabled ones are public', async () => {
  const cookie = await ownerLogin();

  const incomplete = await request('/api/admin/payment-methods', {
    method: 'POST',
    cookie,
    body: { name: 'Easypaisa Incomplete', type: 'easypaisa', account_title: '', account_number: '', instructions: '', enabled: true },
  });
  assert.equal(incomplete.status, 400, 'enabling without an account number is rejected');

  const created = await request('/api/admin/payment-methods', {
    method: 'POST',
    cookie,
    body: {
      name: 'Easypaisa',
      type: 'easypaisa',
      account_title: 'CRAFTINGER Hosting',
      account_number: '03451234567',
      instructions: 'Send the exact invoice total, then upload your receipt.',
      qr_image: '/uploads/qr-regression.png',
      enabled: true,
    },
  });
  assert.ok([200, 201].includes(created.status), `method created (${created.status})`);

  const publicMethods = await request('/api/public/payment-methods');
  assert.equal(publicMethods.status, 200);
  const methods = listOf(publicMethods.data, 'methods');
  const method = methods.find((m) => m.name === 'Easypaisa');
  assert.ok(method, 'the enabled method is visible to customers');
  assert.equal(method.accountNumber, '03451234567');
  assert.equal(method.qrImage, '/uploads/qr-regression.png');
  assert.ok(!methods.some((m) => m.name === 'Easypaisa Incomplete'), 'incomplete methods never reach checkout');

  // Re-enabling an existing method with every detail cleared is refused too.
  const cleared = await request(`/api/admin/payment-methods/${method.id}`, {
    method: 'PUT',
    cookie,
    body: { ...method, account_number: '', instructions: '', enabled: true },
  });
  assert.equal(cleared.status, 400, 'clearing the account number and instructions while enabled is rejected');
});

test('payment proof is verified by the owner before the order becomes approved', async () => {
  const cookie = await ownerLogin();
  const customer = await registerCustomer('payflow');

  const plans = await request('/api/public/plans?category=game');
  const plan = plans.data.plans[0];
  const created = await request('/api/customer/orders', {
    method: 'POST',
    cookie: customer.cookie,
    body: { planId: plan.id, cycle: 'monthly', quantity: 1 },
  });
  assert.ok([200, 201].includes(created.status), 'order placed');
  const orderId = created.data.orderId;
  assert.ok(orderId, 'order id returned');

  const methods = listOf((await request('/api/admin/payment-methods', { cookie: cookie })).data, 'methods');
  const method = methods.find((m) => m.enabled);
  assert.ok(method, 'an enabled method exists to pay with');

  const form = new FormData();
  form.append('orderId', String(orderId));
  form.append('methodId', String(method.id));
  form.append('reference', 'TID-991122');
  form.append('senderName', 'Workflow Tester');
  const proof = await fetch(`${BASE}/api/customer/payments`, {
    method: 'POST',
    headers: { cookie: customer.cookie },
    body: form,
  });
  assert.ok([200, 201].includes(proof.status), `payment proof accepted (${proof.status})`);

  // Submitted is not paid: the order waits for owner verification.
  const afterProof = listOf((await request('/api/customer/orders', { cookie: customer.cookie })).data, 'orders');
  const submitted = afterProof.find((o) => o.id === orderId);
  assert.equal(submitted.status, 'payment_submitted', 'order waits for verification');

  const payments = listOf((await request('/api/admin/payments', { cookie: cookie })).data, 'payments');
  const payment = payments.find((p) => p.order_id === orderId || p.orderId === orderId);
  assert.ok(payment, 'the submitted payment appears in the owner inbox');
  assert.equal(payment.status, 'submitted');

  const rejected = await request(`/api/admin/payments/${payment.id}/reject`, {
    method: 'POST',
    cookie: cookie,
    body: {},
  });
  assert.equal(rejected.status, 400, 'a rejection requires a verification note');

  const approved = await request(`/api/admin/payments/${payment.id}/approve`, {
    method: 'POST',
    cookie: cookie,
    body: { note: 'Transaction ID matched our Easypaisa statement.' },
  });
  assert.equal(approved.status, 200, 'owner approves the payment');

  const afterApproval = listOf((await request('/api/customer/orders', { cookie: customer.cookie })).data, 'orders');
  assert.equal(afterApproval.find((o) => o.id === orderId).status, 'approved', 'the order follows the approved payment');

  const paymentsAfter = listOf((await request('/api/admin/payments', { cookie: cookie })).data, 'payments');
  assert.equal(paymentsAfter.find((p) => p.id === payment.id).status, 'approved');
});

test('a gifted service is created for the chosen customer and visible in their dashboard', async () => {
  const cookie = await ownerLogin();
  const customer = await registerCustomer('gift');

  const users = listOf((await request('/api/admin/users', { cookie: cookie })).data, 'users');
  const user = users.find((u) => u.email === customer.email);
  assert.ok(user, 'the new customer is listed for the owner');

  const plans = listOf((await request('/api/admin/plans', { cookie: cookie })).data, 'plans');
  const plan = plans.find((p) => p.category === 'game') || plans[0];

  const noReason = await request('/api/admin/gifts', {
    method: 'POST',
    cookie,
    body: { user_id: user.id, plan_id: plan.id, billing_cycle: 'monthly', duration_days: 30, reason: '' },
  });
  assert.equal(noReason.status, 400, 'a gift requires a reason');

  const gift = await request('/api/admin/gifts', {
    method: 'POST',
    cookie,
    body: { user_id: user.id, plan_id: plan.id, billing_cycle: 'monthly', duration_days: 30, reason: 'Launch promotion for an early customer.' },
  });
  assert.ok([200, 201].includes(gift.status), `gift created (${gift.status})`);

  const services = listOf((await request('/api/customer/services', { cookie: customer.cookie })).data, 'services');
  assert.ok(services.length > 0, 'the gifted service reaches the customer dashboard');
  assert.ok(services.some((s) => String(s.name || '').includes('gift')), 'gift services are labelled');
  assert.ok(services.every((s) => s.status), 'each service reports a real status');

  const gifts = listOf((await request('/api/admin/gifts', { cookie: cookie })).data, 'gifts');
  assert.ok(gifts.some((g) => String(g.gift_reason || '').includes('Launch promotion')), 'the gift is recorded for the owner');
});

test('blue, green and purple themes plus a custom accent persist to the public site', async () => {
  const cookie = await ownerLogin();

  for (const preset of ['ocean-blue', 'emerald-green', 'royal-purple']) {
    const saved = await request('/api/admin/theme', {
      method: 'PUT',
      cookie,
      body: { preset, radius: 14 },
    });
    assert.equal(saved.status, 200, `${preset} saved`);
    const site = await request('/api/public/site');
    assert.equal(site.data.appearance.preset, preset, `${preset} is live`);
  }

  const custom = await request('/api/admin/theme', {
    method: 'PUT',
    cookie,
    body: { preset: 'custom', colors: { primary: '#7c3aed', accent: '#a855f7' } },
  });
  assert.equal(custom.status, 200);
  const site = await request('/api/public/site');
  assert.equal(site.data.appearance.preset, 'custom');
  assert.equal(site.data.appearance.colors.primary, '#7c3aed', 'the custom accent is applied');
});

test('owner content, settings and audit pages load real data and a setting save persists', async () => {
  const cookie = await ownerLogin();

  for (const [pathname, labelText] of [
    ['/api/admin/content', 'content'],
    ['/api/admin/settings', 'settings'],
    ['/api/admin/audit', 'audit log'],
  ]) {
    const res = await request(pathname, { cookie });
    assert.equal(res.status, 200, `${labelText} endpoint loads (${res.status})`);
    assert.ok(res.data && typeof res.data === 'object', `${labelText} returns a payload`);
  }

  const saved = await request('/api/admin/settings/general', {
    method: 'PUT',
    cookie,
    body: { website_name: 'CRAFTINGER', currency: 'USD' },
  });
  assert.equal(saved.status, 200, 'general settings save');

  const reloaded = await request('/api/admin/settings', { cookie });
  assert.equal(reloaded.status, 200, 'settings reload after saving');
  assert.ok(JSON.stringify(reloaded.data).includes('CRAFTINGER'), 'the saved value is read back from the database');

  const audit = await request('/api/admin/audit', { cookie });
  assert.ok(listOf(audit.data, 'logs').length > 0 || listOf(audit.data, 'audit').length > 0, 'the save is recorded in the audit log');
});

test('notifications mark one and all as read and the state persists', async () => {
  const cookie = await ownerLogin();
  const customer = await registerCustomer('notify');
  const users = listOf((await request('/api/admin/users', { cookie })).data, 'users');
  const user = users.find((u) => u.email === customer.email);
  assert.ok(user, 'the new customer is listed for the owner');

  const plans = listOf((await request('/api/admin/plans', { cookie })).data, 'plans');
  assert.ok(plans.length >= 2, 'at least two plans exist to notify about');
  for (const plan of plans.slice(0, 2)) {
    const gift = await request('/api/admin/gifts', {
      method: 'POST',
      cookie,
      body: { user_id: user.id, plan_id: plan.id, billing_cycle: 'monthly', duration_days: 7, reason: 'Notification regression test' },
    });
    assert.ok([200, 201].includes(gift.status), `notification created by gift (${gift.status})`);
  }

  const list = listOf((await request('/api/customer/notifications', { cookie: customer.cookie })).data, 'notifications');
  const unread = list.filter((n) => !n.read_at);
  assert.ok(unread.length >= 2, 'the customer receives unread notifications');

  const one = await request(`/api/customer/notifications/${unread[0].id}/read`, { method: 'POST', cookie: customer.cookie });
  assert.equal(one.status, 200, 'a single notification is marked read');
  const afterOne = listOf((await request('/api/customer/notifications', { cookie: customer.cookie })).data, 'notifications');
  assert.ok(afterOne.find((n) => n.id === unread[0].id)?.read_at, 'that notification is stored as read');
  assert.ok(afterOne.filter((n) => !n.read_at).length >= 1, 'the other notifications stay unread');

  const all = await request('/api/customer/notifications/read-all', { method: 'POST', cookie: customer.cookie });
  assert.equal(all.status, 200, 'mark all read succeeds');
  const afterAll = listOf((await request('/api/customer/notifications', { cookie: customer.cookie })).data, 'notifications');
  assert.equal(afterAll.filter((n) => !n.read_at).length, 0, 'every notification is read and stays read');
});
