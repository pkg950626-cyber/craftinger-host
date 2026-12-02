import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useApi, Btn, Icon, SectionHead, Alert, Loading, Empty } from '../ui.jsx';
import { mergeGames, gameMeta, GENRES, gameArt } from '../games.js';
import { GameCard } from '../components/GameCard.jsx';
import PlanCard from '../components/PlanCard.jsx';
import { useSite } from '../site.jsx';
import '../games.css';

/** Full game library — a real marketplace view backed by live plans. */
export function GameLibrary() {
  const gamesQ = useApi('/public/games');
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState('All');

  const games = useMemo(() => mergeGames(gamesQ.data?.games || []), [gamesQ.data]);
  const available = games.filter((g) => g.available).length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return games.filter((g) => {
      if (genre !== 'All' && g.genre !== genre) return false;
      if (!q) return true;
      return `${g.name} ${g.short} ${g.genre} ${g.serverType}`.toLowerCase().includes(q);
    });
  }, [games, genre, query]);

  return (
    <div className="section">
      <div className="container">
        <SectionHead
          eyebrow="Game library"
          title="Choose your game. We handle the server."
          sub={`${games.length} supported titles · ${available} with plans you can order right now. Availability and pricing come straight from the live catalogue — nothing is simulated.`}
        />

        <div className="game-toolbar">
          <label className="game-search">
            <Icon name="filter" size={16} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search games, e.g. Minecraft, Rust, CS2…"
              aria-label="Search games"
            />
          </label>
          <div className="game-chips" role="group" aria-label="Filter by genre">
            {['All', ...GENRES].map((g) => (
              <button
                key={g}
                type="button"
                className={`game-chip ${genre === g ? 'active' : ''}`}
                onClick={() => setGenre(g)}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        {gamesQ.loading ? <Loading label="Loading the game library…" /> : null}
        {gamesQ.error ? <Alert tone="warning">Could not load the catalogue: {gamesQ.error}</Alert> : null}

        {!gamesQ.loading && filtered.length === 0 ? (
          <Empty title="No games match that search">
            <p className="muted">Try a different name or clear the filters.</p>
            <Btn variant="soft" onClick={() => { setQuery(''); setGenre('All'); }}>Clear filters</Btn>
          </Empty>
        ) : null}

        <div className="game-grid">
          {filtered.map((game, i) => (
            <GameCard key={game.slug} game={game} priority={i < 3} />
          ))}
        </div>

        <Alert tone="info" title="How availability works">
          A game is marked <b>Available now</b> only when the owner has published at least one active plan for it in the
          owner panel. Titles without plans stay listed so you can request them, but they never show an invented price.
        </Alert>
      </div>
    </div>
  );
}

/** One game: artwork, honest specs, and its real orderable plans. */
export function GameDetail() {
  const { slug } = useParams();
  const site = useSite();
  const currency = site?.currency || 'USD';
  const gamesQ = useApi('/public/games');
  const plansQ = useApi('/public/plans?category=game');

  const games = useMemo(() => mergeGames(gamesQ.data?.games || []), [gamesQ.data]);
  const game = games.find((g) => g.slug === slug) || gameMeta(slug);
  const plans = useMemo(
    () => (plansQ.data?.plans || []).filter((p) => p.gameSlug === slug && p.active !== false),
    [plansQ.data, slug],
  );

  if (!game) {
    if (gamesQ.loading) return <div className="section"><div className="container"><Loading label="Loading game…" /></div></div>;
    return (
      <div className="section">
        <div className="container text-center">
          <h1>Game not found</h1>
          <p className="muted">This title is not part of the current library.</p>
          <Btn to="/games" variant="primary">Browse all games</Btn>
        </div>
      </div>
    );
  }

  const others = games.filter((g) => g.slug !== game.slug).slice(0, 3);

  return (
    <div className="section">
      <div className="container">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: '1rem' }}>
          <Link to="/games" className="small muted" style={{ textDecoration: 'none' }}>
            <Icon name="arrow" size={14} style={{ transform: 'rotate(180deg)' }} /> Game library
          </Link>
          <Btn to="/pricing" variant="ghost" size="sm">All pricing</Btn>
        </div>

        <div className="game-hero">
          <img src={gameArt(game.slug)} alt={`${game.name} hosting artwork`} width="1200" height="750" fetchPriority="high" decoding="async" />
          <div className="game-hero-body">
            <h1>{game.name}</h1>
            <p>{game.short}</p>
          </div>
        </div>

        <div className="game-spec-grid">
          <div className="game-spec"><span>Server type</span><b>{game.serverType}</b></div>
          <div className="game-spec"><span>Player capacity</span><b>{game.slots}</b></div>
          <div className="game-spec"><span>Category</span><b>{game.genre}</b></div>
          <div className="game-spec">
            <span>Availability</span>
            <b>{plans.length ? `${plans.length} plan${plans.length === 1 ? '' : 's'} live` : 'Awaiting plans'}</b>
          </div>
        </div>

        <div className="grid-2" style={{ alignItems: 'start', gap: '1.6rem' }}>
          <div>
            <h2>About this server</h2>
            <p className="muted">{game.long || game.short}</p>
            <h3 className="mt-2">Included with every plan</h3>
            <ul className="feature-list">
              {(game.features || []).map((f) => (
                <li key={f}><Icon name="check" size={16} /> {f}</li>
              ))}
            </ul>
          </div>
          <div className="card" style={{ padding: '1.2rem' }}>
            <h3 style={{ marginTop: 0 }}>Need a hand choosing?</h3>
            <p className="small muted">
              Plans are sized by real memory and CPU limits. If you are unsure which fits your player count, send us the
              game and expected slots and we will recommend the smallest plan that works.
            </p>
            <div className="stack" style={{ gap: '0.5rem' }}>
              <Btn to="/support" variant="primary" icon="ticket">Open a ticket</Btn>
              <Btn to="/knowledge-base" variant="soft" icon="book">Knowledge base</Btn>
            </div>
          </div>
        </div>

        <div id="plans" className="mt-4">
          <SectionHead eyebrow="Plans" title={`${game.name} hosting plans`} sub="Every figure below is read from the live catalogue." />
          {plansQ.loading ? <Loading label="Loading plans…" /> : null}
          {!plansQ.loading && plans.length === 0 ? (
            <Alert tone="info" title="No plans published for this game yet">
              The owner has not published a plan for {game.name}. Request it and we will confirm whether it can be
              provisioned on the connected infrastructure — no price is shown until a real plan exists.
              <div className="mt-2"><Btn to="/contact" variant="primary" size="sm">Request this game</Btn></div>
            </Alert>
          ) : null}
          <div className="plan-grid">
            {plans.map((plan) => <PlanCard key={plan.id} plan={plan} currency={currency} />)}
          </div>
        </div>

        {others.length ? (
          <div className="mt-4">
            <SectionHead eyebrow="More titles" title="Other games we host" />
            <div className="game-grid">
              {others.map((g) => <GameCard key={g.slug} game={g} />)}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default GameLibrary;
