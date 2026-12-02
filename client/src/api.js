const JSON_HEADERS = { 'Content-Type': 'application/json' };

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/* Short-lived GET cache: pages that mount repeatedly (dashboard tabs, admin
   panels, preview reloads) reuse the same response instead of re-hitting the
   API on every navigation. Mutations clear it, and auth/session endpoints are
   never cached so a login/logout is always reflected immediately. */
const CACHE_TTL_MS = 15000;
const cache = new Map();
const inflight = new Map();

const cacheable = (path, method) => method === 'GET' && !path.startsWith('/auth');

export function invalidateApiCache() {
  cache.clear();
}

export async function api(path, options = {}) {
  const { method = 'GET', body, signal, noCache = false } = options;
  const key = `${method} ${path}`;
  const useCache = cacheable(path, method) && !noCache && !signal;

  if (useCache) {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.data;
    const pending = inflight.get(key);
    if (pending) return pending;
  }

  const init = { method, credentials: 'same-origin', signal, headers: {} };
  if (body instanceof FormData) {
    init.body = body;
  } else if (body !== undefined) {
    init.headers = JSON_HEADERS;
    init.body = JSON.stringify(body);
  }

  const run = (async () => {
    const res = await fetch(`/api${path}`, init);
    const text = await res.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = { message: text };
      }
    }
    if (!res.ok) {
      throw new ApiError(data?.message || `Request failed (${res.status})`, res.status, data?.error);
    }
    return data ?? {};
  })();

  if (useCache) {
    inflight.set(key, run);
    try {
      const data = await run;
      cache.set(key, { at: Date.now(), data });
      return data;
    } finally {
      inflight.delete(key);
    }
  }

  const data = await run;
  if (method !== 'GET') cache.clear();
  return data;
}

export const money = (value, currency = 'USD') => {
  const n = Number(value || 0);
  const symbol = { USD: '$', EUR: '€', GBP: '£', PKR: '₨', INR: '₹' }[currency] || '';
  return `${symbol}${n.toFixed(2)}${symbol ? '' : ` ${currency}`}`;
};

export const bytes = (value) => {
  const n = Number(value || 0);
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(1)} GB`;
  if (n >= 1024 ** 2) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  if (n >= 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${n} B`;
};

export const ram = (mb) => (mb == null ? '—' : mb >= 1024 ? `${(mb / 1024).toFixed(mb % 1024 === 0 ? 0 : 1)} GB` : `${mb} MB`);

export const date = (value, withTime = false) => {
  if (!value) return '—';
  const d = new Date(String(value).replace(' ', 'T') + (String(value).includes('Z') ? '' : 'Z'));
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
};

export const label = (value) =>
  String(value || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
