import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from './api.js';

/* ------------------------------------------------------------------ icons */
const P = {
  dashboard: 'M3 3h7v7H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 14h7v7H3z',
  server: 'M3 4h18v6H3zM3 14h18v6H3zM7 7h.01M7 17h.01',
  gamepad: 'M7 12h2m-1-1v2m5.5 0h.01M17 11h.01M6 7h12a4 4 0 0 1 4 4v2a4 4 0 0 1-4 4c-1.2 0-2-.6-2.6-1.4L14 14H10l-1.4 1.6C8 16.4 7.2 17 6 17a4 4 0 0 1-4-4v-2a4 4 0 0 1 4-4Z',
  cpu: 'M6 6h12v12H6zM9 1v3M15 1v3M9 20v3M15 20v3M1 9h3M1 15h3M20 9h3M20 15h3',
  ram: 'M2 7h20v8H2zM6 15v3M12 15v3M18 15v3M6 10v2M12 10v2M18 10v2',
  disk: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  network: 'M12 3v6m0 6v6M5 12H3m18 0h-2M7.8 7.8 6.4 6.4m11.2 1.4 1.4-1.4M7.8 16.2l-1.4 1.4m11.2-1.4 1.4 1.4M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 0c-3 3-3 15 0 18m0-18c3 3 3 15 0 18M3 12h18',
  zap: 'm13 2-9 12h6l-1 8 9-12h-6l1-8Z',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3Zm-3 9 2 2 4-4',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm13 14v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
  roles: 'M12 3l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3Zm0 4v6m-2-3h4',
  box: 'M21 8 12 3 3 8v8l9 5 9-5V8ZM3 8l9 5 9-5M12 13v8',
  cart: 'M3 3h2l2.4 12h11.2L21 7H6M9 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm9 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z',
  invoice: 'M6 2h9l4 4v16l-3-2-3 2-3-2-4 2V2Zm3 6h6M9 12h6M9 16h4',
  card: 'M2 6h20v12H2zM2 10h20M6 15h4',
  ticket: 'M4 4h16v5a3 3 0 0 0 0 6v5H4v-5a3 3 0 0 0 0-6V4Zm6 4h4m-4 4h6m-6 4h3',
  bell: 'M18 8a6 6 0 1 0-12 0c0 6-3 7-3 7h18s-3-1-3-7M10.3 21a2 2 0 0 0 3.4 0',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8-3a8 8 0 0 0-.2-1.7l2-1.5-2-3.4-2.3 1a8 8 0 0 0-3-1.7L14 2h-4l-.5 2.7a8 8 0 0 0-3 1.7l-2.3-1-2 3.4 2 1.5A8 8 0 0 0 4 12a8 8 0 0 0 .2 1.7l-2 1.5 2 3.4 2.3-1a8 8 0 0 0 3 1.7L10 22h4l.5-2.7a8 8 0 0 0 3-1.7l2.3 1 2-3.4-2-1.5A8 8 0 0 0 20 12Z',
  theme: 'M12 3a9 9 0 1 0 9 9c0-1-.2-2-.5-2.9A5 5 0 0 1 15 4.4 9 9 0 0 0 12 3Z',
  seo: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5 12 5 5',
  audit: 'M9 3h6l4 4v14H5V3h4Zm0 6h6M9 13h6M9 17h4',
  database: 'M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3Zm8 3v12c0 1.7-3.6 3-8 3s-8-1.3-8-3V6m16 6c0 1.7-3.6 3-8 3s-8-1.3-8-3',
  gift: 'M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7H8.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7Zm0 0h3.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7Z',
  tag: 'M20.6 13.4 12 22l-9-9V3h10l7.6 7.6a2 2 0 0 1 0 2.8ZM7.5 7.5h.01',
  node: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6zM10 7h4M7 10v4m10-4v4m-6 3h4',
  provider: 'M3 12h4l2-6 4 12 2-6h6',
  location: 'M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11Zm0-8a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  file: 'M14 2H6v20h12V8l-4-6Zm0 0v6h4M9 13h6M9 17h6',
  logout: 'M9 21H5V3h4M16 17l5-5-5-5M21 12H9',
  menu: 'M3 6h18M3 12h18M3 18h18',
  close: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5Z',
  trash: 'M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v5M14 11v5',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  check: 'm4 12 5 5L20 6',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5 12 5 5',
  play: 'M7 4l13 8-13 8V4Z',
  stop: 'M6 6h12v12H6z',
  restart: 'M3 12a9 9 0 1 0 3-6.7M3 4v5h5',
  terminal: 'M4 4h16v16H4zM8 9l3 3-3 3M13 15h4',
  folder: 'M3 6h6l2 2h10v12H3V6Z',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  wallet: 'M3 7h16a2 2 0 0 1 2 2v9H3V7Zm0 0V5h13M17 13h.01',
  mail: 'M2 5h20v14H2zM2 6l10 7 10-7',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
  key: 'M15 7a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0 0 6-4m-4 6 3 3',
  external: 'M14 3h7v7M21 3l-9 9M19 14v7H3V5h7',
  download: 'M12 3v12m0 0 4-4m-4 4-4-4M3 21h18',
  upload: 'M12 21V9m0 0 4 4m-4-4-4 4M3 3h18',
  refresh: 'M21 12a9 9 0 1 1-3-6.7M21 3v6h-6',
  star: 'm12 3 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 18l-5.9 3 1.2-6.5L2.5 9.9 9.1 9 12 3Z',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4v5l3 2',
  home: 'M3 10l9-7 9 7v11H3V10Zm6 11v-7h6v7',
  image: 'M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 6M8.5 9h.01',
  layers: 'm12 3 9 5-9 5-9-5 9-5Zm9 9-9 5-9-5m18 4-9 5-9-5',
  sparkle: 'M12 3v4m0 10v4M3 12h4m10 0h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18',
  building: 'M4 21V4h10v17M14 9h6v12M7 8h4M7 12h4M7 16h4M17 13h.01M17 17h.01',
  book: 'M4 4h7a3 3 0 0 1 3 3v13a3 3 0 0 0-3-3H4V4Zm16 0h-3a3 3 0 0 0-3 3v13a3 3 0 0 1 3-3h3V4Z',
  faq: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-2-11a2 2 0 1 1 3 1.7c-.6.4-1 1-1 1.8M12 17h.01',
  announcement: 'M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1Zm12-5a7 7 0 0 1 0 12',
  filter: 'M3 5h18l-7 8v6l-4 2v-8L3 5Z',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  warning: 'M12 3 2 21h20L12 3Zm0 6v6m0 3h.01',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13h.01M11 12h1v5h1',
  backup: 'M12 3v12m0 0 4-4m-4 4-4-4M4 17v4h16v-4',
  panel: 'M3 4h18v16H3zM9 4v16M12 9h6M12 13h6',
  palette: 'M12 3a9 9 0 0 0 0 18c1.2 0 2-.9 2-2s-.9-2-2-2a2 2 0 0 1 0-4h2.5a4.5 4.5 0 0 0 4.5-4.5A7.5 7.5 0 0 0 12 3Zm-3.5 5h.01M12 6.5h.01M15.5 8h.01',
  plug: 'M9 2v6M15 2v6M6 8h12v3a6 6 0 0 1-12 0V8Zm6 9v5',
  list: 'M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01',
  ban: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM5.6 5.6l12.8 12.8',
  google: 'M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3ZM12 22c2.7 0 4.9-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1a5.9 5.9 0 0 1-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22ZM6.4 14a6 6 0 0 1 0-3.8V7.6H3.1a10 10 0 0 0 0 8.9L6.4 14Zm5.6-8c1.5 0 2.8.5 3.9 1.5l2.9-2.9A10 10 0 0 0 3.1 7.6l3.3 2.6A5.9 5.9 0 0 1 12 6Z',
};

