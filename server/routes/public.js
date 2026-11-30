import express from 'express';
import db, { getSetting, notify } from '../db.js';
import { integrationStatus } from '../lib/adapters.js';
import { THEME_PRESETS, FONT_STACKS } from '../lib/theme.js';

const router = express.Router();

function planRow(row) {
  let osOptions = [];
  try {
    osOptions = JSON.parse(row.os_options || '[]');
  } catch {
    osOptions = [];
  }
  return {
    id: row.id,
    category: row.category,
    gameSlug: row.game_slug,
    gameName: row.game_name,
    name: row.name,
    slug: row.slug,
    description: row.description,
    priceMonthly: row.price_monthly,
    priceYearly: row.price_yearly,
    setupFee: row.setup_fee,
    discountPercent: row.discount_percent,
    ramMb: row.ram_mb,
    cpuCores: row.cpu_cores,
    cpuDesc: row.cpu_desc,
    storageGb: row.storage_gb,
    storageType: row.storage_type,
    bandwidthTb: row.bandwidth_tb,
    networkSpeed: row.network_speed,
    playerSlots: row.player_slots,
    ipv4Count: row.ipv4_count,
    osOptions,
    locationId: row.location_id,
    locationName: row.location_name || null,
    stock: row.stock,
    available: row.active === 1 && (row.stock === null || row.stock > 0),
    featured: row.featured === 1,
    sortOrder: row.sort_order,
  };
}

const PLAN_SELECT = `SELECT p.*, l.name AS location_name FROM plans p LEFT JOIN locations l ON l.id = p.location_id`;

router.get('/site', (req, res) => {
  const general = getSetting('general', {});
  const appearance = getSetting('appearance', {});
  const content = getSetting('content', {});
  const seo = getSetting('seo', {});
  const pages = getSetting('pages', {});
  const business = getSetting('business', {});
  const security = getSetting('security', {});
  const stats = {
    locations: db.prepare('SELECT COUNT(*) AS c FROM locations WHERE active = 1').get().c,
    plans: db.prepare('SELECT COUNT(*) AS c FROM plans WHERE active = 1').get().c,
    games: db.prepare("SELECT COUNT(DISTINCT game_slug) AS c FROM plans WHERE category = 'game' AND active = 1 AND game_slug != ''").get().c,
    providers: db.prepare('SELECT COUNT(*) AS c FROM nodes WHERE active = 1').get().c,
  };
  res.json({
    general,
    appearance,
    content,
    seo,
    business: {
      defaultCurrency: business.defaultCurrency || 'USD',
      walletEnabled: Boolean(business.walletEnabled),
      yearlyDiscountLabel: business.yearlyDiscountLabel || '',
      taxPercent: Number(business.taxPercent || 0),
    },
    pages,
    stats,
    integrations: integrationStatus(),
    presets: THEME_PRESETS.map((p) => ({ id: p.id, name: p.name, description: p.description })),
    maintenance: Boolean(security.maintenanceMode),
    maintenanceMessage: security.maintenanceMessage || '',
  });
});

router.get('/plans', (req, res) => {
  const category = req.query.category ? String(req.query.category) : null;
  const game = req.query.game ? String(req.query.game) : null;
  const featured = req.query.featured === '1';
  const params = [];
  let sql = `${PLAN_SELECT} WHERE p.active = 1`;
  if (category) {
    sql += ' AND p.category = ?';
    params.push(category);
  }
  if (game) {
    sql += ' AND p.game_slug = ?';
    params.push(game);
  }
  if (featured) sql += ' AND p.featured = 1';
  sql += ' ORDER BY p.sort_order ASC, p.price_monthly ASC';
  const rows = db.prepare(sql).all(...params);
  res.json({ plans: rows.map(planRow) });
});

router.get('/plans/:slug', (req, res) => {
  const row = db.prepare(`${PLAN_SELECT} WHERE p.slug = ? AND p.active = 1`).get(req.params.slug);
  if (!row) return res.status(404).json({ error: 'not_found', message: 'This plan is not available.' });
  res.json({ plan: planRow(row) });
});

router.get('/games', (req, res) => {
  const rows = db
    .prepare(
      `SELECT game_slug, game_name, COUNT(*) AS plans, MIN(price_monthly) AS min_price, MAX(ram_mb) AS max_ram
       FROM plans WHERE category = 'game' AND active = 1 AND game_slug != ''
       GROUP BY game_slug ORDER BY game_name`,
    )
    .all();
  res.json({
    games: rows.map((r) => ({
      slug: r.game_slug,
      name: r.game_name,
      plans: r.plans,
      minPrice: r.min_price,
      maxRam: r.max_ram,
    })),
  });
});

