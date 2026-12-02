import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useSite } from '../site.jsx';
import { api } from '../api.js';
import { Btn, Icon, useToast } from '../ui.jsx';

const NAV = [
  { to: '/games', label: 'Games' },
  { to: '/game-hosting', label: 'Game Hosting' },
  { to: '/vps-hosting', label: 'VPS Hosting' },
  { to: '/dedicated-servers', label: 'Dedicated' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/locations', label: 'Locations' },
  { to: '/features', label: 'Features' },
  { to: '/support', label: 'Support' },
];

function Brand({ site }) {
  const name = site.general?.siteName || 'CRAFTINGER';
  const logo = site.general?.logoUrl || site.general?.logo;
  return (
    <Link to="/" className="brand" aria-label={`${name} home`}>
      {logo ? <img src={logo} alt={name} className="brand-logo" /> : <span className="brand-mark">CR</span>}
      <span>{name}</span>
    </Link>
  );
}

export default function SiteLayout() {
  const site = useSite();
  const { user, setUser, general, content, currency } = site;
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  const logout = async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
      setUser(null);
      toast.success('Signed out.');
      navigate('/');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const announcement = content?.announcement;
  const footer = content?.footer || {};
  const contactEmail = general?.contactEmail || general?.email || '';
  const contactPhone = general?.contactPhone || general?.phone || '';
  const address = general?.address || '';
  const maintenance = site.site?.maintenance;

  return (
    <>
      {announcement?.enabled && announcement?.text ? (
        <div className="announcement">
          {announcement.link ? <Link to={announcement.link}>{announcement.text}</Link> : announcement.text}
        </div>
      ) : null}

      <header className="site-header">
        <div className="container header-inner">
          <Brand site={site} />
          <nav className="nav" aria-label="Main">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} className={({ isActive }) => (isActive ? 'active' : '')}>
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="header-actions">
            {user ? (
              <>
                <Btn to={user.admin_access ? '/admin' : '/dashboard'} variant="ghost" size="sm" icon="dashboard">
                  {user.admin_access ? 'Owner panel' : 'Dashboard'}
                </Btn>
                {user.admin_access ? <Btn to="/dashboard" variant="ghost" size="sm" className="hide-sm">Client area</Btn> : null}
                <Btn variant="soft" size="sm" icon="logout" onClick={logout}>Sign out</Btn>
              </>
            ) : (
              <>
                <Btn to="/login" variant="ghost" size="sm">Login</Btn>
                <Btn to="/register" variant="primary" size="sm" iconRight="arrow">Get started</Btn>
              </>
            )}
            <button type="button" className="nav-toggle" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label="Toggle menu">
              <Icon name={open ? 'close' : 'menu'} size={18} />
            </button>
          </div>
        </div>
        <div className={`mobile-nav container ${open ? 'open' : ''}`}>
          {NAV.map((n) => <Link key={n.to} to={n.to}>{n.label}</Link>)}
          <Link to="/about">About us</Link>
          <Link to="/contact">Contact</Link>
          <Link to="/knowledge-base">Knowledge base</Link>
          {user ? <Link to="/dashboard">My dashboard</Link> : <Link to="/login">Login</Link>}
        </div>
      </header>

      {maintenance ? (
        <div className="container mt-2">
          <div className="alert alert-warning">
            <Icon name="warning" size={17} />
            <div><b>Maintenance mode</b> — {site.site?.maintenanceMessage || 'The site is in maintenance mode; new orders are paused.'}</div>
          </div>
        </div>
      ) : null}

      <main>
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <Brand site={site} />
              <p className="small mt-2" style={{ maxWidth: '34ch' }}>
                {footer.tagline || general?.tagline || 'Premium game, VPS and dedicated server hosting — built for performance and supported by real engineers.'}
              </p>
              <div className="row" style={{ gap: '0.4rem' }}>
                <span className="badge badge-neutral">Billing in {currency}</span>
                <span className="badge badge-neutral">99.9% uptime target</span>
              </div>
            </div>
            <div>
              <h4>Hosting</h4>
              <div className="footer-links">
                <Link to="/game-hosting">Game servers</Link>
                <Link to="/vps-hosting">VPS hosting</Link>
                <Link to="/dedicated-servers">Dedicated servers</Link>
                <Link to="/pricing">Pricing</Link>
                <Link to="/locations">Locations</Link>
              </div>
            </div>
            <div>
              <h4>Company</h4>
              <div className="footer-links">
                <Link to="/about">About us</Link>
                <Link to="/features">Features</Link>
                <Link to="/contact">Contact</Link>
                <Link to="/support">Support</Link>
                <Link to="/knowledge-base">Knowledge base</Link>
              </div>
            </div>
            <div>
              <h4>Legal &amp; contact</h4>
              <div className="footer-links">
                <Link to="/terms">Terms &amp; conditions</Link>
                <Link to="/privacy">Privacy policy</Link>
                <Link to="/refund-policy">Refund policy</Link>
                {contactEmail ? <a href={`mailto:${contactEmail}`}>{contactEmail}</a> : null}
                {contactPhone ? <a href={`tel:${contactPhone}`}>{contactPhone}</a> : null}
                {address ? <span className="small">{address}</span> : null}
              </div>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} {general?.siteName || 'CRAFTINGER'}. All rights reserved.</span>
            <span className="small">
              Server status is reported from connected providers only — no simulated uptime data.
            </span>
          </div>
        </div>
      </footer>
    </>
  );
}
