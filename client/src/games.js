// Supported game catalogue metadata.
//
// `slug` must match `plans.game_slug` in the database. Availability and pricing
// always come from the API (real plans); nothing here invents stock or prices.
export const GAMES = [
  {
    slug: 'minecraft-java',
    name: 'Minecraft Java Edition',
    short: 'Modded survival, Paper, Fabric and Forge — the classic block sandbox.',
    long: 'Run vanilla survival, Paper, Purpur, Fabric or Forge on Java Edition with per-plan memory headroom, plugin support and a full console. Java servers are the most flexible way to host a private world or a public community.',
    genre: 'Sandbox',
    serverType: 'Java Edition server',
    slots: '2–200 players',
    features: ['Paper / Fabric / Forge', 'Plugin & mod support', 'World backups', 'Live console'],
    popular: true,
  },
  {
    slug: 'minecraft-bedrock',
    name: 'Minecraft Bedrock Edition',
    short: 'Cross-play worlds for mobile, console and Windows players.',
    long: 'Bedrock servers let phone, console and Windows players join the same world. Plans include the Bedrock dedicated server software, allowlist management and console access, so cross-play works without a local machine running.',
    genre: 'Sandbox',
    serverType: 'Bedrock dedicated server',
    slots: '2–100 players',
    features: ['Cross-play ready', 'Allowlist & permissions', 'Add-on support', 'Live console'],
    popular: true,
  },
  {
    slug: 'counter-strike-1-6',
    name: 'Counter-Strike 1.6',
    short: 'The original tactical shooter, on a lightweight GoldSrc server.',
    long: 'GoldSrc is famously light, so a small plan comfortably runs a full public server. Host de_dust2, awp maps or a custom map cycle with admin plugins, low latency and plenty of room for spectators.',
    genre: 'Shooter',
    serverType: 'GoldSrc dedicated server',
    slots: '10–32 players',
    features: ['AMX Mod X ready', 'Custom map cycles', 'Low CPU footprint', 'Live console'],
    popular: true,
  },
  {
    slug: 'counter-strike-2',
    name: 'Counter-Strike 2',
    short: 'Source 2 competitive and casual servers with modern tick rates.',
    long: 'CS2 runs on Source 2 and needs more CPU per slot than 1.6. Plans are sized for competitive 5v5, retake or casual lobbies, with the console and configuration access needed for practice configs and custom rules.',
    genre: 'Shooter',
    serverType: 'Source 2 dedicated server',
    slots: '10–24 players',
    features: ['Competitive & casual', 'Practice configs', 'SourceMod ready', 'Live console'],
    popular: true,
  },
  {
    slug: 'rust',
    name: 'Rust',
    short: 'High-population survival with wipe scheduling and Oxide support.',
    long: 'Rust is memory hungry and wipes on a schedule. Plans include enough RAM for the default map plus plugins, with wipe handling and console access so you can run a monthly or weekly community server.',
    genre: 'Survival',
    serverType: 'Rust dedicated server',
    slots: '25–200 players',
    features: ['Oxide / uMod support', 'Wipe scheduling', 'Custom map seeds', 'Live console'],
    popular: true,
  },
  {
    slug: 'ark',
    name: 'ARK: Survival Evolved',
    short: 'Cluster-ready dinosaur survival with mod and map support.',
    long: 'ARK servers are heavy: each map needs several gigabytes of RAM, and clusters need transfers between them. Plans are quoted honestly against real memory, with mod auto-download and console access for admin commands.',
    genre: 'Survival',
    serverType: 'UE dedicated server',
    slots: '10–70 players',
    features: ['Cluster transfers', 'Mod auto-download', 'Map rotation', 'Live console'],
    popular: true,
  },
  {
    slug: 'terraria',
    name: 'Terraria',
    short: 'Lightweight 2D adventure worlds with tModLoader support.',
    long: 'Terraria is one of the lightest game servers you can host, which makes it ideal on a small plan. Run vanilla worlds or tModLoader with mods, invite friends and keep world backups automatically.',
    genre: 'Adventure',
    serverType: 'Terraria / tModLoader server',
    slots: '2–16 players',
    features: ['tModLoader support', 'World backups', 'Password protection', 'Live console'],
    popular: false,
  },
  {
    slug: 'valheim',
    name: 'Valheim',
    short: 'Viking co-op survival with BepInEx mod support.',
    long: 'Valheim dedicated servers are small but sensitive to world size and mod count. Plans include BepInEx support for popular modpacks, crossplay toggles and console access for admin commands.',
    genre: 'Survival',
    serverType: 'Valheim dedicated server',
    slots: '2–10 players',
    features: ['BepInEx mods', 'Crossplay toggle', 'World backups', 'Live console'],
    popular: false,
  },
  {
    slug: 'palworld',
    name: 'Palworld',
    short: 'Dedicated co-op creature survival with 32-player support.',
    long: 'Palworld dedicated servers need a solid chunk of memory for a stable 32-player world. Plans are sized against real usage, with configuration access for rates, passwords and community settings.',
    genre: 'Survival',
    serverType: 'Palworld dedicated server',
    slots: '4–32 players',
    features: ['Rate configuration', 'Password protection', 'Auto backups', 'Live console'],
    popular: false,
  },
  {
    slug: 'team-fortress-2',
    name: 'Team Fortress 2',
    short: 'Class-based Source shooter with MvM and custom map support.',
    long: 'TF2 remains a light Source server to run. Host casual rotations, competitive configs or MvM missions, with SourceMod support and the console access needed for plugin management.',
    genre: 'Shooter',
    serverType: 'Source dedicated server',
    slots: '12–32 players',
    features: ['SourceMod ready', 'MvM missions', 'Custom maps', 'Live console'],
    popular: false,
  },
  {
    slug: 'garrys-mod',
    name: "Garry's Mod",
    short: 'Sandbox physics and TTT with Workshop addon support.',
    long: 'Garry\'s Mod servers are defined by their addons. Plans include Workshop collection support, FastDL-friendly configuration and console access, so sandbox, TTT, DarkRP or prop hunt run without hitch.',
    genre: 'Sandbox',
    serverType: 'Source dedicated server',
    slots: '8–64 players',
    features: ['Workshop collections', 'TTT / DarkRP', 'Addon management', 'Live console'],
    popular: false,
  },
];

