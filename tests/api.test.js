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
  assert.equal(site.data.presets.length, 6);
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
