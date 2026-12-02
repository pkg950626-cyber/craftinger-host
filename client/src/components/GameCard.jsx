import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { money } from '../api.js';
import { Icon } from '../ui.jsx';
import { gameArt, gameArtFallback } from '../games.js';
import '../games.css';

/**
 * Premium marketplace card for one supported game.
 * Real publisher artwork is served locally from /games/art; if a file is missing
 * or fails to decode, the card swaps to the game's own SVG illustration rather
 * than showing a broken image.
 */
export function GameCard({ game, priority = false }) {
  const detailHref = `/games/${game.slug}`;
  const available = Boolean(game.available);
  const [broken, setBroken] = useState(false);

  const src = broken ? gameArtFallback(game.slug) : gameArt(game.slug);

  return (
    <article className="game-card">
      <div className="game-art-wrap">
        <img
          className="game-art"
          src={src}
          alt={`${game.name} server hosting`}
          width="616"
          height="353"
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          onError={() => {
            if (!broken) setBroken(true);
          }}
        />
      </div>

      <span className={`game-avail ${available ? '' : 'pending'}`}>
        <span className="dot" />
        {available ? 'Available now' : 'Awaiting plans'}
      </span>
      <span className="game-genre">{game.genre}</span>

      <div className="game-card-body">
        <h3>
          <Link to={detailHref} style={{ color: 'inherit', textDecoration: 'none' }}>{game.name}</Link>
        </h3>
        <p>{game.short}</p>

        <div className="game-facts">
          <span className="game-fact">{game.serverType}</span>
          <span className="game-fact">{game.slots}</span>
          {available ? (
            <span className="game-fact">{game.plans} plan{game.plans === 1 ? '' : 's'}</span>
          ) : null}
        </div>

        {available && game.minPrice != null ? (
          <div className="game-price">
            <b>{money(game.minPrice)}</b>
            <span>/ month</span>
          </div>
        ) : (
          <div className="game-price">
            <span>No plans published yet</span>
          </div>
        )}

        <div className="game-actions">
          {available ? (
            <Link className="btn btn-primary btn-sm" to={`${detailHref}#plans`}>
              <Icon name="cart" size={15} /> Order now
            </Link>
          ) : (
            <Link className="btn btn-soft btn-sm" to="/contact">
              <Icon name="ticket" size={15} /> Request this game
            </Link>
          )}
          <Link className="btn btn-ghost btn-sm" to={detailHref}>
            View details <Icon name="arrow" size={15} />
          </Link>
        </div>
      </div>
    </article>
  );
}

export default GameCard;
