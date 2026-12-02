import React, { useEffect, useId, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useSite } from '../site.jsx';
import { api } from '../api.js';
import { Btn, Card, Field, Input, Alert, Icon } from '../ui.jsx';

const OAUTH_ERRORS = {
  google_not_configured: 'Google sign-in is not configured on this site yet. The owner can add Google OAuth credentials in the owner panel.',
  google_state: 'The Google sign-in attempt expired. Please try again.',
  google_token: 'Google rejected the sign-in attempt. Please try again.',
  google_profile: 'Google did not return an email address for this account.',
  google_failed: 'Google sign-in failed. Please try again or use email and password.',
  account_suspended: 'This account is suspended. Contact support.',
};

/* Password input with an explicit, always-visible show/hide control. */
function PasswordField({ label, hint, value, onChange, autoComplete, placeholder, minLength, showState, onToggle }) {
  const id = useId();
  return (
    <Field label={label} hint={hint} htmlFor={id}>
      <div className="pw-wrap">
        <Input
          id={id}
          required
          type={showState ? 'text' : 'password'}
          autoComplete={autoComplete}
          minLength={minLength}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
        />
        <button
          type="button"
          className="pw-toggle"
          onClick={onToggle}
          aria-pressed={showState}
          aria-label={showState ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
        >
          {showState ? 'Hide' : 'Show'}
        </button>
      </div>
    </Field>
  );
}

function AuthShell({ title, sub, children, footer }) {
  const { general } = useSite();
  const brand = general.logoText || 'CRAFTINGER';
  return (
    <div className="auth-shell">
      <aside className="auth-side">
        <Link to="/" className="brand auth-brand">
          <span className="brand-mark"><Icon name="bolt" size={18} /></span>
          <span className="brand-text">{brand}</span>
        </Link>
        <h2 className="auth-side-title">Infrastructure built for players, not paperwork.</h2>
        <ul className="auth-points">
          <li><Icon name="server" size={16} /><span>Game, VPS and dedicated hosting with instant setup.</span></li>
          <li><Icon name="shield" size={16} /><span>Protected accounts with secure sessions.</span></li>
          <li><Icon name="ticket" size={16} /><span>Real support tickets answered by the hosting team.</span></li>
        </ul>
        <p className="auth-side-foot">
          Need a hand? {general.contactEmail
            ? <a href={`mailto:${general.contactEmail}`}>{general.contactEmail}</a>
            : <Link to="/support">Contact support</Link>}
        </p>
      </aside>

      <div className="auth-form-wrap">
        <div className="auth-card">
          <Link to="/" className="brand auth-brand auth-brand-compact">
            <span className="brand-mark"><Icon name="bolt" size={16} /></span>
            <span className="brand-text">{brand}</span>
          </Link>
          <h1>{title}</h1>
          {sub ? <p className="auth-sub">{sub}</p> : null}
          {children}
          {footer ? <div className="auth-foot">{footer}</div> : null}
        </div>
      </div>
    </div>
  );
}

function GoogleButton() {
  return (
    <a className="btn btn-ghost btn-block" href="/api/auth/google">
      <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.5 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.2 17.6 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-2.8-.4-4.1H24v8.4h12.5c-.3 2.1-1.7 5.2-4.9 7.3l7.6 5.9c4.4-4.1 6.9-10.1 6.9-17.5z" />
        <path fill="#FBBC05" d="M10.4 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6.1C1 16.3 0 20 0 24s1 7.7 2.6 10.8l7.8-6.1z" />
        <path fill="#34A853" d="M24 48c6.2 0 11.5-2 15.2-5.6l-7.6-5.9c-2 1.4-4.7 2.4-7.6 2.4-6.4 0-11.7-3.7-13.6-9.1l-7.8 6.1C6.5 42.6 14.6 48 24 48z" />
      </svg>
      Continue with Google
    </a>
  );
}

export function Login() {
  const { setUser } = useSite();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState(OAUTH_ERRORS[params.get('error')] || '');
  const [busy, setBusy] = useState(false);
  const next = params.get('next') || '';

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.email.trim()) return setError('Enter the email address for your account.');
    if (!form.password) return setError('Enter your password.');
    setBusy(true);
    try {
      await api('/auth/login', { method: 'POST', body: { email: form.email.trim(), password: form.password } });
      const me = await api('/auth/me');
      setUser(me.user);
      const target = next || (me.user?.admin_access ? '/admin' : '/dashboard');
      navigate(target, { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      sub="Sign in to manage your servers, invoices and support tickets."
      footer={<>Don&apos;t have an account? <Link to="/register">Sign up</Link></>}
    >
      {error ? <Alert tone="error">{error}</Alert> : null}
      <form onSubmit={submit} noValidate>
        <Field label="Email" htmlFor="login-email">
          <Input
            id="login-email"
            required
            type="email"
            inputMode="email"
            autoComplete="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="you@example.com"
          />
        </Field>
        <PasswordField
          label="Password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          autoComplete="current-password"
          placeholder="Your password"
          showState={showPw}
          onToggle={() => setShowPw((s) => !s)}
        />
        <div className="auth-actions">
          <label className="auth-check">
            <input type="checkbox" defaultChecked /> <span>Keep me signed in</span>
          </label>
          <Link to="/forgot-password" className="small">Forgot password?</Link>
        </div>
        <Btn variant="primary" block type="submit" loading={busy} icon="logout">Sign in</Btn>
      </form>
      <div className="divider-or"><span>or</span></div>
      <GoogleButton />
    </AuthShell>
  );
}

export function Register() {
  const { setUser } = useSite();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [show, setShow] = useState({ password: false, confirm: false });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.name.trim().length < 2) return setError('Enter your full name (at least 2 characters).');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setError('Enter a valid email address.');
    if (form.password.length < 8) return setError('Your password must be at least 8 characters.');
    if (form.password !== form.confirm) return setError('Passwords do not match.');
    setBusy(true);
    try {
      await api('/auth/register', {
        method: 'POST',
        body: { name: form.name.trim(), email: form.email.trim(), password: form.password },
      });
      const me = await api('/auth/me');
      setUser(me.user);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      sub="Free to create. You only pay when you order a service."
      footer={<>Already have an account? <Link to="/login">Login</Link></>}
    >
      {error ? <Alert tone="error">{error}</Alert> : null}
      <form onSubmit={submit} noValidate>
        <Field label="Full name" htmlFor="reg-name">
          <Input
            id="reg-name"
            required
            minLength={2}
            autoComplete="name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Alex Carter"
          />
        </Field>
        <Field label="Email" htmlFor="reg-email">
          <Input
            id="reg-email"
            required
            type="email"
            inputMode="email"
            autoComplete="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="you@example.com"
          />
        </Field>
        <PasswordField
          label="Password"
          hint="At least 8 characters."
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          autoComplete="new-password"
          placeholder="Create a password"
          minLength={8}
          showState={show.password}
          onToggle={() => setShow((s) => ({ ...s, password: !s.password }))}
        />
        <PasswordField
          label="Confirm password"
          value={form.confirm}
          onChange={(e) => setForm({ ...form, confirm: e.target.value })}
          autoComplete="new-password"
          placeholder="Repeat your password"
          minLength={8}
          showState={show.confirm}
          onToggle={() => setShow((s) => ({ ...s, confirm: !s.confirm }))}
        />
        <Btn variant="primary" block type="submit" loading={busy} icon="user">Create account</Btn>
        <p className="auth-terms">
          By creating an account you accept the <Link to="/terms">terms</Link>, <Link to="/privacy">privacy policy</Link> and <Link to="/refund-policy">refund policy</Link>.
        </p>
      </form>
      <div className="divider-or"><span>or</span></div>
      <GoogleButton />
    </AuthShell>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState({ busy: false, message: '', error: '' });

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, message: '', error: '' });
    try {
      const res = await api('/auth/forgot', { method: 'POST', body: { email } });
      setState({ busy: false, message: res.message, error: '' });
    } catch (err) {
      setState({ busy: false, message: '', error: err.message });
    }
  };

  return (
    <AuthShell title="Reset your password" sub="Enter your email and we will create a reset link." footer={<Link to="/login">Back to sign in</Link>}>
      {state.message ? <Alert tone={state.message.includes('not configured') ? 'warning' : 'success'}>{state.message}</Alert> : null}
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      <form onSubmit={submit}>
        <Field label="Email" htmlFor="forgot-email">
          <Input id="forgot-email" required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        </Field>
        <Btn variant="primary" block type="submit" loading={state.busy} icon="mail">Send reset link</Btn>
      </form>
    </AuthShell>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') || '';
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [show, setShow] = useState({ password: false, confirm: false });
  const [state, setState] = useState({ busy: false, message: '', error: '' });

  useEffect(() => {
    if (!token) setState((s) => ({ ...s, error: 'This reset link is missing its token.' }));
  }, [token]);

  const submit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirm) {
      setState({ busy: false, message: '', error: 'Passwords do not match.' });
      return;
    }
    setState({ busy: true, message: '', error: '' });
    try {
      const res = await api('/auth/reset', { method: 'POST', body: { token, password: form.password } });
      setState({ busy: false, message: res.message || 'Password updated.', error: '' });
      setTimeout(() => navigate('/login', { replace: true }), 1600);
    } catch (err) {
      setState({ busy: false, message: '', error: err.message });
    }
  };

  return (
    <AuthShell title="Choose a new password" footer={<Link to="/login">Back to sign in</Link>}>
      {state.message ? <Alert tone="success">{state.message}</Alert> : null}
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      <form onSubmit={submit}>
        <PasswordField
          label="New password"
          hint="At least 8 characters."
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          autoComplete="new-password"
          minLength={8}
          showState={show.password}
          onToggle={() => setShow((s) => ({ ...s, password: !s.password }))}
        />
        <PasswordField
          label="Confirm new password"
          value={form.confirm}
          onChange={(e) => setForm({ ...form, confirm: e.target.value })}
          autoComplete="new-password"
          minLength={8}
          showState={show.confirm}
          onToggle={() => setShow((s) => ({ ...s, confirm: !s.confirm }))}
        />
        <Btn variant="primary" block type="submit" loading={state.busy} disabled={!token} icon="lock">Update password</Btn>
      </form>
    </AuthShell>
  );
}

export function NotFound() {
  return (
    <div className="section">
      <div className="container-narrow text-center">
        <h1 style={{ fontSize: '3.5rem', marginBottom: '0.3rem' }}>404</h1>
        <p className="muted">That page does not exist. It may have been moved or removed.</p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <Btn to="/" variant="primary" icon="home">Back to home</Btn>
          <Btn to="/support" variant="ghost" icon="ticket">Get help</Btn>
        </div>
      </div>
    </div>
  );
}

export function Maintenance({ message }) {
  const { general } = useSite();
  return (
    <div className="auth-shell">
      <Card className="auth-card">
        <span className="brand-mark" style={{ marginBottom: '1rem' }}><Icon name="wrench" size={18} /></span>
        <h1>Down for maintenance</h1>
        <p className="muted">{message || `${general.siteName || 'CRAFTINGER'} is being updated. Please check back shortly.`}</p>
        <Btn href={general.contactEmail ? `mailto:${general.contactEmail}` : undefined} variant="ghost" icon="mail" disabled={!general.contactEmail}>Contact support</Btn>
      </Card>
    </div>
  );
}