export function Icon({ name, size = 18, className = '', style }) {
  const alias = { bolt: 'zap', sliders: 'settings', headset: 'ticket', rocket: 'sparkle', speed: 'zap', ram: 'ram' };
  const d = P[alias[name] || name] || P.box;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={name === 'play' || name === 'stop' ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={name === 'play' || name === 'stop' ? 0 : 1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden="true"
      focusable="false"
    >
      <path d={d} />
    </svg>
  );
}

/* ------------------------------------------------------------------ toast */
const ToastCtx = createContext(null);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const timers = useRef([]);

  const push = useCallback((message, tone = 'success') => {
    const id = Math.random().toString(36).slice(2);
    setItems((list) => [...list.slice(-3), { id, message, tone }]);
    const t = setTimeout(() => setItems((list) => list.filter((i) => i.id !== id)), 5000);
    timers.current.push(t);
  }, []);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const value = { push, success: (m) => push(m, 'success'), error: (m) => push(m, 'error'), info: (m) => push(m, 'info') };

  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {items.map((i) => (
          <div key={i.id} className={`toast toast-${i.tone}`}>
            <Icon name={i.tone === 'error' ? 'warning' : i.tone === 'info' ? 'info' : 'check'} size={16} />
            <span>{i.message}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastCtx);
  if (!ctx) return { push: () => {}, success: () => {}, error: () => {}, info: () => {} };
  return ctx;
}

/* ------------------------------------------------------------------ data */
export function useApi(path, deps = []) {
  const [state, setState] = useState({ data: null, loading: Boolean(path), error: null });
  const seq = useRef(0);

  const load = useCallback(async () => {
    if (!path) {
      setState({ data: null, loading: false, error: null });
      return null;
    }
    const id = ++seq.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await api(path);
      if (id === seq.current) setState({ data, loading: false, error: null });
      return data;
    } catch (err) {
      if (id === seq.current) setState({ data: null, loading: false, error: err.message });
      return null;
    }
  }, [path, ...deps]);

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, reload: load, setData: (data) => setState((s) => ({ ...s, data })) };
}