router.get('/locations', (req, res) => {
  const rows = db.prepare('SELECT * FROM locations WHERE active = 1 ORDER BY sort_order, name').all();
  res.json({
    locations: rows.map((l) => ({
      id: l.id,
      name: l.name,
      city: l.city,
      country: l.country,
      region: l.region,
      flag: l.flag,
    })),
  });
});

router.get('/faqs', (req, res) => {
  const rows = db.prepare('SELECT id, question, answer, category FROM faqs WHERE active = 1 ORDER BY sort_order, id').all();
  res.json({ faqs: rows });
});

router.get('/kb', (req, res) => {
  const rows = db
    .prepare('SELECT id, title, slug, category, updated_at FROM kb_articles WHERE published = 1 ORDER BY category, title')
    .all();
  res.json({ articles: rows });
});

router.get('/kb/:slug', (req, res) => {
  const row = db.prepare('SELECT * FROM kb_articles WHERE slug = ? AND published = 1').get(req.params.slug);
  if (!row) return res.status(404).json({ error: 'not_found', message: 'Article not found.' });
  res.json({ article: row });
});

router.get('/testimonials', (req, res) => {
  const rows = db.prepare('SELECT id, name, role, quote, rating FROM testimonials WHERE approved = 1 ORDER BY id DESC').all();
  res.json({ testimonials: rows });
});

router.get('/payment-methods', (req, res) => {
  const rows = db
    .prepare('SELECT id, name, type, account_title, account_number, instructions, qr_image, logo FROM payment_methods WHERE enabled = 1 ORDER BY sort_order, id')
    .all();
  res.json({
    methods: rows.map((m) => ({
      id: m.id,
      name: m.name,
      type: m.type,
      accountTitle: m.account_title,
      accountNumber: m.account_number,
      instructions: m.instructions,
      qrImage: m.qr_image,
      logo: m.logo,
    })),
  });
});

router.post('/quote', (req, res) => {
  const planId = Number(req.body?.planId);
  const cycle = req.body?.cycle === 'yearly' ? 'yearly' : 'monthly';
  const quantity = Math.max(1, Math.min(20, Number(req.body?.quantity) || 1));
  const code = String(req.body?.code || '').trim().toUpperCase();
  const plan = db.prepare('SELECT * FROM plans WHERE id = ? AND active = 1').get(planId);
  if (!plan) return res.status(404).json({ error: 'not_found', message: 'Plan not available.' });
  if (plan.stock !== null && plan.stock <= 0) {
    return res.status(409).json({ error: 'out_of_stock', message: 'This plan is currently out of stock.' });
  }
  const unit = cycle === 'yearly' ? Number(plan.price_yearly) : Number(plan.price_monthly);
  const subtotal = Number((unit * quantity).toFixed(2));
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
    if (!usable) {
      discountMessage = 'That code is not valid for this plan.';
    } else {
      discountCode = row.code;
      discountAmount = row.type === 'percent' ? Number(((subtotal * row.value) / 100).toFixed(2)) : Number(Math.min(row.value, subtotal).toFixed(2));
    }
  }
  const business = getSetting('business', {}) || {};
  const taxPercent = Number(business.taxPercent || 0);
  const taxable = Math.max(0, subtotal - discountAmount);
  const tax = Number(((taxable * taxPercent) / 100).toFixed(2));
  res.json({
    quote: {
      planId: plan.id,
      planName: plan.name,
      cycle,
      quantity,
      unitPrice: unit,
      subtotal,
      discountCode,
      discountAmount,
      discountMessage,
      taxPercent,
      tax,
      total: Number((taxable + tax).toFixed(2)),
      currency: business.defaultCurrency || 'USD',
    },
  });
});

router.post('/contact', (req, res) => {
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const subject = String(req.body?.subject || '').trim().slice(0, 200);
  const message = String(req.body?.message || '').trim();
  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || message.length < 10) {
    return res.status(400).json({ error: 'invalid_input', message: 'Provide your name, a valid email and a message of at least 10 characters.' });
  }
  db.prepare('INSERT INTO contact_messages (name, email, subject, message) VALUES (?, ?, ?, ?)').run(name, email, subject, message);
  const admins = db.prepare('SELECT id FROM users WHERE is_super_owner = 1').all();
  for (const admin of admins) {
    notify({ userId: admin.id, type: 'contact', title: 'New contact message', body: `${name} (${email}): ${subject || message.slice(0, 80)}`, link: '/admin/messages' });
  }
  res.status(201).json({ ok: true, message: 'Thanks, your message reached our team.' });
});

export default router;
