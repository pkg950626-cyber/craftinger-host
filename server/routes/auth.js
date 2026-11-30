import express from 'express';
import db, { audit, notify, getSetting, setSetting } from '../db.js';
import { hashPassword, verifyPassword, randomToken, sha256 } from '../lib/crypto.js';
import {
  createSession,
  setSessionCookie,
  clearSessionCookie,
  destroySession,
  requireAuth,
  parseCookies,
  COOKIE_NAME,
  isLocked,
  recordFailure,
  clearFailures,
} from '../lib/auth.js';
import { sendMail } from '../lib/mailer.js';
import { integrationStatus } from '../lib/adapters.js';
import { anyAdminPermission } from '../lib/permissions.js';

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role_id: user.role_id,
    role_name: user.role_name,
    is_super_owner: user.is_super_owner,
    permissions: user.permissions,
    status: user.status,
    avatar_url: user.avatar_url,
    phone: user.phone,
    company: user.company,
    address: user.address,
    country: user.country,
    wallet_balance: user.wallet_balance,
    must_change_password: user.must_change_password,
    email_verified: user.email_verified,
    created_at: user.created_at,
    last_login_at: user.last_login_at,
    admin_access: anyAdminPermission(user),
  };
}

function recordLogin(req, userId, email, success) {
  db.prepare('INSERT INTO login_history (user_id, email, ip, user_agent, success) VALUES (?, ?, ?, ?, ?)').run(
    userId,
    email,
    req.ip || '',
    String(req.headers['user-agent'] || '').slice(0, 300),
    success ? 1 : 0,
  );
}

function notifyAdmins({ type, title, body, link }) {
  const admins = db.prepare('SELECT id FROM users WHERE is_super_owner = 1 OR role_id IN (SELECT id FROM roles WHERE permissions != ?)').all('[]');
  for (const admin of admins) notify({ userId: admin.id, type, title, body, link });
}

router.get('/me', (req, res) => {
  res.json({ user: publicUser(req.user), integrations: integrationStatus() });
});

router.post('/register', (req, res) => {
  const security = getSetting('security', {}) || {};
  if (security.allowRegistration === false) {
    return res.status(403).json({ error: 'registration_disabled', message: 'New registrations are currently closed.' });
  }
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (name.length < 2) return res.status(400).json({ error: 'invalid_name', message: 'Enter your full name.' });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'invalid_email', message: 'Enter a valid email address.' });
  if (password.length < 8) return res.status(400).json({ error: 'weak_password', message: 'Use at least 8 characters.' });
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) return res.status(409).json({ error: 'email_taken', message: 'An account with this email already exists.' });

  const customerRole = db.prepare("SELECT id FROM roles WHERE slug = 'customer'").get();
  const info = db
    .prepare(
      `INSERT INTO users (email, password_hash, name, role_id, status, email_verified)
       VALUES (?, ?, ?, ?, 'active', 0)`,
    )
    .run(email, hashPassword(password), name, customerRole?.id ?? null);

  const token = createSession(info.lastInsertRowid, req);
  setSessionCookie(res, token);
  recordLogin(req, info.lastInsertRowid, email, true);
  audit({ userId: info.lastInsertRowid, actorEmail: email, action: 'user.registered', targetType: 'user', targetId: info.lastInsertRowid, ip: req.ip });
  notify({
    userId: info.lastInsertRowid,
    type: 'account',
    title: 'Welcome to CRAFTINGER',
    body: 'Your account is ready. Pick a plan to place your first order.',
    link: '/game-hosting',
  });
  notifyAdmins({ type: 'account', title: 'New customer registered', body: `${name} (${email}) created an account.`, link: '/admin/users' });
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ ok: true, user: { id: user.id, email: user.email, name: user.name } });
});

