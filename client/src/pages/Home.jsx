import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useSite } from '../site.jsx';
import { money } from '../api.js';
import { useApi, Card, Btn, Icon, SectionHead, Badge, Empty } from '../ui.jsx';
import PlanCard from '../components/PlanCard.jsx';
import { GameCard } from '../components/GameCard.jsx';
import { mergeGames } from '../games.js';

const FALLBACK_WHY = [
  { icon: 'bolt', title: 'Hardware that keeps up', text: 'High clock-speed CPUs and NVMe storage so ticks stay stable when your world fills up.' },
  { icon: 'shield', title: 'Protected by default', text: 'Network-level DDoS filtering included in the plan price.' },
  { icon: 'sliders', title: 'Real control', text: 'Start, stop, restart, edit configuration and manage files from your dashboard.' },
  { icon: 'headset', title: 'Support that answers', text: 'Open a ticket and talk to a real person; replies land in your dashboard.' },
];

function ConsoleMock({ stats }) {
  return (
    <div className="hero-panel">
      <div className="console-mock">
        <div className="console-bar">
          <span /><span /><span />
          <span className="console-title">craftinger — game node</span>
        </div>
        <div className="console-body">
          <div><span className="ok">[ok]</span> node handshake verified</div>
          <div><span className="cmd">$</span> craftinger service status</div>
          <div>world&nbsp;&nbsp;&nbsp; minecraft-java · 1.21</div>
          <div>region&nbsp;&nbsp; {stats.locations ? `${stats.locations} locations available` : 'select at checkout'}</div>
          <div>memory&nbsp;&nbsp; 6 GB · nvme 40 GB</div>
          <div><span className="ok">[ok]</span> file manager ready</div>
          <div><span className="warn">[i]</span> live status shown after a provider is connected</div>
        </div>
      </div>
      <div className="hero-orbit">
        <div className="mini-stat"><b>{stats.games ?? 0}</b><span>Game titles</span></div>
        <div className="mini-stat"><b>{stats.plans ?? 0}</b><span>Active plans</span></div>
      </div>
    </div>
  );
}

function ServerStack() {
  return (
    <div className="server-3d" aria-hidden="true">
      <div className="server-ring" />
      <div className="server-stack">
        <div className="server-tile tile-1"><span className="led" /><b>Game</b><i>NVMe</i></div>
        <div className="server-tile tile-2"><span className="led" /><b>VPS</b><i>NVMe</i></div>
        <div className="server-tile tile-3"><span className="led" /><b>Dedi</b><i>Bare metal</i></div>
      </div>
      <div className="server-glow" />
    </div>
  );
}

