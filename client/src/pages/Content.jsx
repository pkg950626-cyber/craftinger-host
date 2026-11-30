import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useSite } from '../site.jsx';
import { api, date } from '../api.js';
import { useApi, Card, Btn, Icon, SectionHead, Alert, Loading, Empty, Badge, Field, Input, Textarea } from '../ui.jsx';

export function About() {
  const { content, general, stats } = useSite();
  const why = content.whyChoose || [];

  return (
    <div className="section">
      <div className="container">
        <div className="split">
          <div>
            <SectionHead eyebrow="About us" title={content.aboutTitle || 'Built by people who actually run servers'} sub={content.aboutBody} />
            <p>
              {general.siteName || 'CRAFTINGER'} sells hosting that is documented and delivered. Plans publish real CPU, memory,
              storage and network specifications; availability reflects stock; and a service only reports "active" after the
              backend has confirmed it.
            </p>
            <p>
              Our support team works from the same platform you do — tickets, orders, invoices and payments all live in one place.
              If something is not configured yet, we say so instead of showing a fake green light.
            </p>
            <div className="row mt-3">
              <Btn to="/contact" variant="primary" icon="mail">Talk to us</Btn>
              <Btn to="/features" variant="ghost" icon="layers">Platform features</Btn>
            </div>
          </div>
          <Card className="card-pad-lg">
            <h3>By the numbers</h3>
            <dl className="kv">
              <dt>Locations</dt><dd>{stats.locations ?? 0}</dd>
              <dt>Active plans</dt><dd>{stats.plans ?? 0}</dd>
              <dt>Game titles</dt><dd>{stats.games ?? 0}</dd>
              <dt>Support hours</dt><dd>{general.supportHours || '24/7'}</dd>
              <dt>Billing currency</dt><dd>{general.currency || 'USD'}</dd>
              <dt>Contact</dt><dd>{general.contactEmail || '—'}</dd>
            </dl>
            <p className="tiny mt-2" style={{ marginBottom: 0 }}>
              These figures are read from the live database, not written into the page.
            </p>
          </Card>
        </div>

        {why.length ? (
          <div className="grid grid-4 mt-3">
            {why.map((w) => (
              <div key={w.title} className="feature">
                <span className="ico"><Icon name={w.icon} size={20} /></span>
                <h3>{w.title}</h3>
                <p>{w.text}</p>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function Contact() {
  const { general } = useSite();
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [state, setState] = useState({ sending: false, ok: '', error: '' });

  const submit = async (e) => {
    e.preventDefault();
    setState({ sending: true, ok: '', error: '' });
    try {
      const res = await api('/public/contact', { method: 'POST', body: form });
      setState({ sending: false, ok: res.message || 'Message sent.', error: '' });
      setForm({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      setState({ sending: false, ok: '', error: err.message });
    }
  };

  return (
    <div className="section">
      <div className="container split">
        <div>
          <SectionHead eyebrow="Contact" title="Talk to the team" sub="Send a message and it lands in the owner inbox. For account or service issues, a support ticket keeps everything in one thread." />
          <form onSubmit={submit}>
            {state.ok ? <Alert tone="success">{state.ok}</Alert> : null}
            {state.error ? <Alert tone="error">{state.error}</Alert> : null}
            <div className="form-grid mt-2">
              <Field label="Your name"><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Alex Carter" /></Field>
              <Field label="Email"><Input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" /></Field>
            </div>
            <Field label="Subject"><Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="Question about VPS plans" /></Field>
            <Field label="Message" hint="At least 10 characters.">
              <Textarea required minLength={10} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="How can we help?" />
            </Field>
            <Btn variant="primary" type="submit" loading={state.sending} icon="mail">Send message</Btn>
          </form>
        </div>
        <div className="stack">
          <Card>
            <h3>Direct channels</h3>
            <dl className="kv">
              <dt>Email</dt><dd>{general.contactEmail ? <a href={`mailto:${general.contactEmail}`}>{general.contactEmail}</a> : '—'}</dd>
              <dt>Phone</dt><dd>{general.contactPhone || '—'}</dd>
              <dt>Address</dt><dd>{general.address || '—'}</dd>
              <dt>Hours</dt><dd>{general.supportHours || '24/7'}</dd>
            </dl>
          </Card>
          <Card>
            <h3>Faster answers</h3>
            <div className="stack" style={{ gap: '0.5rem' }}>
              <Btn to="/knowledge-base" variant="ghost" icon="book">Knowledge base</Btn>
              <Btn to="/support" variant="ghost" icon="ticket">Open a ticket</Btn>
              <Btn to="/pricing" variant="ghost" icon="cart">See pricing</Btn>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

export function Support() {
  const { user, general } = useSite();
  const kbQ = useApi('/public/kb');
  const articles = kbQ.data?.articles || [];

  return (
    <div className="section">
      <div className="container">
        <SectionHead
          eyebrow="Support"
          title="Help, without the runaround"
          sub="Open a ticket from your dashboard and every reply is stored in the thread. Attach screenshots, set a priority and track the status until it is resolved."
        />
        <div className="grid grid-3">
          <Card hover>
            <span className="ico feature" style={{ marginBottom: '0.6rem' }}><Icon name="ticket" size={20} /></span>
            <h3>Open a ticket</h3>
            <p className="small">Customers can create tickets with a subject, priority and attachments.</p>
            <Btn to={user ? '/dashboard/tickets' : '/login?next=/dashboard/tickets'} variant="primary" icon="ticket">
              {user ? 'Go to tickets' : 'Sign in to open a ticket'}
            </Btn>
          </Card>
          <Card hover>
            <span className="ico feature" style={{ marginBottom: '0.6rem' }}><Icon name="book" size={20} /></span>
            <h3>Knowledge base</h3>
            <p className="small">{articles.length} published article{articles.length === 1 ? '' : 's'} covering setup, billing and services.</p>
            <Btn to="/knowledge-base" variant="ghost" icon="book">Browse articles</Btn>
          </Card>
          <Card hover>
            <span className="ico feature" style={{ marginBottom: '0.6rem' }}><Icon name="mail" size={20} /></span>
            <h3>Email us</h3>
            <p className="small">For sales, partnerships or anything that is not account-specific.</p>
            <Btn href={general.contactEmail ? `mailto:${general.contactEmail}` : undefined} variant="ghost" icon="mail" disabled={!general.contactEmail}>
              {general.contactEmail || 'Not configured'}
            </Btn>
          </Card>
        </div>

        <Card className="mt-3">
          <h3>What support can help with</h3>
          <div className="grid grid-2">
            <ul className="plan-specs">
              <li><span>Service power &amp; console</span><span>Included</span></li>
              <li><span>Configuration changes</span><span>Included</span></li>
              <li><span>Billing &amp; invoices</span><span>Included</span></li>
            </ul>
            <ul className="plan-specs">
              <li><span>Mod &amp; plugin installation</span><span>Guided</span></li>
              <li><span>Migration assistance</span><span>On request</span></li>
              <li><span>Custom plans</span><span>Via ticket</span></li>
            </ul>
          </div>
        </Card>
      </div>
    </div>
  );
}

export function KnowledgeBase() {
  const q = useApi('/public/kb');
  const [term, setTerm] = useState('');
  const articles = (q.data?.articles || []).filter(
    (a) => !term || `${a.title} ${a.category}`.toLowerCase().includes(term.toLowerCase()),
  );
  const categories = [...new Set((q.data?.articles || []).map((a) => a.category).filter(Boolean))];

  return (
    <div className="section">
      <div className="container">
        <SectionHead eyebrow="Knowledge base" title="Guides written for the platform you use" sub="Setup, billing and service management articles published by the owner." />
        <div className="row mb-2">
          <Input placeholder="Search articles…" value={term} onChange={(e) => setTerm(e.target.value)} style={{ maxWidth: 340 }} />
          <span className="tiny muted">{articles.length} article{articles.length === 1 ? '' : 's'}</span>
        </div>
        {q.loading ? <Loading label="Loading articles…" /> : null}
        {!q.loading && articles.length === 0 ? <Empty title="No articles found">Try a different search term.</Empty> : null}
        <div className="grid grid-2">
          {articles.map((a) => (
            <Card key={a.id} hover as={Link} to={`/knowledge-base/${a.slug}`} style={{ color: 'inherit' }}>
              <div className="row-between">
                <h3 style={{ margin: 0, fontSize: '1rem' }}>{a.title}</h3>
                <Icon name="arrow" size={16} />
              </div>
              <div className="row tiny mt-1">
                {a.category ? <Badge tone="info">{a.category}</Badge> : null}
                <span className="muted">Updated {date(a.updated_at)}</span>
              </div>
            </Card>
          ))}
        </div>
        {categories.length ? (
          <div className="pill-row mt-3">
            {categories.map((c) => <span key={c} className="chip">{c}</span>)}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function KbArticle() {
  const { slug } = useParams();
  const q = useApi(`/public/kb/${slug}`);

  return (
    <div className="section">
      <div className="container-narrow">
        <Link to="/knowledge-base" className="small"><Icon name="arrow" size={14} /> Back to knowledge base</Link>
        {q.loading ? <Loading /> : null}
        {q.error ? <Alert tone="error" title="Article not available">{q.error}</Alert> : null}
        {q.data?.article ? (
          <article className="prose mt-2">
            <h1 style={{ fontSize: '2rem' }}>{q.data.article.title}</h1>
            <div className="row tiny">
              {q.data.article.category ? <Badge tone="info">{q.data.article.category}</Badge> : null}
              <span className="muted">Updated {date(q.data.article.updated_at)}</span>
            </div>
            <div style={{ whiteSpace: 'pre-wrap', marginTop: '1.2rem' }}>{q.data.article.body}</div>
          </article>
        ) : null}
      </div>
    </div>
  );
}

const LEGAL_FALLBACK = {
  terms: {
    title: 'Terms and Conditions',
    intro: 'These terms govern your use of the platform. The owner can replace this text from the owner panel (Website settings → Pages).',
    sections: [
      ['Accounts', 'You are responsible for keeping your credentials secure and for all activity under your account.'],
      ['Services', 'Service specifications are those published on the plan at the time of order. Provisioning happens after payment verification.'],
      ['Acceptable use', 'No illegal content, abuse of network resources, spam, or attempts to compromise the platform or other customers.'],
      ['Suspension', 'Services may be suspended for non-payment, abuse or legal requirements.'],
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    intro: 'This policy explains what we store and why. The owner can replace this text from the owner panel.',
    sections: [
      ['Data we store', 'Account details, orders, invoices, payment proofs you upload, support tickets and audit records.'],
      ['Passwords', 'Stored only as salted hashes. Sessions are server-side and revocable from your account.'],
      ['Payments', 'Payment proofs are reviewed by staff. Card data is never stored by this application.'],
      ['Your rights', 'You may request access, correction or deletion of your personal data through support.'],
    ],
  },
  refund: {
    title: 'Refund Policy',
    intro: 'Refund eligibility is described below. The owner can replace this text from the owner panel.',
    sections: [
      ['Eligibility', 'Refund requests are reviewed per order. Services already provisioned and used may not be eligible.'],
      ['Process', 'Open a support ticket with your order number. Approved refunds are marked on the order and invoice.'],
      ['Free services', 'Gifted or free services have no monetary refund value.'],
    ],
  },
};

export function Legal({ kind }) {
  const { pages } = useSite();
  const fallback = LEGAL_FALLBACK[kind] || LEGAL_FALLBACK.terms;
  const stored = pages?.[kind] || {};
  const title = stored.title || fallback.title;
  const body = stored.body || stored.content || '';

  return (
    <div className="section">
      <div className="container-narrow prose">
        <SectionHead eyebrow="Legal" title={title} />
        {body ? (
          <div style={{ whiteSpace: 'pre-wrap' }}>{body}</div>
        ) : (
          <>
            <p>{stored.intro || fallback.intro}</p>
            {fallback.sections.map(([h, t]) => (
              <React.Fragment key={h}>
                <h3>{h}</h3>
                <p>{t}</p>
              </React.Fragment>
            ))}
          </>
        )}
        <p className="tiny mt-3">
          Last reviewed {new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long' })} · Questions? <Link to="/contact">Contact us</Link>
        </p>
      </div>
    </div>
  );
}
