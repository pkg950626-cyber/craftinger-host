import React, { useEffect, useMemo, useState } from 'react';
import { useSite } from '../../site.jsx';
import { api, money, date, label } from '../../api.js';
import {
  Icon, Btn, Card, Badge, tone, Alert, Loading, Empty, Field, Input, Select, Textarea, Switch,
  Modal, useToast, PageHeader, Tabs, ErrorBox,
} from '../../ui.jsx';
import { useRows, AdminTable, Toolbar, Search, Bool, Group, FormGrid } from './lib.jsx';

function clone(value) {
  return JSON.parse(JSON.stringify(value ?? null));
}

function getIn(obj, path) {
  return path.split('.').reduce((acc, key) => (acc == null ? acc : acc[key]), obj);
}

function setIn(obj, path, value) {
  const keys = path.split('.');
  const next = Array.isArray(obj) ? [...obj] : { ...obj };
  let cursor = next;
  for (let i = 0; i < keys.length - 1; i += 1) {
    const key = keys[i];
    cursor[key] = Array.isArray(cursor[key]) ? [...cursor[key]] : { ...(cursor[key] || {}) };
    cursor = cursor[key];
  }
  cursor[keys[keys.length - 1]] = value;
  return next;
}

/* ---------------------------------------------------------------- content */

const EMPTY_FAQ = { question: '', answer: '', category: 'general', sort_order: 0, active: true };
const EMPTY_ARTICLE = { title: '', category: 'Getting Started', body: '', published: true };
const EMPTY_TESTIMONIAL = { name: '', role: '', quote: '', rating: 5, approved: true };

