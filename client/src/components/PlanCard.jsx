import React from 'react';
import { Link } from 'react-router-dom';
import { money, ram } from '../api.js';
import { Badge, Btn, Card, Icon } from '../ui.jsx';
import { gameArt } from '../games.js';
import '../games.css';

export function specLines(plan) {
  const lines = [];
  if (plan.ramMb) lines.push(['Memory', ram(plan.ramMb)]);
  if (plan.cpuCores) lines.push(['CPU', `${plan.cpuCores} vCore${plan.cpuCores > 1 ? 's' : ''}`]);
  if (plan.cpuDesc) lines.push(['Processor', plan.cpuDesc]);
  if (plan.storageGb) lines.push(['Storage', `${plan.storageGb} GB ${plan.storageType || 'NVMe'}`]);
  if (plan.playerSlots) lines.push(['Player slots', `${plan.playerSlots}`]);
  if (plan.bandwidthTb) lines.push(['Bandwidth', `${plan.bandwidthTb} TB`]);
  if (plan.networkSpeed) lines.push(['Network', plan.networkSpeed]);
  if (plan.ipv4Count) lines.push(['IPv4', `${plan.ipv4Count} address${plan.ipv4Count > 1 ? 'es' : ''}`]);
  if (plan.osOptions?.length) lines.push(['Operating systems', plan.osOptions.join(', ')]);
  if (plan.locationName) lines.push(['Location', plan.locationName]);
  return lines;
}

export default function PlanCard({ plan, currency = 'USD', showGame = false }) {
  const specs = specLines(plan).slice(0, 7);
  const soldOut = plan.available === false;
  const price = Number(plan.priceMonthly || 0);
  const discount = Number(plan.discountPercent || 0);

  return (
    <Card hover className={`plan-card ${plan.featured ? 'featured' : ''}`}>
      {plan.featured ? <span className="plan-flag">Popular</span> : null}
      <div>
        {showGame && plan.gameName ? <div className="eyebrow" style={{ marginBottom: '0.2rem' }}>{plan.gameName}</div> : null}
        <h3 className="plan-name">{plan.name}</h3>
        {plan.description ? <p className="small" style={{ margin: '0.3rem 0 0' }}>{plan.description}</p> : null}
      </div>

      <div>
        <div className="plan-price">
          <b>{money(price, currency)}</b>
          <span>/ month</span>
        </div>
        <div className="row tiny" style={{ gap: '0.4rem' }}>
          {plan.priceYearly ? <span className="muted">or {money(plan.priceYearly, currency)} / year</span> : null}
          {discount > 0 ? <Badge tone="success">{discount}% off</Badge> : null}
        </div>
      </div>

      <ul className="plan-specs">
        {specs.map(([k, v]) => (
          <li key={k}><span>{k}</span><span>{v}</span></li>
        ))}
      </ul>

      <div className="plan-foot">
        <div className="row tiny" style={{ gap: '0.4rem' }}>
          {soldOut ? (
            <Badge tone="danger" dot>Out of stock</Badge>
          ) : (
            <Badge tone="success" dot>Available</Badge>
          )}
          {plan.stock !== null && plan.stock !== undefined && !soldOut ? (
            <span className="muted">{plan.stock} in stock</span>
          ) : null}
        </div>
        <Btn
          to={soldOut ? undefined : `/order/${plan.slug}`}
          variant={plan.featured ? 'primary' : 'soft'}
          className="btn-block"
          iconRight="arrow"
          aria-disabled={soldOut}
          style={soldOut ? { pointerEvents: 'none', opacity: 0.5 } : undefined}
        >
          {soldOut ? 'Unavailable' : 'Configure & order'}
        </Btn>
      </div>
    </Card>
  );
}

export function GameTile({ game }) {
  return (
    <Card hover as={Link} to={`/games/${encodeURIComponent(game.slug)}`} className="game-tile" style={{ color: 'inherit' }}>
      <img
        className="game-thumb"
        src={gameArt(game.slug)}
        alt=""
        width="1200"
        height="750"
        loading="lazy"
        decoding="async"
      />
      <div>
        <h4>{game.name}</h4>
        <p>{game.plans} plan{game.plans === 1 ? '' : 's'} · from {money(game.minPrice)}</p>
      </div>
      <span className="spacer" />
      <Icon name="arrow" size={16} />
    </Card>
  );
}