router.post('/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const security = getSetting('security', {}) || {};
  const maxAttempts = Number(security.maxLoginAttempts || 10);
  const throttleKey = `${req.ip}:${email}`;
  if (isLocked(throttleKey, maxAttempts)) {
    return res.status(429).json({ error: 'too_many_attempts', message: 'Too many failed attempts. Try again later.' });
  }
  const row = db
    .prepare(
      `SELECT u.*, r.permissions AS role_permissions FROM users u LEFT JOIN roles r ON r.id = u.role_id WHERE u.email = ?`,
    )
    .get(email);
  if (!row || !verifyPassword(password, row.password_hash)) {
    recordFailure(throttleKey);
    recordLogin(req, row?.id ?? null, email, false);
    return res.status(401).json({ error: 'invalid_credentials', message: 'Email or password is incorrect.' });
  }
  if (row.status !== 'active') {
    recordLogin(req, row.id, email, false);
    return res.status(403).json({ error: 'account_suspended', message: 'This account is suspended. Contact support.' });
  }
  clearFailures(throttleKey);
  const token = createSession(row.id, req);
  setSessionCookie(res, token);
  db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").run(row.id);
  recordLogin(req, row.id, email, true);
  audit({ userId: row.id, actorEmail: email, action: 'user.login', targetType: 'user', targetId: row.id, ip: req.ip });
  res.json({ ok: true });
});

router.post('/logout', (req, res) => {
  if (req.user) audit({ userId: req.user.id, actorEmail: req.user.email, action: 'user.logout', ip: req.ip });
  destroySession(req);
  clearSessionCookie(res);
  res.json({ ok: true });
});

router.post('/forgot', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const user = db.prepare('SELECT id, email, name FROM users WHERE email = ?').get(email);
  const generic = {
    ok: true,
    message: 'If that email exists we created a reset request. Check your inbox.',
  };
  if (!user) return res.json(generic);
  const token = randomToken(32);
  db.prepare("INSERT INTO password_resets (id, user_id, expires_at) VALUES (?, ?, datetime('now', '+2 hours'))").run(
    sha256(token),
    user.id,
  );
  const origin = `${req.protocol}://${req.get('host')}`;
  const link = `${origin}/reset-password?token=${token}`;
  const mail = await sendMail({
    to: user.email,
    subject: 'Reset your CRAFTINGER password',
    text: `Use this link within 2 hours to reset your password: ${link}`,
  });
  if (!mail.sent) {
    console.log(`[craftinger] password reset link for ${user.email}: ${link} (email: ${mail.reason})`);
    return res.json({
      ...generic,
      delivery: 'unavailable',
      message:
        'A reset request was created, but email delivery is not configured on this site. Contact the site owner, who can generate a reset link from the owner panel.',
    });
  }
  res.json({ ...generic, delivery: 'email' });
});

router.post('/reset', (req, res) => {
  const token = String(req.body?.token || '');
  const password = String(req.body?.password || '');
  if (password.length < 8) return res.status(400).json({ error: 'weak_password', message: 'Use at least 8 characters.' });
  const row = db
    .prepare("SELECT * FROM password_resets WHERE id = ? AND used_at IS NULL AND expires_at > datetime('now')")
    .get(sha256(token));
  if (!row) return res.status(400).json({ error: 'invalid_token', message: 'This reset link is invalid or has expired.' });
  db.prepare('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?').run(hashPassword(password), row.user_id);
  db.prepare("UPDATE password_resets SET used_at = datetime('now') WHERE id = ?").run(row.id);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(row.user_id);
  audit({ userId: row.user_id, action: 'user.password_reset', targetType: 'user', targetId: row.user_id, ip: req.ip });
  res.json({ ok: true, message: 'Password updated. Sign in with your new password.' });
});

router.get('/google', (req, res) => {
  const integrations = getSetting('integrations', {}) || {};
  const google = integrations.google || {};
  if (!google.clientId || !google.clientSecret) {
    return res.redirect('/login?error=google_not_configured');
  }
  const state = randomToken(16);
  res.setHeader(
    'Set-Cookie',
    `craftinger_oauth=${state}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600`,
  );
  const redirectUri = google.redirectUri || `${req.protocol}://${req.get('host')}/api/auth/google/callback`;
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id', google.clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid email profile');
  url.searchParams.set('state', state);
  url.searchParams.set('access_type', 'online');
  res.redirect(url.toString());
});