/* ------------------------------------------------------------------ atoms */
const TONE_VARIANT = {
  info: 'info', blue: 'info',
  success: 'success', green: 'success',
  warning: 'warning', orange: 'warning',
  danger: 'danger', red: 'danger',
  purple: 'purple', primary: 'primary',
};

const ICON_HINTS = [
  [/^(add|create|new|approve|activate|enable|invite|assign)\b/i, 'plus'],
  [/^(save|confirm|apply|publish|submit)\b/i, 'check'],
  [/^(edit|update|modify)\b/i, 'edit'],
  [/^(delete|remove|destroy)\b/i, 'trash'],
  [/^(reject|cancel|revoke|suspend|disable|deactivate)\b/i, 'ban'],
  [/^(gift|give|free)\b/i, 'gift'],
  [/^(discount|coupon|promo)\b/i, 'tag'],
  [/^(refresh|reload|sync|retry)\b/i, 'refresh'],
  [/^(view|details|inspect|preview)\b/i, 'eye'],
  [/^(download|export|backup)\b/i, 'download'],
  [/^(upload|import|restore)\b/i, 'upload'],
  [/^(start|power on)\b/i, 'play'],
  [/^(stop|shut down|power off)\b/i, 'stop'],
  [/^(dashboard|overview)\b/i, 'dashboard'],
  [/^(search|filter)\b/i, 'search'],
  [/^(copy|duplicate|clone)\b/i, 'copy'],
  [/^(open|visit|manage|console)\b/i, 'external'],
  [/^(test|connect|verify)\b/i, 'plug'],
];

function inferIcon(children) {
  if (typeof children !== 'string') return null;
  const label = children.trim();
  if (!label || label.length > 30) return null;
  for (const [re, icon] of ICON_HINTS) if (re.test(label)) return icon;
  return null;
}

export function Btn({ to, href, variant, tone, size, icon, iconRight, loading, children, className = '', ...rest }) {
  const resolvedVariant = variant || TONE_VARIANT[tone] || 'ghost';
  const resolvedIcon = icon || inferIcon(children);
  const cls = ['btn', `btn-${resolvedVariant}`, size ? `btn-${size}` : '', className].filter(Boolean).join(' ');
  const inner = (
    <>
      {loading ? <span className="spinner" style={{ width: 14, height: 14 }} /> : resolvedIcon ? <Icon name={resolvedIcon} size={16} /> : null}
      {children}
      {iconRight ? <Icon name={iconRight} size={16} /> : null}
    </>
  );
  const iconAttr = resolvedIcon ? { 'data-icon': resolvedIcon } : {};
  if (to) return <Link to={to} className={cls} {...iconAttr} {...rest}>{inner}</Link>;
  if (href) return <a href={href} className={cls} {...iconAttr} {...rest}>{inner}</a>;
  return <button type="button" className={cls} disabled={loading || rest.disabled} {...iconAttr} {...rest}>{inner}</button>;
}

export const Card = ({ children, className = '', hover = false, as: As = 'div', ...rest }) => (
  <As className={`card ${hover ? 'card-hover' : ''} ${className}`} {...rest}>{children}</As>
);