export default function Home() {
  const { content, currency, stats, general } = useSite();
  const plansQ = useApi('/public/plans');
  const gamesQ = useApi('/public/games');
  const locationsQ = useApi('/public/locations');
  const faqsQ = useApi('/public/faqs');
  const reviewsQ = useApi('/public/testimonials');

  const plans = plansQ.data?.plans || [];
  const games = gamesQ.data?.games || [];
  const locations = locationsQ.data?.locations || [];
  const faqs = faqsQ.data?.faqs || [];
  const reviews = reviewsQ.data?.testimonials || [];

  const byCategory = useMemo(() => {
    const pick = (cat) => plans.filter((p) => p.category === cat).slice(0, 3);
    return { game: pick('game'), vps: pick('vps'), dedicated: pick('dedicated') };
  }, [plans]);

  const sections = content.sections || {};
  const show = (key) => sections[key] !== false;
  const why = content.whyChoose?.length ? content.whyChoose : FALLBACK_WHY;
  const features = content.features || [];
  const statLabels = content.statLabels || {};

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div className="fade-up">
            {content.heroBadge ? <span className="hero-badge"><span className="dot" style={{ color: 'var(--success)' }} />{content.heroBadge}</span> : null}
            <h1>{content.heroTitle || 'Game servers that never hold you back.'}</h1>
            <p className="hero-sub">{content.heroSubtitle}</p>
            <div className="hero-cta">
              <Btn to={content.heroPrimaryCta?.href || '/register'} variant="primary" size="lg" iconRight="arrow">
                {content.heroPrimaryCta?.label || 'Get Started'}
              </Btn>
              <Btn to={content.heroSecondaryCta?.href || '/game-hosting'} variant="ghost" size="lg" icon="gamepad">
                {content.heroSecondaryCta?.label || 'Explore Hosting'}
              </Btn>
            </div>
            {content.heroHighlights?.length ? (
              <ul className="hero-highlights">
                {content.heroHighlights.map((h) => (
                  <li key={h}><Icon name="check" size={15} style={{ color: 'var(--success)', flex: 'none', marginTop: 3 }} />{h}</li>
                ))}
              </ul>
            ) : null}
          </div>
          <div className="hero-visual">
            <ServerStack />
            <ConsoleMock stats={stats} />
          </div>
        </div>
      </section>

      {show('stats') ? (
        <section className="section-sm">
          <div className="container">
            <div className="stat-strip">
              <div className="stat"><b>{stats.locations ?? locations.length}</b><span>{statLabels.locations || 'Server locations'}</span></div>
              <div className="stat"><b>{stats.plans ?? plans.length}</b><span>{statLabels.plans || 'Active plans'}</span></div>
              <div className="stat"><b>{stats.games ?? games.length}</b><span>{statLabels.games || 'Game titles'}</span></div>
              <div className="stat"><b>{general.supportHours || '24/7'}</b><span>{statLabels.channels || 'Support'}</span></div>
            </div>
          </div>
        </section>
      ) : null}

      {show('games') ? (
        <section className="section" id="games">
          <div className="container">
            <div className="row-between">
              <SectionHead eyebrow="Game hosting" title="Pick your world" sub="Minecraft, CS2, Rust, ARK and more — with the memory, CPU threads and slots your community needs." />
              <Btn to="/game-hosting" variant="ghost" iconRight="arrow">All game plans</Btn>
            </div>
            {gamesQ.loading ? <div className="loading-block"><span className="spinner" />Loading games…</div> : null}
            {!gamesQ.loading && games.length === 0 ? (
              <Empty title="No game plans published yet">The owner can add game hosting plans from the owner panel.</Empty>
            ) : (
              <>
                <div className="game-grid">
                  {mergeGames(games).slice(0, 6).map((g, i) => <GameCard key={g.slug} game={g} priority={i < 3} />)}
                </div>
                {byCategory.game.length ? (
                  <div className="plan-grid mt-3">
                    {byCategory.game.map((p) => <PlanCard key={p.id} plan={p} currency={currency} showGame />)}
                  </div>
                ) : null}
              </>
            )}
          </div>
        </section>
      ) : null}

      {show('vps') ? (
        <section className="section" id="vps">
          <div className="container">
            <div className="row-between">
              <SectionHead eyebrow="VPS hosting" title="NVMe virtual servers" sub="Configurable CPU, memory, storage and bandwidth with Ubuntu 24.04 and other operating systems." />
              <Btn to="/vps-hosting" variant="ghost" iconRight="arrow">Compare VPS</Btn>
            </div>
            {byCategory.vps.length === 0 ? (
              <Empty title="No VPS plans published yet">VPS plans appear here as soon as the owner adds them.</Empty>
            ) : (
              <div className="plan-grid">
                {byCategory.vps.map((p) => <PlanCard key={p.id} plan={p} currency={currency} />)}
              </div>
            )}
          </div>
        </section>
      ) : null}

      {show('dedicated') ? (
        <section className="section" id="dedicated">
          <div className="container">
            <div className="row-between">
              <SectionHead eyebrow="Dedicated servers" title="The whole machine" sub="Bare-metal performance with published processors, memory and network ports." />
              <Btn to="/dedicated-servers" variant="ghost" iconRight="arrow">All dedicated</Btn>
            </div>
            {byCategory.dedicated.length === 0 ? (
              <Empty title="No dedicated servers published yet">Dedicated listings appear when the owner adds them.</Empty>
            ) : (
              <div className="plan-grid">
                {byCategory.dedicated.map((p) => <PlanCard key={p.id} plan={p} currency={currency} />)}
              </div>
            )}
          </div>
        </section>
      ) : null}

      {show('locations') && locations.length ? (
        <section className="section" id="locations">
          <div className="container">
            <SectionHead center eyebrow="Network" title="Choose a region close to your players" sub="Latency matters. Every location below is backed by a real, configured node." />
            <div className="grid grid-3">
              {locations.map((l) => (
                <Card key={l.id} className="location-card">
                  <span className="flag">{l.flag || '🌐'}</span>
                  <div>
                    <b>{l.name}</b>
                    <span>{[l.city, l.country].filter(Boolean).join(', ')}{l.region ? ` · ${l.region}` : ''}</span>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {show('features') && features.length ? (
        <section className="section" id="features">
          <div className="container">
            <SectionHead center eyebrow="Platform" title="Everything included, nothing invented" sub="Real specifications, honest availability and controls that confirm with the backend before they report success." />
            <div className="grid grid-3">
              {features.map((f) => (
                <Card key={f.title} hover className="feature">
                  <span className="ico"><Icon name={f.icon} size={20} /></span>
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                </Card>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {show('whyChoose') ? (
        <section className="section">
          <div className="container split">
            <div>
              <SectionHead eyebrow="Why CRAFTINGER" title="Built for people who run real servers" sub={content.aboutBody} />
              <div className="grid grid-2">
                {why.map((w) => (
                  <div key={w.title} className="feature">
                    <span className="ico"><Icon name={w.icon} size={20} /></span>
                    <h3>{w.title}</h3>
                    <p>{w.text}</p>
                  </div>
                ))}
              </div>
            </div>
            <Card className="card-pad-lg">
              <h3>Talk to a human</h3>
              <p className="small">Every order, payment review and provisioning step is tracked in your dashboard — and support replies come from the same place.</p>
              <div className="stack mt-2">
                <Btn to="/support" variant="primary" icon="ticket">Open support</Btn>
                <Btn to="/knowledge-base" variant="ghost" icon="book">Knowledge base</Btn>
                <Btn to="/contact" variant="ghost" icon="mail">Contact sales</Btn>
              </div>
              <div className="mt-3 row tiny">
                <Badge tone="success" dot>Secure sessions</Badge>
                <Badge tone="info">Verified payments</Badge>
              </div>
            </Card>
          </div>
        </section>
      ) : null}

      {show('testimonials') && reviews.length > 0 ? (
        <section className="section">
          <div className="container">
            <SectionHead center eyebrow="Customers" title="What our clients say" sub="Only reviews approved by the owner are published here." />
            <div className="grid grid-3">
              {reviews.slice(0, 6).map((r) => (
                <Card key={r.id} className="quote-card">
                  <div className="stars">{'★'.repeat(Math.max(0, Math.min(5, r.rating || 5)))}</div>
                  <blockquote>“{r.quote}”</blockquote>
                  <div className="who">{r.name}{r.role ? ` · ${r.role}` : ''}</div>
                </Card>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {show('faq') && faqs.length ? (
        <section className="section" id="faq">
          <div className="container-narrow">
            <SectionHead center eyebrow="FAQ" title="Frequently asked questions" />
            {faqs.map((f) => (
              <details key={f.id} className="faq-item">
                <summary>{f.question}</summary>
                <p>{f.answer}</p>
              </details>
            ))}
            <div className="text-center mt-3">
              <Btn to="/knowledge-base" variant="ghost" icon="book">Browse the knowledge base</Btn>
            </div>
          </div>
        </section>
      ) : null}

      {show('cta') ? (
        <section className="section-sm">
          <div className="container">
            <div className="cta-band">
              <h2>{content.ctaTitle || 'Ready to launch your server?'}</h2>
              <p style={{ maxWidth: '52ch', margin: '0 auto 1.5rem' }}>{content.ctaText || 'Pick a plan, submit your payment and track the order in your dashboard.'}</p>
              <div className="row" style={{ justifyContent: 'center' }}>
                <Btn to="/pricing" variant="primary" size="lg" iconRight="arrow">See all pricing</Btn>
                <Btn to="/register" variant="ghost" size="lg">Create an account</Btn>
              </div>
              <p className="tiny mt-3" style={{ margin: 0 }}>
                Prices shown in {currency}. Yearly billing available on every plan · <Link to="/refund-policy">Refund policy</Link>
              </p>
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