export function ContentPage() {
  const toast = useToast();
  const { data, loading, error, reload } = useRows('/admin/content');
  const [tab, setTab] = useState('faqs');
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [values, setValues] = useState({});

  const faqs = data?.faqs || [];
  const articles = data?.articles || [];
  const testimonials = data?.testimonials || [];
  const messages = data?.messages || [];

  const open = (kind, row) => {
    const blank = kind === 'faqs' ? EMPTY_FAQ : kind === 'articles' ? EMPTY_ARTICLE : EMPTY_TESTIMONIAL;
    setValues(row ? { ...blank, ...row, active: row.active !== 0, published: row.published !== 0, approved: row.approved !== 0 } : { ...blank });
    setModal({ kind, row });
  };

  const save = async () => {
    setBusy(true);
    try {
      const { kind, row } = modal;
      if (row) await api(`/admin/content/${kind}/${row.id}`, { method: 'PUT', body: values });
      else await api(`/admin/content/${kind}`, { method: 'POST', body: values });
      toast.success('Content saved and published to the website.');
      window.dispatchEvent(new CustomEvent('craftinger:site-updated'));
      setModal(null);
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (kind, row) => {
    try {
      await api(`/admin/content/${kind}/${row.id}`, { method: 'DELETE' });
      toast.success('Deleted.');
      await reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const set = (key) => (e) => {
    const value = e?.target?.type === 'checkbox' ? e.target.checked : (e?.target ? e.target.value : e);
    setValues((v) => ({ ...v, [key]: value }));
  };

  return (
    <>
      <PageHeader title="Website content" sub="FAQs, knowledge base articles, testimonials and contact messages." />

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { id: 'faqs', label: `FAQs (${faqs.length})` },
          { id: 'articles', label: `Knowledge base (${articles.length})` },
          { id: 'testimonials', label: `Testimonials (${testimonials.length})` },
          { id: 'messages', label: `Contact messages (${messages.length})` },
        ]}
      />

      {tab === 'faqs' ? (
        <Group
          title="Frequently asked questions"
          actions={<Btn size="sm" variant="primary" icon="plus" onClick={() => open('faqs')}>New FAQ</Btn>}
        >
          <AdminTable
            loading={loading} error={error} onRetry={reload} rows={faqs}
            empty="No FAQs yet. The homepage FAQ section stays hidden until you add one."
            cols={[
              { key: 'question', label: 'Question', render: (f) => <b>{f.question}</b> },
              { key: 'answer', label: 'Answer', render: (f) => <span className="muted">{f.answer}</span> },
              { key: 'category', label: 'Category', render: (f) => label(f.category) },
              { key: 'active', label: 'Visible', render: (f) => <Bool value={f.active} /> },
              { key: 'actions', label: '', className: 'col-actions', render: (f) => (
                <div className="row">
                  <Btn size="sm" icon="edit" onClick={() => open('faqs', f)}>Edit</Btn>
                  <Btn size="sm" variant="danger" icon="trash" onClick={() => remove('faqs', f)}>Delete</Btn>
                </div>
              ) },
            ]}
          />
        </Group>
      ) : null}

      {tab === 'articles' ? (
        <Group
          title="Knowledge base"
          actions={<Btn size="sm" variant="primary" icon="plus" onClick={() => open('articles')}>New article</Btn>}
        >
          <AdminTable
            loading={loading} error={error} onRetry={reload} rows={articles}
            empty="No articles yet."
            cols={[
              { key: 'title', label: 'Title', render: (a) => <b>{a.title}</b> },
              { key: 'slug', label: 'Slug', render: (a) => <code className="muted">{a.slug}</code> },
              { key: 'category', label: 'Category', render: (a) => a.category },
              { key: 'published', label: 'Published', render: (a) => <Bool value={a.published} /> },
              { key: 'actions', label: '', className: 'col-actions', render: (a) => (
                <div className="row">
                  <Btn size="sm" icon="edit" onClick={() => open('articles', a)}>Edit</Btn>
                  <Btn size="sm" variant="danger" icon="trash" onClick={() => remove('articles', a)}>Delete</Btn>
                </div>
              ) },
            ]}
          />
        </Group>
      ) : null}

      {tab === 'testimonials' ? (
        <Group
          title="Testimonials"
          actions={<Btn size="sm" variant="primary" icon="plus" onClick={() => open('testimonials')}>New testimonial</Btn>}
        >
          <Alert tone="info">Only add reviews from real customers. The homepage hides this section while it is empty.</Alert>
          <AdminTable
            loading={loading} error={error} onRetry={reload} rows={testimonials}
            empty="No testimonials yet."
            cols={[
              { key: 'name', label: 'Name', render: (t) => <b>{t.name}</b> },
              { key: 'role', label: 'Role', render: (t) => t.role || '—' },
              { key: 'quote', label: 'Quote', render: (t) => <span className="muted">{t.quote}</span> },
              { key: 'rating', label: 'Rating', render: (t) => `${t.rating}/5` },
              { key: 'approved', label: 'Approved', render: (t) => <Bool value={t.approved} /> },
              { key: 'actions', label: '', className: 'col-actions', render: (t) => (
                <Btn size="sm" variant="danger" icon="trash" onClick={() => remove('testimonials', t)}>Delete</Btn>
              ) },
            ]}
          />
        </Group>
      ) : null}

      {tab === 'messages' ? (
        <Group title="Contact messages">
          <AdminTable
            loading={loading} error={error} onRetry={reload} rows={messages}
            empty="No contact messages yet."
            cols={[
              { key: 'name', label: 'From', render: (m) => (
                <div>
                  <b>{m.name || '—'}</b>
                  <div className="muted" style={{ fontSize: '0.76rem' }}>{m.email}</div>
                </div>
              ) },
              { key: 'subject', label: 'Subject', render: (m) => m.subject || '—' },
              { key: 'message', label: 'Message', render: (m) => <span className="muted">{m.message}</span> },
              { key: 'created', label: 'Received', render: (m) => date(m.created_at, true) },
              { key: 'handled', label: 'Handled', render: (m) => <Bool value={m.handled} /> },
              { key: 'actions', label: '', className: 'col-actions', render: (m) => (
                <Btn size="sm" icon="check" disabled={Boolean(m.handled)} onClick={async () => {
                  try {
                    await api(`/admin/content/messages/${m.id}/handled`, { method: 'POST' });
                    toast.success('Marked as handled.');
                    await reload();
                  } catch (err) { toast.error(err.message); }
                }}>Mark handled</Btn>
              ) },
            ]}
          />
        </Group>
      ) : null}

      <Modal
        open={Boolean(modal)}
        onClose={() => setModal(null)}
        wide
        title={modal ? `${modal.row ? 'Edit' : 'New'} ${label(modal.kind)}` : ''}
        footer={<><Btn onClick={() => setModal(null)}>Cancel</Btn><Btn variant="primary" onClick={save} loading={busy}>Save</Btn></>}
      >
        {modal?.kind === 'faqs' ? (
          <FormGrid>
            <Field label="Question" span={2}><Input value={values.question} onChange={set('question')} /></Field>
            <Field label="Answer" span={2}><Textarea rows={4} value={values.answer} onChange={set('answer')} /></Field>
            <Field label="Category"><Input value={values.category} onChange={set('category')} /></Field>
            <Field label="Sort order"><Input type="number" value={values.sort_order} onChange={set('sort_order')} /></Field>
            <Field label="Visibility"><Switch checked={Boolean(values.active)} onChange={(v) => setValues((s) => ({ ...s, active: v }))} label="Show on website" /></Field>
          </FormGrid>
        ) : null}

        {modal?.kind === 'articles' ? (
          <FormGrid>
            <Field label="Title" span={2}><Input value={values.title} onChange={set('title')} /></Field>
            <Field label="Category"><Input value={values.category} onChange={set('category')} /></Field>
            <Field label="Published"><Switch checked={Boolean(values.published)} onChange={(v) => setValues((s) => ({ ...s, published: v }))} label="Visible in knowledge base" /></Field>
            <Field label="Body" span={2} hint="Markdown-style headings with ## are supported.">
              <Textarea rows={12} value={values.body} onChange={set('body')} />
            </Field>
          </FormGrid>
        ) : null}

        {modal?.kind === 'testimonials' ? (
          <FormGrid>
            <Field label="Name"><Input value={values.name} onChange={set('name')} /></Field>
            <Field label="Role / company"><Input value={values.role} onChange={set('role')} /></Field>
            <Field label="Quote" span={2}><Textarea rows={3} value={values.quote} onChange={set('quote')} /></Field>
            <Field label="Rating"><Input type="number" min="1" max="5" value={values.rating} onChange={set('rating')} /></Field>
            <Field label="Approved"><Switch checked={Boolean(values.approved)} onChange={(v) => setValues((s) => ({ ...s, approved: v }))} label="Show publicly" /></Field>
          </FormGrid>
        ) : null}
      </Modal>
    </>
  );
}

/* --------------------------------------------------------------- settings */

export function SettingsPage() {
  const toast = useToast();
  const [tab, setTab] = useState('general');
  const [draft, setDraft] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api('/admin/settings');
      const settings = res.settings || {};
      if (settings.integrations?.smtp) settings.integrations.smtp = { ...settings.integrations.smtp, pass: '' };
      setDraft(settings);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const update = (path, value) => setDraft((d) => setIn(d, path, value));

  const save = async () => {
    setBusy(true);
    try {
      const body = clone(draft[tab]);
      if (tab === 'integrations' && body.smtp && !body.smtp.pass) delete body.smtp.pass;
      await api(`/admin/settings/${tab}`, { method: 'PUT', body });
      toast.success('Settings saved and applied to the live website.');
      window.dispatchEvent(new CustomEvent('craftinger:site-updated'));
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Loading label="Loading website settings…" />;
  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (!draft) return <Empty title="Settings unavailable" />;

  const groups = [
    { id: 'general', label: 'General' },
    { id: 'content', label: 'Homepage content' },
    { id: 'seo', label: 'SEO' },
    { id: 'business', label: 'Business' },
    { id: 'integrations', label: 'Integrations' },
    { id: 'security', label: 'Security' },
    { id: 'pages', label: 'Policy pages' },
  ];

  const listEditor = (path, itemFields, blankItem) => {
    const items = getIn(draft, path) || [];
    return (
      <div className="stack">
        {items.map((item, index) => (
          <Card key={index} className="sub-card">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <b>{item.title || `${label(path.split('.').pop())} ${index + 1}`}</b>
              <Btn size="sm" variant="danger" icon="trash" onClick={() => update(path, items.filter((_, i) => i !== index))}>Remove</Btn>
            </div>
            <FormGrid>
              {itemFields.map((f) => (
                <Field key={f.key} label={f.label} span={f.span}>
                  <Input
                    value={item[f.key] ?? ''}
                    onChange={(e) => update(path, items.map((row, i) => (i === index ? { ...row, [f.key]: e.target.value } : row)))}
                  />
                </Field>
              ))}
            </FormGrid>
          </Card>
        ))}
        <div>
          <Btn icon="plus" onClick={() => update(path, [...items, { ...blankItem }])}>Add item</Btn>
        </div>
      </div>
    );
  };

  return (
    <>
      <PageHeader
        title="Website settings"
        sub="Every change here is stored in the database and applied to the live site."
        actions={<><Btn icon="refresh" onClick={load}>Reload</Btn><Btn variant="primary" icon="save" onClick={save} loading={busy}>Save {label(tab)}</Btn></>}
      />

      <Tabs value={tab} onChange={setTab} items={groups} />

      {tab === 'general' ? (
        <FormGrid>
          <Field label="Website name"><Input value={draft.general.siteName} onChange={(e) => update('general.siteName', e.target.value)} /></Field>
          <Field label="Tagline"><Input value={draft.general.tagline} onChange={(e) => update('general.tagline', e.target.value)} /></Field>
          <Field label="Logo text"><Input value={draft.general.logoText} onChange={(e) => update('general.logoText', e.target.value)} /></Field>
          <Field label="Logo image URL" hint="Leave blank to use the text logo."><Input value={draft.general.logoUrl} onChange={(e) => update('general.logoUrl', e.target.value)} /></Field>
          <Field label="Favicon URL"><Input value={draft.general.faviconUrl} onChange={(e) => update('general.faviconUrl', e.target.value)} /></Field>
          <Field label="Support email"><Input value={draft.general.contactEmail} onChange={(e) => update('general.contactEmail', e.target.value)} /></Field>
          <Field label="Phone"><Input value={draft.general.contactPhone} onChange={(e) => update('general.contactPhone', e.target.value)} /></Field>
          <Field label="Address"><Input value={draft.general.address} onChange={(e) => update('general.address', e.target.value)} /></Field>
          <Field label="Currency code"><Input value={draft.general.currency} onChange={(e) => update('general.currency', e.target.value.toUpperCase())} /></Field>
          <Field label="Currency symbol"><Input value={draft.general.currencySymbol} onChange={(e) => update('general.currencySymbol', e.target.value)} /></Field>
          <Field label="Language"><Input value={draft.general.language} onChange={(e) => update('general.language', e.target.value)} /></Field>
          <Field label="Time zone"><Input value={draft.general.timezone} onChange={(e) => update('general.timezone', e.target.value)} /></Field>
          <Field label="Support hours"><Input value={draft.general.supportHours} onChange={(e) => update('general.supportHours', e.target.value)} /></Field>
          <Field label="Meta description" span={2}><Textarea rows={3} value={draft.general.description} onChange={(e) => update('general.description', e.target.value)} /></Field>
        </FormGrid>
      ) : null}

      {tab === 'content' ? (
        <div className="stack">
          <Group title="Announcement bar">
            <FormGrid>
              <Field label="Enabled"><Switch checked={Boolean(draft.content.announcement?.enabled)} onChange={(v) => update('content.announcement.enabled', v)} label="Show the announcement bar" /></Field>
              <Field label="Link"><Input value={draft.content.announcement?.link || ''} onChange={(e) => update('content.announcement.link', e.target.value)} /></Field>
              <Field label="Text" span={2}><Input value={draft.content.announcement?.text || ''} onChange={(e) => update('content.announcement.text', e.target.value)} /></Field>
            </FormGrid>
          </Group>

          <Group title="Hero section">
            <FormGrid>
              <Field label="Badge"><Input value={draft.content.heroBadge} onChange={(e) => update('content.heroBadge', e.target.value)} /></Field>
              <Field label="Headline"><Input value={draft.content.heroTitle} onChange={(e) => update('content.heroTitle', e.target.value)} /></Field>
              <Field label="Subheadline" span={2}><Textarea rows={3} value={draft.content.heroSubtitle} onChange={(e) => update('content.heroSubtitle', e.target.value)} /></Field>
              <Field label="Primary button label"><Input value={draft.content.heroPrimaryCta?.label || ''} onChange={(e) => update('content.heroPrimaryCta.label', e.target.value)} /></Field>
              <Field label="Primary button link"><Input value={draft.content.heroPrimaryCta?.href || ''} onChange={(e) => update('content.heroPrimaryCta.href', e.target.value)} /></Field>
              <Field label="Secondary button label"><Input value={draft.content.heroSecondaryCta?.label || ''} onChange={(e) => update('content.heroSecondaryCta.label', e.target.value)} /></Field>
              <Field label="Secondary button link"><Input value={draft.content.heroSecondaryCta?.href || ''} onChange={(e) => update('content.heroSecondaryCta.href', e.target.value)} /></Field>
              <Field label="Highlights" span={2} hint="One per line.">
                <Textarea
                  rows={4}
                  value={(draft.content.heroHighlights || []).join('\n')}
                  onChange={(e) => update('content.heroHighlights', e.target.value.split('\n').map((s) => s.trim()).filter(Boolean))}
                />
              </Field>
            </FormGrid>
          </Group>

          <Group title="Homepage sections">
            <div className="switch-grid">
              {Object.entries(draft.content.sections || {}).map(([key, value]) => (
                <Switch
                  key={key}
                  checked={Boolean(value)}
                  onChange={(v) => update(`content.sections.${key}`, v)}
                  label={label(key)}
                />
              ))}
            </div>
          </Group>

          <Group title="Section labels">
            <FormGrid>
              {Object.entries(draft.content.statLabels || {}).map(([key, value]) => (
                <Field key={key} label={label(key)}>
                  <Input value={value} onChange={(e) => update(`content.statLabels.${key}`, e.target.value)} />
                </Field>
              ))}
            </FormGrid>
          </Group>

          <Group title="Why choose us">
            {listEditor('content.whyChoose', [
              { key: 'icon', label: 'Icon name' },
              { key: 'title', label: 'Title' },
              { key: 'text', label: 'Text', span: 2 },
            ], { icon: 'bolt', title: '', text: '' })}
          </Group>

          <Group title="Feature cards">
            {listEditor('content.features', [
              { key: 'icon', label: 'Icon name' },
              { key: 'title', label: 'Title' },
              { key: 'text', label: 'Text', span: 2 },
            ], { icon: 'bolt', title: '', text: '' })}
          </Group>

          <Group title="Call to action & footer">
            <FormGrid>
              <Field label="CTA title"><Input value={draft.content.ctaTitle} onChange={(e) => update('content.ctaTitle', e.target.value)} /></Field>
              <Field label="CTA text"><Input value={draft.content.ctaText} onChange={(e) => update('content.ctaText', e.target.value)} /></Field>
              <Field label="Footer text" span={2}><Textarea rows={2} value={draft.content.footerText} onChange={(e) => update('content.footerText', e.target.value)} /></Field>
              <Field label="About title"><Input value={draft.content.aboutTitle} onChange={(e) => update('content.aboutTitle', e.target.value)} /></Field>
              <Field label="About body" span={2}><Textarea rows={4} value={draft.content.aboutBody} onChange={(e) => update('content.aboutBody', e.target.value)} /></Field>
            </FormGrid>
          </Group>
        </div>
      ) : null}

      {tab === 'seo' ? (
        <FormGrid>
          <Field label="Meta title" span={2}><Input value={draft.seo.title} onChange={(e) => update('seo.title', e.target.value)} /></Field>
          <Field label="Meta description" span={2}><Textarea rows={3} value={draft.seo.description} onChange={(e) => update('seo.description', e.target.value)} /></Field>
          <Field label="Keywords" span={2}><Input value={draft.seo.keywords} onChange={(e) => update('seo.keywords', e.target.value)} /></Field>
          <Field label="Open Graph image URL"><Input value={draft.seo.ogImage} onChange={(e) => update('seo.ogImage', e.target.value)} /></Field>
          <Field label="Robots"><Input value={draft.seo.robots} onChange={(e) => update('seo.robots', e.target.value)} /></Field>
          <Field label="Canonical URL" span={2}><Input value={draft.seo.canonical} onChange={(e) => update('seo.canonical', e.target.value)} /></Field>
        </FormGrid>
      ) : null}

      {tab === 'business' ? (
        <FormGrid>
          <Field label="Default currency"><Input value={draft.business.defaultCurrency} onChange={(e) => update('business.defaultCurrency', e.target.value.toUpperCase())} /></Field>
          <Field label="Tax percent"><Input type="number" step="0.01" value={draft.business.taxPercent} onChange={(e) => update('business.taxPercent', e.target.value)} /></Field>
          <Field label="Invoice due days"><Input type="number" value={draft.business.invoiceDueDays} onChange={(e) => update('business.invoiceDueDays', e.target.value)} /></Field>
          <Field label="Yearly billing label"><Input value={draft.business.yearlyDiscountLabel} onChange={(e) => update('business.yearlyDiscountLabel', e.target.value)} /></Field>
          <Field label="Terms version"><Input value={draft.business.termsVersion} onChange={(e) => update('business.termsVersion', e.target.value)} /></Field>
          <Field label="Wallet"><Switch checked={Boolean(draft.business.walletEnabled)} onChange={(v) => update('business.walletEnabled', v)} label="Enable wallet / credits" /></Field>
          <Field label="Guest checkout"><Switch checked={Boolean(draft.business.allowGuestCheckout)} onChange={(v) => update('business.allowGuestCheckout', v)} label="Allow guest checkout" /></Field>
        </FormGrid>
      ) : null}

      {tab === 'integrations' ? (
        <div className="stack">
          <Alert tone="info">Secrets are stored encrypted and never sent back to the browser. Leave a secret blank to keep the saved value.</Alert>
          <Group title="Email (SMTP)">
            <FormGrid>
              <Field label="Host"><Input value={draft.integrations.smtp?.host || ''} onChange={(e) => update('integrations.smtp.host', e.target.value)} /></Field>
              <Field label="Port"><Input type="number" value={draft.integrations.smtp?.port || 587} onChange={(e) => update('integrations.smtp.port', e.target.value)} /></Field>
              <Field label="Username"><Input value={draft.integrations.smtp?.user || ''} onChange={(e) => update('integrations.smtp.user', e.target.value)} /></Field>
              <Field label="Password" hint="Saved password is hidden."><Input type="password" value={draft.integrations.smtp?.pass || ''} onChange={(e) => update('integrations.smtp.pass', e.target.value)} placeholder="Unchanged" /></Field>
              <Field label="From address" span={2}><Input value={draft.integrations.smtp?.from || ''} onChange={(e) => update('integrations.smtp.from', e.target.value)} /></Field>
              <Field label="TLS"><Switch checked={Boolean(draft.integrations.smtp?.secure)} onChange={(v) => update('integrations.smtp.secure', v)} label="Use implicit TLS (port 465)" /></Field>
            </FormGrid>
          </Group>

          <Group title="Google sign-in">
            <FormGrid>
              <Field label="Client ID"><Input value={draft.integrations.google?.clientId || ''} onChange={(e) => update('integrations.google.clientId', e.target.value)} /></Field>
              <Field label="Client secret"><Input type="password" value={draft.integrations.google?.clientSecret || ''} onChange={(e) => update('integrations.google.clientSecret', e.target.value)} placeholder="Unchanged" /></Field>
              <Field label="Redirect URI" span={2}><Input value={draft.integrations.google?.redirectUri || ''} onChange={(e) => update('integrations.google.redirectUri', e.target.value)} placeholder="https://your-domain/api/auth/google/callback" /></Field>
            </FormGrid>
          </Group>

          <Group title="Analytics">
            <FormGrid>
              <Field label="GA4 measurement ID"><Input value={draft.integrations.analytics?.gaMeasurementId || ''} onChange={(e) => update('integrations.analytics.gaMeasurementId', e.target.value)} /></Field>
              <Field label="Plausible domain"><Input value={draft.integrations.analytics?.plausibleDomain || ''} onChange={(e) => update('integrations.analytics.plausibleDomain', e.target.value)} /></Field>
            </FormGrid>
          </Group>

          <Group title="Payment gateways">
            <FormGrid>
              <Field label="Stripe secret key"><Input type="password" value={draft.integrations.payments?.stripe?.secretKey || ''} onChange={(e) => update('integrations.payments.stripe.secretKey', e.target.value)} placeholder="Unchanged" /></Field>
              <Field label="Stripe publishable key"><Input value={draft.integrations.payments?.stripe?.publishableKey || ''} onChange={(e) => update('integrations.payments.stripe.publishableKey', e.target.value)} /></Field>
              <Field label="Stripe enabled"><Switch checked={Boolean(draft.integrations.payments?.stripe?.enabled)} onChange={(v) => update('integrations.payments.stripe.enabled', v)} label="Enable Stripe checkout" /></Field>
              <Field label="PayPal client ID"><Input value={draft.integrations.payments?.paypal?.clientId || ''} onChange={(e) => update('integrations.payments.paypal.clientId', e.target.value)} /></Field>
              <Field label="PayPal client secret"><Input type="password" value={draft.integrations.payments?.paypal?.clientSecret || ''} onChange={(e) => update('integrations.payments.paypal.clientSecret', e.target.value)} placeholder="Unchanged" /></Field>
              <Field label="PayPal enabled"><Switch checked={Boolean(draft.integrations.payments?.paypal?.enabled)} onChange={(v) => update('integrations.payments.paypal.enabled', v)} label="Enable PayPal" /></Field>
            </FormGrid>
          </Group>
        </div>
      ) : null}

      {tab === 'security' ? (
        <FormGrid>
          <Field label="Session length (days)"><Input type="number" value={draft.security.sessionDays} onChange={(e) => update('security.sessionDays', e.target.value)} /></Field>
          <Field label="Max login attempts"><Input type="number" value={draft.security.maxLoginAttempts} onChange={(e) => update('security.maxLoginAttempts', e.target.value)} /></Field>
          <Field label="Lockout minutes"><Input type="number" value={draft.security.lockoutMinutes} onChange={(e) => update('security.lockoutMinutes', e.target.value)} /></Field>
          <Field label="Login history retention (days)"><Input type="number" value={draft.security.loginHistoryDays} onChange={(e) => update('security.loginHistoryDays', e.target.value)} /></Field>
          <Field label="Registration"><Switch checked={Boolean(draft.security.allowRegistration)} onChange={(v) => update('security.allowRegistration', v)} label="Allow new registrations" /></Field>
          <Field label="Email verification"><Switch checked={Boolean(draft.security.requireEmailVerification)} onChange={(v) => update('security.requireEmailVerification', v)} label="Require verified email" /></Field>
          <Field label="Maintenance mode"><Switch checked={Boolean(draft.security.maintenanceMode)} onChange={(v) => update('security.maintenanceMode', v)} label="Show maintenance page to customers" /></Field>
          <Field label="Maintenance message" span={2}><Textarea rows={2} value={draft.security.maintenanceMessage} onChange={(e) => update('security.maintenanceMessage', e.target.value)} /></Field>
        </FormGrid>
      ) : null}

      {tab === 'pages' ? (
        <div className="stack">
          {Object.entries(draft.pages || {}).map(([key, page]) => (
            <Group key={key} title={label(key)}>
              <FormGrid>
                <Field label="Title"><Input value={page.title} onChange={(e) => update(`pages.${key}.title`, e.target.value)} /></Field>
                <Field label="Last updated"><Input value={page.updated} onChange={(e) => update(`pages.${key}.updated`, e.target.value)} /></Field>
                <Field label="Body" span={2} hint="Markdown-style: ## for headings.">
                  <Textarea rows={14} value={page.body} onChange={(e) => update(`pages.${key}.body`, e.target.value)} />
                </Field>
              </FormGrid>
            </Group>
          ))}
        </div>
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------------ theme */

export function ThemePage() {
  const toast = useToast();
  const { refresh } = useSite();
  const [state, setState] = useState(null);
  const [appearance, setAppearance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api('/admin/theme');
      setState(res);
      setAppearance(clone(res.appearance));
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const update = (key, value) => setAppearance((a) => ({ ...a, [key]: value }));

  const applyPreset = (preset) => {
    setAppearance((a) => ({
      ...a,
      preset: preset.id,
      colors: preset.colors ? { ...preset.colors } : (a?.colors || {}),
      radius: preset.radius,
      font: preset.font,
      headingFont: preset.headingFont,
      headerStyle: preset.headerStyle,
      footerStyle: preset.footerStyle,
      cardStyle: preset.cardStyle,
      backgroundEffect: preset.backgroundEffect,
      animations: preset.animations,
    }));
  };

  const save = async () => {
    setBusy(true);
    try {
      await api('/admin/theme', { method: 'PUT', body: appearance });
      toast.success('Theme published. The live website is updated.');
      window.dispatchEvent(new CustomEvent('craftinger:site-updated'));
      await load();
      if (refresh) await refresh();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const previewStyle = useMemo(() => {
    if (!appearance) return {};
    const c = appearance.colors || {};
    const fontStack = state?.fonts?.[appearance.font] || undefined;
    const headingStack = state?.fonts?.[appearance.headingFont] || undefined;
    return {
      background: c.bg,
      color: c.text,
      fontFamily: fontStack,
      borderRadius: appearance.radius,
      '--preview-heading': headingStack,
    };
  }, [appearance, state]);

  if (loading) return <Loading label="Loading theme…" />;
  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (!appearance) return <Empty title="Theme unavailable" />;

  const colors = appearance.colors || {};

  return (
    <>
      <PageHeader
        title="Theme & appearance"
        sub="Pick a premium preset or build a custom theme. Saving publishes it to the live site immediately."
        actions={<><Btn icon="eye" to="/admin/preview">Live preview</Btn><Btn icon="refresh" onClick={load}>Reset to saved</Btn><Btn variant="primary" icon="save" onClick={save} loading={busy}>Save & publish</Btn></>}
      />

      <div className="theme-layout">
        <div className="stack">
          <Group title="Presets">
            <div className="preset-grid">
              {(state?.presets || []).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={`preset-card ${appearance.preset === preset.id ? 'active' : ''}`}
                  onClick={() => applyPreset(preset)}
                >
                  <div
                    className="preset-swatch"
                    style={{
                      background: `linear-gradient(135deg, ${preset.colors?.bg || '#0b1224'} 0%, ${preset.colors?.surface || '#101a30'} 55%, ${preset.colors?.primary || '#2b7fff'} 100%)`,
                      borderColor: preset.colors?.border || 'transparent',
                    }}
                  >
                    <span style={{ background: preset.colors?.primary || '#2b7fff' }} />
                    <span style={{ background: preset.colors?.accent || '#22d3ee' }} />
                    <span style={{ background: preset.colors?.text || '#eaf1ff' }} />
                  </div>
                  <b>{preset.name}</b>
                  <span className="muted" style={{ fontSize: '0.76rem' }}>{preset.description}</span>
                </button>
              ))}
            </div>
            <Alert tone="info">Selecting a preset loads its palette; adjust any colour below to create a custom theme.</Alert>
          </Group>

          <Group title="Colours">
            <div className="color-grid">
              {Object.entries(colors).map(([key, value]) => (
                <Field key={key} label={label(key)}>
                  <div className="row color-row">
                    <input
                      type="color"
                      value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'}
                      onChange={(e) => update('colors', { ...colors, [key]: e.target.value })}
                      aria-label={`${label(key)} colour`}
                    />
                    <Input value={value} onChange={(e) => update('colors', { ...colors, [key]: e.target.value })} />
                  </div>
                </Field>
              ))}
            </div>
          </Group>

          <Group title="Layout & typography">
            <FormGrid>
              <Field label="Border radius" hint={`${appearance.radius}px`}>
                <input
                  type="range"
                  min="0"
                  max="32"
                  value={appearance.radius}
                  onChange={(e) => update('radius', Number(e.target.value))}
                />
              </Field>
              <Field label="Body font">
                <Select value={appearance.font} onChange={(e) => update('font', e.target.value)}>
                  {Object.keys(state?.fonts || {}).map((f) => <option key={f} value={f}>{label(f)}</option>)}
                </Select>
              </Field>
              <Field label="Heading font">
                <Select value={appearance.headingFont} onChange={(e) => update('headingFont', e.target.value)}>
                  {Object.keys(state?.fonts || {}).map((f) => <option key={f} value={f}>{label(f)}</option>)}
                </Select>
              </Field>
              <Field label="Header style">
                <Select value={appearance.headerStyle} onChange={(e) => update('headerStyle', e.target.value)}>
                  {['glass', 'solid', 'minimal', 'gradient'].map((v) => <option key={v} value={v}>{label(v)}</option>)}
                </Select>
              </Field>
              <Field label="Footer style">
                <Select value={appearance.footerStyle} onChange={(e) => update('footerStyle', e.target.value)}>
                  {['columns', 'compact', 'minimal'].map((v) => <option key={v} value={v}>{label(v)}</option>)}
                </Select>
              </Field>
              <Field label="Card style">
                <Select value={appearance.cardStyle} onChange={(e) => update('cardStyle', e.target.value)}>
                  {['glass', 'bordered', 'neon', 'flat', 'elevated'].map((v) => <option key={v} value={v}>{label(v)}</option>)}
                </Select>
              </Field>
              <Field label="Background effect">
                <Select value={appearance.backgroundEffect} onChange={(e) => update('backgroundEffect', e.target.value)}>
                  {['none', 'glow', 'grid', 'mesh', 'stars'].map((v) => <option key={v} value={v}>{label(v)}</option>)}
                </Select>
              </Field>
              <Field label="Animations">
                <Switch checked={Boolean(appearance.animations)} onChange={(v) => update('animations', v)} label="Enable motion effects" />
              </Field>
              <Field label="Custom CSS" span={2} hint="Saved CSS is sanitised: @import, javascript: and expression() are removed.">
                <Textarea rows={6} value={appearance.customCss || ''} onChange={(e) => update('customCss', e.target.value)} />
              </Field>
            </FormGrid>
          </Group>
        </div>

        <div className="theme-preview-wrap">
          <div className="theme-preview" style={previewStyle}>
            <div className="preview-bar" style={{ background: colors.surface, borderColor: colors.border }}>
              <b style={{ fontFamily: 'var(--preview-heading)', color: colors.text }}>CRAFTINGER</b>
              <span style={{ color: colors.muted, fontSize: '0.7rem' }}>Game · VPS · Dedicated</span>
            </div>
            <div className="preview-body">
              <span className="preview-badge" style={{ background: colors.secondary, color: colors.accent }}>
                NVMe infrastructure
              </span>
              <h3 style={{ fontFamily: 'var(--preview-heading)', color: colors.text, margin: '0.6rem 0 0.3rem' }}>
                Game servers that never hold you back.
              </h3>
              <p style={{ color: colors.muted, fontSize: '0.8rem', margin: 0 }}>
                A live preview of your palette, radius and typography choices.
              </p>
              <div className="row" style={{ marginTop: '0.9rem' }}>
                <span className="preview-btn" style={{ background: colors.primary, color: colors.primaryContrast }}>
                  Get Started
                </span>
                <span className="preview-btn ghost" style={{ borderColor: colors.border, color: colors.text }}>
                  Explore Hosting
                </span>
              </div>
              <div className="preview-cards">
                {['Minecraft', 'VPS NVMe', 'Dedicated'].map((name) => (
                  <div
                    key={name}
                    className="preview-card"
                    style={{ background: colors.surfaceAlt, borderColor: colors.border, borderRadius: appearance.radius }}
                  >
                    <b style={{ color: colors.text }}>{name}</b>
                    <span style={{ color: colors.muted, fontSize: '0.7rem' }}>8 GB · NVMe</span>
                    <span style={{ color: colors.accent, fontWeight: 600 }}>{money(12, 'USD')}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <Card className="sub-card">
            <div className="detail-list">
              <div><span>Preset</span><b>{state?.presets?.find((p) => p.id === appearance.preset)?.name || 'Custom'}</b></div>
              <div><span>Radius</span><b>{appearance.radius}px</b></div>
              <div><span>Published</span><b>{appearance.publishedAt ? date(appearance.publishedAt, true) : 'Not published'}</b></div>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ audit */

export function AuditPage() {
  const { data, loading, error, reload } = useRows('/admin/audit');
  const [tab, setTab] = useState('logs');
  const logs = data?.logs || [];
  const logins = data?.logins || [];

  return (
    <>
      <PageHeader title="Audit & login history" sub="Every privileged action and sign-in attempt is recorded." actions={<Btn icon="refresh" onClick={reload}>Refresh</Btn>} />
      <Tabs value={tab} onChange={setTab} items={[{ id: 'logs', label: `Audit log (${logs.length})` }, { id: 'logins', label: `Login history (${logins.length})` }]} />

      {tab === 'logs' ? (
        <AdminTable
          loading={loading} error={error} onRetry={reload} rows={logs}
          empty="No audit entries yet."
          cols={[
            { key: 'created_at', label: 'When', render: (l) => date(l.created_at, true) },
            { key: 'actor', label: 'Actor', render: (l) => l.actor_email || `#${l.user_id ?? 'system'}` },
            { key: 'action', label: 'Action', render: (l) => <b>{l.action}</b> },
            { key: 'target', label: 'Target', render: (l) => `${l.target_type || '—'} ${l.target_id || ''}` },
            { key: 'meta', label: 'Details', render: (l) => <code className="muted" style={{ fontSize: '0.72rem' }}>{JSON.stringify(l.meta || {})}</code> },
            { key: 'ip', label: 'IP', render: (l) => l.ip || '—' },
          ]}
        />
      ) : (
        <AdminTable
          loading={loading} error={error} onRetry={reload} rows={logins}
          empty="No sign-in attempts recorded."
          cols={[
            { key: 'created_at', label: 'When', render: (l) => date(l.created_at, true) },
            { key: 'email', label: 'Account', render: (l) => l.email },
            { key: 'success', label: 'Result', render: (l) => <Badge tone={l.success ? 'success' : 'danger'} dot>{l.success ? 'Success' : 'Failed'}</Badge> },
            { key: 'ip', label: 'IP', render: (l) => l.ip || '—' },
            { key: 'user_agent', label: 'Device', render: (l) => <span className="muted" style={{ fontSize: '0.74rem' }}>{l.user_agent || '—'}</span> },
          ]}
        />
      )}
    </>
  );
}

/* ---------------------------------------------------------------- backups */

export function BackupsPage() {
  const toast = useToast();
  const { rows, loading, error, reload } = useRows('/admin/backups');
  const [busy, setBusy] = useState(false);

  const create = async () => {
    setBusy(true);
    try {
      const res = await api('/admin/backups', { method: 'POST' });
      toast.success(`Backup ${res.filename} created.`);
      await reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Database & backups"
        sub="Create a consistent snapshot of the live database and download it for safekeeping."
        actions={<Btn variant="primary" icon="download" onClick={create} loading={busy}>Create backup</Btn>}
      />
      <Alert tone="warning">
        Backups are stored on the server that runs the app. Download copies you want to keep outside it.
      </Alert>
      <AdminTable
        loading={loading} error={error} onRetry={reload} rows={rows}
        empty="No backups yet."
        cols={[
          { key: 'filename', label: 'File', render: (b) => <b>{b.filename}</b> },
          { key: 'size_bytes', label: 'Size', render: (b) => `${(Number(b.size_bytes || 0) / 1024).toFixed(1)} KB` },
          { key: 'created_at', label: 'Created', render: (b) => date(b.created_at, true) },
          { key: 'actions', label: '', className: 'col-actions', render: (b) => (
            <div className="row">
              <a className="btn btn-sm" href={`/api/admin/backups/${b.id}/download`}>
                <Icon name="download" size={14} /> Download
              </a>
              <Btn size="sm" variant="danger" icon="trash" onClick={async () => {
                try {
                  await api(`/admin/backups/${b.id}`, { method: 'DELETE' });
                  toast.success('Backup deleted.');
                  await reload();
                } catch (err) { toast.error(err.message); }
              }}>Delete</Btn>
            </div>
          ) },
        ]}
      />
    </>
  );
}