export const SectionHead = ({ eyebrow, title, sub, center, children }) => (
  <div className={`section-head ${center ? 'center' : ''}`}>
    {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
    {title ? <h2>{title}</h2> : null}
    {sub ? <p>{sub}</p> : null}
    {children}
  </div>
);

export const Field = ({ label, hint, error, children, span, className = '' }) => (
  <div className={`field ${span === 2 ? 'span-2' : ''} ${className}`}>
    {label ? <label>{label}</label> : null}
    {children}
    {error ? <span className="error-text">{error}</span> : hint ? <span className="hint">{hint}</span> : null}
  </div>
);

export const Input = (props) => <input className="input" {...props} />;
export const Textarea = (props) => <textarea className="textarea" {...props} />;
export const Select = ({ options = [], children, ...rest }) => (
  <select className="select" {...rest}>
    {children || options.map((o) => {
      const value = typeof o === 'string' ? o : o.value;
      const text = typeof o === 'string' ? o : o.label;
      return <option key={value} value={value}>{text}</option>;
    })}
  </select>
);

export const Switch = ({ checked, onChange, label, name }) => (
  <label className="switch">
    <input type="checkbox" name={name} checked={Boolean(checked)} onChange={(e) => onChange?.(e.target.checked)} />
    <span className="track" />
    {label ? <span>{label}</span> : null}
  </label>
);

export const Badge = ({ tone = 'neutral', children, dot }) => (
  <span className={`badge badge-${tone}`}>{dot ? <span className="dot" /> : null}{children}</span>
);

const TONES = {
  active: 'success', approved: 'success', paid: 'success', completed: 'success', success: 'success', online: 'success',
  enabled: 'success', resolved: 'success', verified: 'success', closed: 'neutral', refunded: 'neutral', cancelled: 'neutral',
  pending: 'warning', payment_submitted: 'warning', processing: 'warning', provisioning: 'warning', open: 'warning',
  suspended: 'danger', failed: 'danger', rejected: 'danger', overdue: 'danger', offline: 'danger', error: 'danger',
  unpaid: 'danger', high: 'danger', urgent: 'danger', expired: 'neutral', draft: 'neutral',
};
export const tone = (status) => TONES[String(status || '').toLowerCase()] || 'info';

export function Modal({ open, onClose, title, children, footer, size, wide }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className={`modal ${wide ? 'modal-lg' : ''}`} style={size ? { width: `min(${size}, 100%)` } : undefined} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close"><Icon name="close" size={16} /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-foot">{footer}</div> : null}
      </div>
    </div>
  );
}

export const Alert = ({ tone: t = 'info', children, title }) => (
  <div className={`alert alert-${t}`} role={t === 'error' ? 'alert' : undefined}>
    <Icon name={t === 'error' ? 'warning' : t === 'success' ? 'check' : 'info'} size={17} />
    <div>
      {title ? <b style={{ display: 'block', marginBottom: 2 }}>{title}</b> : null}
      {children}
    </div>
  </div>
);

export const Loading = ({ label = 'Loading…' }) => (
  <div className="loading-block"><span className="spinner" />{label}</div>
);

export const Empty = ({ title = 'Nothing here yet', children, action }) => (
  <div className="empty">
    <b>{title}</b>
    {children ? <p style={{ margin: '0 0 0.8rem' }}>{children}</p> : null}
    {action}
  </div>
);

export const StatCard = ({ k, v, s }) => (
  <div className="stat-card">
    <div className="k">{k}</div>
    <div className="v">{v}</div>
    {s ? <div className="s">{s}</div> : null}
  </div>
);

export const PageHeader = ({ title, sub, actions }) => (
  <div className="page-head">
    <div>
      <h2>{title}</h2>
      {sub ? <p>{sub}</p> : null}
    </div>
    {actions ? <div className="row">{actions}</div> : null}
  </div>
);

export const Tabs = ({ tabs, value, onChange }) => (
  <div className="tabs" role="tablist">
    {tabs.map((t) => (
      <button
        key={t.id}
        type="button"
        role="tab"
        aria-selected={value === t.id}
        className={`tab ${value === t.id ? 'active' : ''}`}
        onClick={() => onChange(t.id)}
      >
        {t.label}
      </button>
    ))}
  </div>
);

export const ErrorBox = ({ error, onRetry }) => (
  error ? (
    <Alert tone="error">
      {error}
      {onRetry ? <div className="mt-1"><Btn size="sm" onClick={onRetry} icon="refresh">Try again</Btn></div> : null}
    </Alert>
  ) : null
);

export const Bar = ({ value = 0, max = 100 }) => {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return <div className="bar" role="progressbar" aria-valuenow={Math.round(pct)}><i style={{ width: `${pct}%` }} /></div>;
};