export const GENRES = [...new Set(GAMES.map((g) => g.genre))];

const BY_SLUG = new Map(GAMES.map((g) => [g.slug, g]));

export function gameMeta(slug) {
  return BY_SLUG.get(String(slug || '')) || null;
}

/**
 * Artwork per supported game.
 *
 * Steam games use the publisher's official capsule artwork, downloaded once into
 * client/public/games/art by scripts/fetch-game-art.mjs and served locally (no
 * hotlinking, no broken third-party URLs). Games without official artwork yet
 * fall back to the unique local SVG illustration in client/public/games.
 */
const ART_EXT = {
  'counter-strike-1-6': 'jpg',
  'counter-strike-2': 'jpg',
  rust: 'jpg',
  ark: 'jpg',
  terraria: 'jpg',
  valheim: 'jpg',
  palworld: 'jpg',
  'team-fortress-2': 'jpg',
  'garrys-mod': 'jpg',
};

/** Primary artwork URL for a game slug. */
export function gameArt(slug) {
  const ext = ART_EXT[slug];
  return ext ? `/games/art/${slug}.${ext}` : `/games/${slug}.svg`;
}

/** Fallback used when the primary artwork cannot be decoded or fetched. */
export function gameArtFallback(slug) {
  return `/games/${slug}.svg`;
}

/**
 * Merge catalogue metadata with live API rows so cards show real plan counts
 * and real "from" prices. Games without plans stay visible but marked as
 * awaiting plans instead of advertising a fake price.
 */
export function mergeGames(apiGames = []) {
  const live = new Map((apiGames || []).map((g) => [g.slug, g]));
  const known = GAMES.map((meta) => {
    const row = live.get(meta.slug);
    return {
      ...meta,
      plans: row?.plans || 0,
      minPrice: row?.minPrice ?? null,
      maxRam: row?.maxRam ?? null,
      available: Boolean(row?.plans),
    };
  });
  // Surface any game slug that exists in the database but is not in our metadata.
  for (const [slug, row] of live) {
    if (BY_SLUG.has(slug)) continue;
    known.push({
      slug,
      name: row.name || slug,
      short: 'Custom game plan managed by the owner.',
      long: 'This game was added from the owner panel and is available to order.',
      genre: 'Other',
      serverType: 'Dedicated game server',
      slots: 'Configurable',
      features: ['Managed by owner', 'Live console', 'Backups'],
      popular: false,
      plans: row.plans || 0,
      minPrice: row.minPrice ?? null,
      maxRam: row.maxRam ?? null,
      available: Boolean(row.plans),
    });
  }
  return known.sort((a, b) => Number(b.available) - Number(a.available) || Number(b.popular) - Number(a.popular) || a.name.localeCompare(b.name));
}
