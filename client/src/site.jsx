import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const SiteContext = createContext(null);

export const FONTS = {
  modern: "'Inter', 'Segoe UI', system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif",
  display: "'Space Grotesk', 'Inter', system-ui, sans-serif",
  serif: "'Playfair Display', Georgia, 'Times New Roman', serif",
  mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
};

const FALLBACK = {
  general: { siteName: 'CRAFTINGER', tagline: 'Premium Game, VPS & Dedicated Hosting', currency: 'USD', currencySymbol: '$' },
  appearance: {
    preset: 'premium-dark',
    colors: {
      bg: '#05070f', bgSoft: '#080d1a', surface: '#0b1224', surfaceAlt: '#101a30', border: '#1c2a44',
      text: '#eaf1ff', muted: '#93a4c3', primary: '#2b7fff', primaryContrast: '#ffffff', secondary: '#0f1a33',
      accent: '#22d3ee', success: '#22c55e', warning: '#f59e0b', danger: '#ef4444',
    },
    radius: 16, font: 'modern', headingFont: 'modern', headerStyle: 'glass', footerStyle: 'columns',
    cardStyle: 'glass', backgroundEffect: 'glow', animations: true, customCss: '',
  },
  content: {},
  seo: {},
  business: { defaultCurrency: 'USD', walletEnabled: false, taxPercent: 0 },
  pages: {},
  stats: {},
  integrations: {},
};

const kebab = (s) => s.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);

export function applyAppearance(appearance) {
  const a = { ...FALLBACK.appearance, ...(appearance || {}) };
  const colors = { ...FALLBACK.appearance.colors, ...(a.colors || {}) };
  const root = document.documentElement;
  for (const [key, value] of Object.entries(colors)) {
    if (typeof value === 'string') root.style.setProperty(`--${kebab(key)}`, value);
  }
  root.style.setProperty('--radius', `${Number(a.radius ?? 16)}px`);
  root.style.setProperty('--radius-sm', `${Math.max(2, Number(a.radius ?? 16) * 0.55)}px`);
  root.style.setProperty('--font-body', FONTS[a.font] || FONTS.modern);
  root.style.setProperty('--font-heading', FONTS[a.headingFont] || FONTS.modern);
  root.dataset.cards = a.cardStyle || 'glass';
  root.dataset.header = a.headerStyle || 'glass';
  root.dataset.fx = a.backgroundEffect || 'none';
  root.dataset.anim = a.animations === false ? 'off' : 'on';
  let styleEl = document.getElementById('craftinger-custom-css');
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'craftinger-custom-css';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = a.customCss || '';
}

export function SiteProvider({ children }) {
  const [site, setSite] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadSite = useCallback(async () => {
    try {
      const data = await api('/public/site');
      setSite(data);
      applyAppearance(data.appearance);
      return data;
    } catch {
      setSite(FALLBACK);
      applyAppearance(FALLBACK.appearance);
      return FALLBACK;
    }
  }, []);

  const loadUser = useCallback(async () => {
    try {
      const data = await api('/auth/me');
      setUser(data.user);
      return data.user;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    Promise.all([loadSite(), loadUser()]).finally(() => setLoading(false));
  }, [loadSite, loadUser]);

  useEffect(() => {
    if (!site) return;
    const title = site.seo?.title || `${site.general?.siteName || 'CRAFTINGER'} — Hosting`;
    if (!document.title || document.title === 'CRAFTINGER') document.title = title;
    const desc = site.seo?.description;
    if (desc) {
      let meta = document.querySelector('meta[name="description"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.name = 'description';
        document.head.appendChild(meta);
      }
      meta.content = desc;
    }
  }, [site]);

  const value = useMemo(
    () => ({
      site: site || FALLBACK,
      user,
      setUser,
      loading,
      reloadSite: loadSite,
      reloadUser: loadUser,
      general: site?.general || FALLBACK.general,
      appearance: site?.appearance || FALLBACK.appearance,
      content: site?.content || {},
      business: site?.business || FALLBACK.business,
      pages: site?.pages || {},
      stats: site?.stats || {},
      integrations: site?.integrations || {},
      currency: site?.general?.currency || site?.business?.defaultCurrency || 'USD',
    }),
    [site, user, loading, loadSite, loadUser],
  );

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export function useSite() {
  const ctx = useContext(SiteContext);
  if (!ctx) throw new Error('useSite must be used inside SiteProvider');
  return ctx;
}
