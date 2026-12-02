import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Btn, Icon, Alert, PageHeader, useToast } from '../../ui.jsx';
import './preview.css';

const PAGES = [
  { label: 'Home', path: '/' },
  { label: 'Game library', path: '/games' },
  { label: 'Game hosting', path: '/game-hosting' },
  { label: 'VPS hosting', path: '/vps-hosting' },
  { label: 'Dedicated', path: '/dedicated-servers' },
  { label: 'Pricing', path: '/pricing' },
  { label: 'Locations', path: '/locations' },
  { label: 'Features', path: '/features' },
  { label: 'About', path: '/about' },
  { label: 'Contact', path: '/contact' },
  { label: 'Support', path: '/support' },
  { label: 'Knowledge base', path: '/knowledge-base' },
  { label: 'Login', path: '/login' },
  { label: 'Register', path: '/register' },
  { label: 'Terms', path: '/terms' },
  { label: 'Privacy', path: '/privacy' },
  { label: 'Refund policy', path: '/refund-policy' },
];

const DEVICES = [
  { id: 'desktop', label: 'Desktop', width: '100%', icon: 'panel' },
  { id: 'tablet', label: 'Tablet', width: 820, icon: 'image' },
  { id: 'mobile', label: 'Mobile', width: 390, icon: 'layers' },
];

/**
 * Genuine live preview: the real public site rendered in a same-origin iframe.
 * Theme, content and settings saves broadcast `craftinger:site-updated`, which
 * reloads the frame so the owner sees the published result immediately.
 */
export default function PreviewPage() {
  const toast = useToast();
  const [path, setPath] = useState('/');
  const [device, setDevice] = useState('desktop');
  const [nonce, setNonce] = useState(0);
  const [refreshedAt, setRefreshedAt] = useState(() => new Date());
  const frame = useRef(null);
  const stage = useRef(null);
  const [isFull, setIsFull] = useState(false);

  useEffect(() => {
    const onFs = () => setIsFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (stage.current?.requestFullscreen) await stage.current.requestFullscreen();
      else toast.error('Fullscreen is not supported in this browser.');
    } catch {
      toast.error('Fullscreen was blocked by the browser.');
    }
  };

  const reload = useCallback((silent = false) => {
    setNonce((n) => n + 1);
    setRefreshedAt(new Date());
    if (!silent) toast.info('Preview reloaded from the live site.');
  }, [toast]);

  useEffect(() => {
    const onUpdate = () => reload(true);
    window.addEventListener('craftinger:site-updated', onUpdate);
    return () => window.removeEventListener('craftinger:site-updated', onUpdate);
  }, [reload]);

  const current = PAGES.find((p) => p.path === path) || PAGES[0];
  const deviceWidth = DEVICES.find((d) => d.id === device)?.width ?? '100%';

  return (
    <>
      <PageHeader
        title="Live website preview"
        sub="This is your real website rendered live — not a screenshot. Publish a theme, setting or content change and the frame refreshes with the result."
        actions={(
          <>
            <Btn icon="refresh" onClick={() => reload()}>Reload</Btn>
            <Btn icon="panel" onClick={toggleFullscreen}>{isFull ? 'Exit fullscreen' : 'Fullscreen'}</Btn>
            <Btn icon="eye" href={path} target="_blank" rel="noreferrer">Open in new tab</Btn>
            <Btn variant="primary" icon="globe" to="/">View public site</Btn>
          </>
        )}
      />

      <div className="preview-bar">
        <div className="preview-pages" role="group" aria-label="Preview page">
          {PAGES.map((p) => (
            <button
              key={p.path}
              type="button"
              className={`preview-chip ${path === p.path ? 'active' : ''}`}
              onClick={() => setPath(p.path)}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="preview-devices" role="group" aria-label="Preview device">
          {DEVICES.map((d) => (
            <button
              key={d.id}
              type="button"
              className={`preview-device ${device === d.id ? 'active' : ''}`}
              onClick={() => setDevice(d.id)}
              title={`${d.label} viewport`}
            >
              <Icon name={d.icon} size={15} />
              <span>{d.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="preview-meta">
        <span className="preview-url"><Icon name="globe" size={14} /> {current.path}</span>
        <span className="small muted">Refreshed {refreshedAt.toLocaleTimeString()}</span>
      </div>

      <div className="preview-stage" ref={stage} data-fullscreen={isFull ? 'true' : 'false'}>
        <div className="preview-frame" style={{ width: deviceWidth }}>
          <div className="preview-chrome">
            <span className="dot" /><span className="dot" /><span className="dot" />
            <span className="preview-chrome-url">{typeof window !== 'undefined' ? window.location.host : ''}{current.path}</span>
          </div>
          <iframe
            key={`${path}-${nonce}`}
            ref={frame}
            title={`Live preview of ${current.label}`}
            src={`${current.path}?preview=${nonce}`}
            loading="eager"
          />
        </div>
      </div>

      <Alert tone="info" title="Why this is a real preview">
        The frame loads the same routes, styles and database content that visitors see, so navigation inside it works and
        published changes appear here. Owner-only pages are excluded because they require your signed-in session.
      </Alert>
    </>
  );
}
