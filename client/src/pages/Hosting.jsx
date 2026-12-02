import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useSite } from '../site.jsx';
import { money, ram } from '../api.js';
import { useApi, Card, Btn, Icon, SectionHead, Badge, Empty, Loading, Alert, Tabs } from '../ui.jsx';
import PlanCard, { specLines } from '../components/PlanCard.jsx';
import { GameCard } from '../components/GameCard.jsx';
import { mergeGames } from '../games.js';

function usePlans(category, game) {
  const q = useApi(`/public/plans?category=${category}`);
  const plans = q.data?.plans || [];
  return { ...q, plans: game ? plans.filter((p) => p.gameSlug === game) : plans };
}

export function GameHosting() {
  const { currency } = useSite();
  const [params, setParams] = useSearchParams();
  const selected = params.get('game') || '';
  const gamesQ = useApi('/public/games');
  const { plans, loading, error, reload } = usePlans('game', selected);
  const games = gamesQ.data?.games || [];

  const shown = useMemo(() => (selected ? plans : plans.slice(0, 9)), [plans, selected]);

  return (
    <div className="section">
      <div className="container">
        <SectionHead
          eyebrow="Game hosting"
          title="Servers built for your community"
          sub="Minecraft Java & Bedrock, CS 1.6, CS2, Rust, ARK and any game the owner configures — with published RAM, CPU, storage and player slots."
        />

        <div className="pill-row mb-2">
          <button type="button" className={`chip ${selected ? '' : 'active'}`} onClick={() => setParams({})}>All games</button>
          {games.map((g) => (
            <button
              key={g.slug}
              type="button"
              className={`chip ${selected === g.slug ? 'active' : ''}`}
              onClick={() => setParams({ game: g.slug })}
            >
              {g.name} <span className="muted">({g.plans})</span>
            </button>
          ))}
        </div>

        {games.length > 0 ? (
          <div className="game-grid mb-2">
            {mergeGames(games).slice(0, 6).map((g, i) => <GameCard key={g.slug} game={g} priority={i < 3} />)}
          </div>
        ) : null}

        {loading ? <Loading label="Loading game plans…" /> : null}
        {error ? <Alert tone="error">{error} <Btn size="sm" onClick={reload} icon="refresh">Retry</Btn></Alert> : null}
        {!loading && !error && shown.length === 0 ? (
          <Empty title="No plans for this selection">Try another game, or ask the owner to publish plans for it.</Empty>
        ) : (
          <div className="plan-grid">
            {shown.map((p) => <PlanCard key={p.id} plan={p} currency={currency} showGame />)}
          </div>
        )}

        <Card className="mt-3">
          <div className="row-between">
            <div>
              <h3 style={{ margin: 0 }}>Need a custom configuration?</h3>
              <p className="small" style={{ margin: '0.3rem 0 0' }}>
                Player slots, memory and locations are fixed per plan so what you see is what you get. Open a ticket for a tailored quote.
              </p>
            </div>
            <div className="row">
              <Btn to="/support" variant="primary" icon="ticket">Contact support</Btn>
              <Btn to="/knowledge-base" variant="ghost" icon="book">Setup guides</Btn>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

export function VpsHosting() {
  const { currency } = useSite();
  const { plans, loading, error, reload } = usePlans('vps');
  const [compare, setCompare] = useState(true);

  return (
    <div className="section">
      <div className="container">
        <SectionHead
          eyebrow="VPS hosting"
          title="NVMe virtual servers, configured honestly"
          sub="Every plan lists its real CPU cores, memory, NVMe storage, bandwidth, network speed and IPv4 allocation. Ubuntu 24.04 and other operating systems are selectable at checkout."
        />

        {loading ? <Loading label="Loading VPS plans…" /> : null}
        {error ? <Alert tone="error">{error} <Btn size="sm" onClick={reload} icon="refresh">Retry</Btn></Alert> : null}

        {!loading && plans.length === 0 ? (
          <Empty title="No VPS plans published yet">The owner can create VPS plans in the owner panel.</Empty>
        ) : (
          <>
            <div className="plan-grid">
              {plans.map((p) => <PlanCard key={p.id} plan={p} currency={currency} />)}
            </div>

            <div className="row-between mt-3">
              <h3 style={{ margin: 0 }}>Plan comparison</h3>
              <Btn variant="ghost" size="sm" icon={compare ? 'close' : 'layers'} onClick={() => setCompare((v) => !v)}>
                {compare ? 'Hide table' : 'Show table'}
              </Btn>
            </div>

            {compare ? (
              <div className="table-wrap mt-1">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Plan</th>
                      <th>CPU</th>
                      <th>Memory</th>
                      <th>NVMe</th>
                      <th>Bandwidth</th>
                      <th>Network</th>
                      <th>IPv4</th>
                      <th>Location</th>
                      <th>Monthly</th>
                      <th>Yearly</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {plans.map((p) => (
                      <tr key={p.id}>
                        <td><b>{p.name}</b></td>
                        <td>{p.cpuCores ? `${p.cpuCores} vCore${p.cpuCores > 1 ? 's' : ''}` : '—'}</td>
                        <td>{ram(p.ramMb)}</td>
                        <td>{p.storageGb ? `${p.storageGb} GB` : '—'}</td>
                        <td>{p.bandwidthTb ? `${p.bandwidthTb} TB` : '—'}</td>
                        <td>{p.networkSpeed || '—'}</td>
                        <td>{p.ipv4Count ?? '—'}</td>
                        <td>{p.locationName || '—'}</td>
                        <td>{money(p.priceMonthly, currency)}</td>
                        <td>{p.priceYearly ? money(p.priceYearly, currency) : '—'}</td>
                        <td className="text-right">
                          {p.available ? <Btn to={`/order/${p.slug}`} size="sm" variant="soft">Order</Btn> : <Badge tone="danger">Sold out</Badge>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}

            <Card className="mt-3">
              <h3>Operating systems</h3>
              <p className="small">Available images are defined per plan by the owner. Ubuntu 24.04 LTS is offered wherever the node supports it; the checkout form only lists the systems published on the plan you pick.</p>
              <div className="row tiny">
                <Badge tone="info">Ubuntu 24.04 LTS</Badge>
                <Badge tone="neutral">Debian</Badge>
                <Badge tone="neutral">AlmaLinux</Badge>
                <Badge tone="neutral">Windows (where licensed)</Badge>
              </div>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}

export function DedicatedServers() {
  const { currency } = useSite();
  const { plans, loading, error, reload } = usePlans('dedicated');

  return (
    <div className="section">
      <div className="container">
        <SectionHead
          eyebrow="Dedicated servers"
          title="The entire machine, none of the noise"
          sub="Bare metal with published processors, memory, storage, network ports and IP allocation. Availability reflects real stock."
        />
        {loading ? <Loading label="Loading dedicated servers…" /> : null}
        {error ? <Alert tone="error">{error} <Btn size="sm" onClick={reload} icon="refresh">Retry</Btn></Alert> : null}
        {!loading && plans.length === 0 ? (
          <Empty title="No dedicated servers listed">The owner can add dedicated server listings in the owner panel.</Empty>
        ) : (
          <div className="grid grid-2">
            {plans.map((p) => (
              <Card key={p.id} hover>
                <div className="row-between">
                  <div>
                    <h3 style={{ margin: 0 }}>{p.name}</h3>
                    <p className="small" style={{ margin: '0.25rem 0 0' }}>{p.description}</p>
                  </div>
                  <div className="text-right">
                    <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{money(p.priceMonthly, currency)}</div>
                    <span className="tiny muted">per month</span>
                  </div>
                </div>
                <dl className="kv mt-2">
                  {specLines(p).map(([k, v]) => (
                    <React.Fragment key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </React.Fragment>
                  ))}
                </dl>
                <div className="row-between mt-2">
                  {p.available ? <Badge tone="success" dot>Available</Badge> : <Badge tone="danger" dot>Out of stock</Badge>}
                  {p.available ? <Btn to={`/order/${p.slug}`} variant="primary" iconRight="arrow">Order now</Btn> : <Btn variant="ghost" disabled>Unavailable</Btn>}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function Pricing() {
  const { currency, business } = useSite();
  const q = useApi('/public/plans');
  const [tab, setTab] = useState('all');
  const plans = q.data?.plans || [];
  const filtered = tab === 'all' ? plans : plans.filter((p) => p.category === tab);

  return (
    <div className="section">
      <div className="container">
        <SectionHead
          center
          eyebrow="Pricing"
          title="Transparent plans, real specifications"
          sub={`All prices in ${currency}. Yearly billing is available where the plan defines it${business?.taxPercent ? ` · ${business.taxPercent}% tax applied at checkout` : ''}.`}
        />
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'all', label: `All plans (${plans.length})` },
            { id: 'game', label: 'Game hosting' },
            { id: 'vps', label: 'VPS' },
            { id: 'dedicated', label: 'Dedicated' },
          ]}
        />
        <div className="mt-3">
          {q.loading ? <Loading label="Loading plans…" /> : null}
          {!q.loading && filtered.length === 0 ? <Empty title="No plans in this category yet" /> : null}
          <div className="plan-grid">
            {filtered.map((p) => <PlanCard key={p.id} plan={p} currency={currency} showGame />)}
          </div>
        </div>
        <div className="grid grid-3 mt-3">
          <Card><h4>Billing cycles</h4><p className="small" style={{ margin: 0 }}>Monthly and yearly cycles are defined per plan by the owner — no hidden renewal surcharges.</p></Card>
          <Card><h4>Payments</h4><p className="small" style={{ margin: 0 }}>Manual methods such as Easypaisa, JazzCash and bank transfer are verified by the billing team before a service is provisioned.</p></Card>
          <Card><h4>Refunds</h4><p className="small" style={{ margin: 0 }}>See the <Link to="/refund-policy">refund policy</Link> for the current eligibility window.</p></Card>
        </div>
      </div>
    </div>
  );
}

export function LocationsPage() {
  const q = useApi('/public/locations');
  const plansQ = useApi('/public/plans');
  const locations = q.data?.locations || [];
  const plans = plansQ.data?.plans || [];

  return (
    <div className="section">
      <div className="container">
        <SectionHead
          eyebrow="Locations"
          title="Where your server lives"
          sub="Locations are published only when a real node is configured for them. If a region is not listed, it is not available yet."
        />
        {q.loading ? <Loading label="Loading locations…" /> : null}
        {!q.loading && locations.length === 0 ? (
          <Empty title="No locations published">The owner adds locations in the owner panel, together with the node that serves them.</Empty>
        ) : (
          <div className="grid grid-2">
            {locations.map((l) => {
              const here = plans.filter((p) => p.locationId === l.id);
              return (
                <Card key={l.id} hover>
                  <div className="row-between">
                    <div className="row" style={{ gap: '0.8rem' }}>
                      <span style={{ fontSize: '2rem' }}>{l.flag || '🌐'}</span>
                      <div>
                        <h3 style={{ margin: 0 }}>{l.name}</h3>
                        <span className="small muted">{[l.city, l.country].filter(Boolean).join(', ')}</span>
                      </div>
                    </div>
                    <Badge tone="info">{here.length} plan{here.length === 1 ? '' : 's'}</Badge>
                  </div>
                  <p className="small mt-2" style={{ marginBottom: '0.6rem' }}>
                    {l.region ? `Region: ${l.region}. ` : ''}Latency depends on your players' distance to this datacenter.
                  </p>
                  <div className="pill-row">
                    {here.slice(0, 4).map((p) => (
                      <Link key={p.id} to={`/order/${p.slug}`} className="chip">{p.name}</Link>
                    ))}
                    {here.length === 0 ? <span className="tiny muted">No plans assigned to this location yet.</span> : null}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export function FeaturesPage() {
  const { content, integrations } = useSite();
  const features = content.features || [];
  const why = content.whyChoose || [];
  const providers = integrations?.providers || [];
  const configured = providers.filter((p) => p.configured);

  return (
    <div className="section">
      <div className="container">
        <SectionHead
          eyebrow="Features"
          title="What the platform actually does"
          sub="Every capability below is backed by the backend. Where something needs an external provider, the site says so instead of pretending."
        />
        <div className="grid grid-3">
          {features.map((f) => (
            <Card key={f.title} hover className="feature">
              <span className="ico"><Icon name={f.icon} size={20} /></span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </Card>
          ))}
        </div>

        <div className="grid grid-2 mt-3">
          <Card>
            <h3>Control panel</h3>
            <p className="small">Game server actions are sent to the connected provider adapter and only reported as successful when the provider confirms them.</p>
            <ul className="plan-specs">
              <li><span>Power actions</span><span>Start · Stop · Restart</span></li>
              <li><span>Console</span><span>Provider-backed output</span></li>
              <li><span>File manager</span><span>Read, edit, delete</span></li>
              <li><span>Configuration</span><span>Editable per service</span></li>
              <li><span>Player info</span><span>From provider API</span></li>
              <li><span>Resource usage</span><span>Live node metrics</span></li>
            </ul>
          </Card>
          <Card>
            <h3>Provider integrations</h3>
            <p className="small">Nodes connect through adapters. Credentials are encrypted server-side and never sent to the browser.</p>
            {providers.length === 0 ? (
              <Alert tone="warning">No provider adapters reported. The owner configures nodes and providers in the owner panel.</Alert>
            ) : (
              <div className="stack" style={{ gap: '0.5rem' }}>
                {providers.map((p) => (
                  <div key={p.id || p.type} className="row-between" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.45rem' }}>
                    <span className="small"><b>{p.name || p.type}</b></span>
                    {p.configured ? <Badge tone="success" dot>Connected</Badge> : <Badge tone="neutral">Not configured</Badge>}
                  </div>
                ))}
              </div>
            )}
            {configured.length === 0 ? (
              <p className="tiny mt-2" style={{ marginBottom: 0 }}>
                Until a provider is connected, orders are provisioned manually by the owner after payment verification — statuses stay honest.
              </p>
            ) : null}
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
