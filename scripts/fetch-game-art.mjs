/**
 * Fetch official game artwork for the CRAFTINGER game library.
 *
 * Why a script: each supported game gets its own real key art, stored locally
 * under client/public/games/art so cards never hotlink a third-party CDN and
 * never break. Artwork remains the property of the respective publishers and is
 * used here to identify the games the platform hosts; the owner can replace any
 * file in client/public/games/art without touching code.
 *
 * Run: node scripts/fetch-game-art.mjs
 * Then: see scripts/optimize-game-art.sh for resizing.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const OUT = 'client/public/games/art';

// Steam app ids for the official capsule artwork.
const STEAM = {
  'counter-strike-1-6': 10,
  'counter-strike-2': 730,
  rust: 252490,
  ark: 346110,
  terraria: 105600,
  valheim: 892970,
  palworld: 1623730,
  'team-fortress-2': 440,
  'garrys-mod': 4000,
};

const STEAM_SIZES = ['capsule_616x353.jpg', 'header.jpg'];

// Minecraft has no Steam page: use the English Wikipedia cover artwork
// (non-free, used for identification) via the pageimages API.
const WIKI = {
  'minecraft-java': 'Minecraft',
  'minecraft-bedrock': 'Minecraft',
};

async function grab(url) {
  const res = await fetch(url, {
    headers: { 'user-agent': 'CraftingerArtworkFetcher/1.0 (+hosting catalogue)' },
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) return null;
  const type = res.headers.get('content-type') || '';
  if (!/image\//.test(type)) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 6000) return null;
  return buf;
}

async function steamArt(appId) {
  for (const size of STEAM_SIZES) {
    const buf = await grab(`https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/${size}`);
    if (buf) return buf;
  }
  return null;
}

async function wikiArt(page) {
  const api = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(page)}&prop=pageimages&piprop=original&format=json&origin=*`;
  const res = await fetch(api, { headers: { 'user-agent': 'CraftingerArtworkFetcher/1.0' }, signal: AbortSignal.timeout(25000) });
  if (!res.ok) return null;
  const json = await res.json();
  const pages = Object.values(json?.query?.pages || {});
  const src = pages[0]?.original?.source;
  return src ? grab(src) : null;
}

await mkdir(OUT, { recursive: true });

for (const [slug, appId] of Object.entries(STEAM)) {
  const buf = await steamArt(appId);
  if (!buf) {
    console.warn(`skip ${slug}: no artwork available`);
    continue;
  }
  await writeFile(join(OUT, `${slug}.jpg`), buf);
  console.log(`saved ${slug}.jpg (${Math.round(buf.length / 1024)} kB)`);
}

for (const [slug, page] of Object.entries(WIKI)) {
  const buf = await wikiArt(page);
  if (!buf) {
    console.warn(`skip ${slug}: no artwork available`);
    continue;
  }
  await writeFile(join(OUT, `${slug}.jpg`), buf);
  console.log(`saved ${slug}.jpg (${Math.round(buf.length / 1024)} kB)`);
}
