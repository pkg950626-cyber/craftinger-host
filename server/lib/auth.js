import db from '../db.js';
import { randomToken, sha256 } from './crypto.js';
import { parsePermissions, can } from './permissions.js';

export const COOKIE_NAME = 'craftinger_session';
const SESSION_DAYS = 30;

export function parseCookies(header = '') {
  const out = {};
  for (const part of String(header).split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(value);
  }
  return out;
}

export function sessionDays() {
  try {
    const row = db.prepare("SELECT value FROM settings WHERE key = 'security'").get();
    const parsed = row ? JSON.parse(row.value) : null;
    if (parsed && Number(parsed.sessionDays) > 0) return Number(parsed.sessionDays);
  } catch {
    /* fall through */
  }
  return SESSION_DAYS;
}

export function setSessionCookie(res, token, days = sessionDays()) {
  const maxAge = Math.round(days * 24 * 60 * 60);
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`,
  );
}

export function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

export function createSession(userId, req) {
  const token = randomToken(32);
  const days = sessionDays();
  const expires = new Date(Date.now() + days * 864e5).toISOString().slice(0, 19).replace('T', ' ');
  db.prepare(
    'INSERT INTO sessions (id, user_id, ip, user_agent, expires_at) VALUES (?, ?, ?, ?, ?)',
  ).run(sha256(token), userId, req.ip || '', String(req.headers['user-agent'] || '').slice(0, 300), expires);
  return token;
}

export function destroySession(req) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[COOKIE_NAME];
  if (token) db.prepare('DELETE FROM sessions WHERE id = ?').run(sha256(token));
}

export function loadUserFromRequest(req) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[COOKIE_NAME];
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT s.id AS session_id, s.expires_at, u.*, r.name AS role_name, r.slug AS role_slug, r.permissions AS role_permissions
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN roles r ON r.id = u.role_id
       WHERE s.id = ?`,
    )
    .get(sha256(token));
  if (!row) return null;
  if (new Date(row.expires_at.replace(' ', 'T') + 'Z').getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(row.session_id);
    return null;
  }
  if (row.status !== 'active') return null;
  db.prepare("UPDATE sessions SET last_seen_at = datetime('now') WHERE id = ?").run(row.session_id);
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role_id: row.role_id,
    role_name: row.role_name || null,
    role_slug: row.role_slug || null,
    is_super_owner: Number(row.is_super_owner) === 1,
    permissions: parsePermissions(row.role_permissions),
    status: row.status,
    avatar_url: row.avatar_url,
    phone: row.phone,
    company: row.company,
    address: row.address,
    country: row.country,
    wallet_balance: row.wallet_balance,
    must_change_password: Number(row.must_change_password) === 1,
    email_verified: Number(row.email_verified) === 1,
    created_at: row.created_at,
    last_login_at: row.last_login_at,
    session_id: row.session_id,
  };
}

export function attachUser(req, res, next) {
  req.user = loadUserFromRequest(req);
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'authentication_required', message: 'Sign in to continue.' });
  next();
}

export function requireAdmin(permission) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'authentication_required', message: 'Sign in to continue.' });
    if (!can(req.user, permission)) {
      return res.status(403).json({ error: 'forbidden', message: 'Your role does not include this permission.' });
    }
    next();
  };
}

const attempts = new Map();
export function loginThrottle(key) {
  const now = Date.now();
  const entry = attempts.get(key) || { count: 0, first: now };
  if (now - entry.first > 15 * 60 * 1000) {
    entry.count = 0;
    entry.first = now;
  }
  return entry;
}
export function recordFailure(key) {
  const entry = loginThrottle(key);
  entry.count += 1;
  attempts.set(key, entry);
  return entry.count;
}
export function clearFailures(key) {
  attempts.delete(key);
}
export function isLocked(key, max = 10) {
  const entry = loginThrottle(key);
  return entry.count >= max;
}
