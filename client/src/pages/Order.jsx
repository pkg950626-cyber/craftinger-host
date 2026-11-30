import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useSite } from '../site.jsx';
import { api, money, ram } from '../api.js';
import { useApi, Card, Btn, Icon, Field, Input, Select, Textarea, Alert, Loading, Badge, Empty } from '../ui.jsx';
import { specLines } from '../components/PlanCard.jsx';

export default function Order() {
  const { slug } = useParams();
  const { user, currency, business } = useSite();
  const navigate = useNavigate();
  const q = useApi(`/public/plans/${slug}`);
  const methodsQ = useApi('/public/payment-methods');

  const plan = q.data?.plan || q.data?.plans?.[0] || null;
  const methods = methodsQ.data?.methods || [];

  const [form, setForm] = useState({ cycle: 'monthly', quantity: 1, os: '', code: '', notes: '' });
  const [quote, setQuote] = useState(null);
  const [state, setState] = useState({ busy: false, error: '', info: '' });

  useEffect(() => {
    if (plan?.osOptions?.length && !form.os) setForm((f) => ({ ...f, os: plan.osOptions[0] }));
  }, [plan]);

  const yearlyAvailable = Boolean(plan?.priceYearly);

  useEffect(() => {
    if (!plan) return;
    let alive = true;
    const t = setTimeout(async () => {
      try {
        const res = await api('/public/quote', {
          method: 'POST',
          body: { planId: plan.id, cycle: form.cycle, quantity: Number(form.quantity) || 1, code: form.code || '' },
        });
        if (alive) setQuote(res);
      } catch {
        if (alive) setQuote(null);
      }
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [plan?.id, form.cycle, form.quantity, form.code]);

  const specs = useMemo(() => (plan ? specLines(plan) : []), [plan]);

  const submit = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate(`/login?next=/order/${slug}`);
      return;
    }
    setState({ busy: true, error: '', info: '' });
    try {
      const res = await api('/customer/orders', {
        method: 'POST',
        body: {
          planId: plan.id,
          cycle: form.cycle,
          quantity: Number(form.quantity) || 1,
          code: form.code,
          notes: `${form.os ? `OS: ${form.os}. ` : ''}${form.notes}`.trim(),
        },
      });
      navigate(`/dashboard/orders/${res.orderId}?new=1`);
    } catch (err) {
      setState({ busy: false, error: err.message, info: '' });
    }
  };

  if (q.loading) {
    return <div className="section"><div className="container"><Loading label="Loading plan…" /></div></div>;
  }
  if (q.error || !plan) {
    return (
      <div className="section">
        <div className="container-narrow">
          <Empty title="Plan not available" action={<Btn to="/pricing" variant="primary">See all plans</Btn>}>
            {q.error || 'This plan may have been unpublished by the owner.'}
          </Empty>
        </div>
      </div>
    );
  }

  const unit = quote?.unit ?? (form.cycle === 'yearly' ? plan.priceYearly : plan.priceMonthly);
  const total = quote?.total ?? unit;

  return (
    <div className="section">
      <div className="container">
        <Link to="/pricing" className="small"><Icon name="arrow" size={14} /> Back to plans</Link>
        <div className="checkout mt-2">
          <div className="stack">
            <Card>
              <div className="row-between">
                <div>
                  <div className="row tiny" style={{ gap: '0.4rem', marginBottom: '0.35rem' }}>
                    <Badge tone="info">{plan.category === 'game' ? 'Game hosting' : plan.category === 'vps' ? 'VPS' : 'Dedicated'}</Badge>
                    {plan.gameName ? <Badge tone="neutral">{plan.gameName}</Badge> : null}
                    {plan.featured ? <Badge tone="success">Featured</Badge> : null}
                  </div>
                  <h1 style={{ margin: 0, fontSize: '1.7rem' }}>{plan.name}</h1>
                  <p className="small muted" style={{ margin: '0.35rem 0 0' }}>{plan.description}</p>
                </div>
                <div className="text-right">
                  <div style={{ fontSize: '1.9rem', fontWeight: 700 }}>{money(unit, currency)}</div>
                  <span className="tiny muted">per {form.cycle === 'yearly' ? 'year' : 'month'}</span>
                </div>
              </div>

              <dl className="kv mt-2">
                {specs.map(([k, v]) => (
                  <React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>
                ))}
                <dt>Location</dt><dd>{plan.locationName || 'Owner-assigned'}</dd>
                <dt>Stock</dt><dd>{plan.stock === null || plan.stock === undefined ? 'Unlimited' : `${plan.stock} available`}</dd>
              </dl>
            </Card>

            <Card>
              <h3>Configuration</h3>
              <form onSubmit={submit}>
                {state.error ? <Alert tone="error">{state.error}</Alert> : null}

                <div className="form-grid">
                  <Field label="Billing cycle">
                    <Select value={form.cycle} onChange={(e) => setForm({ ...form, cycle: e.target.value })}>
                      <option value="monthly">Monthly — {money(plan.priceMonthly, currency)}</option>
                      {yearlyAvailable ? <option value="yearly">Yearly — {money(plan.priceYearly, currency)}</option> : null}
                    </Select>
                  </Field>
                  <Field label="Quantity" hint="Between 1 and 20 services.">
                    <Input type="number" min={1} max={20} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
                  </Field>
                </div>

                {plan.osOptions?.length ? (
                  <Field label="Operating system" hint="Only images published on this plan are listed.">
                    <Select value={form.os} onChange={(e) => setForm({ ...form, os: e.target.value })}>
                      {plan.osOptions.map((os) => <option key={os} value={os}>{os}</option>)}
                    </Select>
                  </Field>
                ) : null}

                <Field label="Discount code" hint={quote?.discountMessage || 'Optional. Applied on the server when you place the order.'}>
                  <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="WELCOME10" />
                </Field>

                <Field label="Notes for the team">
                  <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Server name, region preference, mod pack…" />
                </Field>

                <Btn variant="primary" type="submit" loading={state.busy} icon="cart">
                  {user ? `Place order — ${money(total, currency)}` : 'Sign in to place order'}
                </Btn>
                <p className="tiny mt-2" style={{ marginBottom: 0 }}>
                  Placing an order creates an invoice. Nothing is provisioned until your payment is verified by the billing team.
                </p>
              </form>
            </Card>
          </div>

          <div className="stack">
            <Card>
              <h3>Order summary</h3>
              <dl className="kv">
                <dt>Unit price</dt><dd>{money(unit, currency)}</dd>
                <dt>Quantity</dt><dd>{form.quantity}</dd>
                {quote?.discountAmount ? <><dt>Discount {quote.discountCode ? `(${quote.discountCode})` : ''}</dt><dd>−{money(quote.discountAmount, currency)}</dd></> : null}
                {business?.taxPercent ? <><dt>Tax ({business.taxPercent}%)</dt><dd>{money((quote?.tax ?? 0), currency)}</dd></> : null}
                <dt><b>Total</b></dt><dd><b>{money(total, currency)}</b></dd>
              </dl>
              {!quote?.discountAmount && form.code ? (
                <p className="tiny muted" style={{ marginBottom: 0 }}>The code is validated when the order is created.</p>
              ) : null}
            </Card>

            <Card>
              <h3>How payment works</h3>
              <ol className="steps">
                <li>Place the order and open the invoice.</li>
                <li>Pay using one of the configured methods.</li>
                <li>Upload your payment proof.</li>
                <li>Billing verifies it, then the service is provisioned.</li>
              </ol>
              {methods.length === 0 ? (
                <Alert tone="warning">No payment methods are configured yet. Ask the owner to add one before paying.</Alert>
              ) : (
                <div className="stack mt-2" style={{ gap: '0.4rem' }}>
                  {methods.slice(0, 4).map((m) => (
                    <div key={m.id} className="row-between tiny">
                      <span>{m.name}</span>
                      <Badge tone="neutral">{m.accountNumber || m.type}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