router.get('/google/callback', async (req, res) => {
  const integrations = getSetting('integrations', {}) || {};
  const google = integrations.google || {};
  const cookies = parseCookies(req.headers.cookie);
  if (!google.clientId || !google.clientSecret) return res.redirect('/login?error=google_not_configured');
  if (!req.query.code || !req.query.state || req.query.state !== cookies.craftinger_oauth) {
    return res.redirect('/login?error=google_state');
  }
  const redirectUri = google.redirectUri || `${req.protocol}://${req.get('host')}/api/auth/google/callback`;
  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(req.query.code),
        client_id: google.clientId,
        client_secret: google.clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });
    const tokens = await tokenRes.json();
    if (!tokenRes.ok || !tokens.access_token) return res.redirect('/login?error=google_token');
    const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    const profile = await profileRes.json();
    if (!profile.email) return res.redirect('/login?error=google_profile');
    const email = String(profile.email).toLowerCase();
    let user = db.prepare('SELECT * FROM users WHERE email = ? OR google_id = ?').get(email, profile.sub);
    if (!user) {
      const customerRole = db.prepare("SELECT id FROM roles WHERE slug = 'customer'").get();
      const info = db
        .prepare(
          `INSERT INTO users (email, name, google_id, avatar_url, role_id, status, email_verified)
           VALUES (?, ?, ?, ?, ?, 'active', 1)`,
        )
        .run(email, profile.name || email.split('@')[0], profile.sub, profile.picture || '', customerRole?.id ?? null);
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
      notify({ userId: user.id, type: 'account', title: 'Welcome to CRAFTINGER', body: 'Your Google account is connected.', link: '/dashboard' });
    } else if (!user.google_id) {
      db.prepare('UPDATE users SET google_id = ?, avatar_url = COALESCE(NULLIF(avatar_url, ""), ?) WHERE id = ?').run(
        profile.sub,
        profile.picture || '',
        user.id,
      );
    }
    if (user.status !== 'active') return res.redirect('/login?error=account_suspended');
    const token = createSession(user.id, req);
    setSessionCookie(res, token);
    db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").run(user.id);
    recordLogin(req, user.id, email, true);
    audit({ userId: user.id, actorEmail: email, action: 'user.login_google', targetType: 'user', targetId: user.id, ip: req.ip });
    res.redirect('/dashboard');
  } catch (err) {
    console.error('[craftinger] google oauth failed', err);
    res.redirect('/login?error=google_failed');
  }
});

router.patch('/profile', requireAuth, (req, res) => {
  const fields = ['name', 'phone', 'company', 'address', 'country', 'avatar_url'];
  const updates = [];
  const values = [];
  for (const field of fields) {
    if (req.body?.[field] !== undefined) {
      updates.push(`${field} = ?`);
      values.push(String(req.body[field]).slice(0, 200));
    }
  }
  if (!updates.length) return res.status(400).json({ error: 'no_changes', message: 'Nothing to update.' });
  values.push(req.user.id);
  db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  audit({ userId: req.user.id, actorEmail: req.user.email, action: 'user.profile_updated', targetType: 'user', targetId: req.user.id, ip: req.ip });
  res.json({ ok: true });
});

router.post('/password', requireAuth, (req, res) => {
  const current = String(req.body?.currentPassword || '');
  const next = String(req.body?.newPassword || '');
  if (next.length < 8) return res.status(400).json({ error: 'weak_password', message: 'Use at least 8 characters.' });
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
  if (row.password_hash && !verifyPassword(current, row.password_hash)) {
    return res.status(400).json({ error: 'invalid_password', message: 'Your current password is incorrect.' });
  }
  db.prepare('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?').run(hashPassword(next), req.user.id);
  audit({ userId: req.user.id, actorEmail: req.user.email, action: 'user.password_changed', targetType: 'user', targetId: req.user.id, ip: req.ip });
  res.json({ ok: true, message: 'Password updated.' });
});

router.get('/sessions', requireAuth, (req, res) => {
  const rows = db
    .prepare('SELECT id, ip, user_agent, created_at, last_seen_at, expires_at FROM sessions WHERE user_id = ? ORDER BY last_seen_at DESC')
    .all(req.user.id);
  res.json({
    sessions: rows.map((r) => ({ ...r, current: r.id === req.user.session_id })),
  });
});

router.delete('/sessions/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM sessions WHERE user_id = ? AND id = ?').run(req.user.id, req.params.id);
  res.json({ ok: true });
});

router.post('/sessions/revoke-others', requireAuth, (req, res) => {
  const info = db.prepare('DELETE FROM sessions WHERE user_id = ? AND id != ?').run(req.user.id, req.user.session_id);
  res.json({ ok: true, revoked: info.changes });
});

router.get('/login-history', requireAuth, (req, res) => {
  const rows = db
    .prepare('SELECT email, ip, user_agent, success, created_at FROM login_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 25')
    .all(req.user.id);
  res.json({ history: rows });
});

export { publicUser, notifyAdmins };
export default router;
