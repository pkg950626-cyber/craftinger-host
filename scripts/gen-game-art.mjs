// Generates one unique, locally hosted artwork file per supported game.
// Run: node scripts/gen-game-art.mjs
import { mkdirSync, writeFileSync } from 'node:fs';

const OUT = 'client/public/games';
const W = 1200;
const H = 750;

const cube = (cx, cy, s, top, left, right) => {
  const h = s * 0.9;
  return `<g>
    <polygon points="${cx},${cy - s / 2} ${cx + s},${cy} ${cx},${cy + s / 2} ${cx - s},${cy}" fill="${top}"/>
    <polygon points="${cx - s},${cy} ${cx},${cy + s / 2} ${cx},${cy + s / 2 + h} ${cx - s},${cy + h}" fill="${left}"/>
    <polygon points="${cx + s},${cy} ${cx},${cy + s / 2} ${cx},${cy + s / 2 + h} ${cx + s},${cy + h}" fill="${right}"/>
  </g>`;
};

const perspective = (line = '#ffffff') => {
  let g = `<g stroke="${line}" stroke-opacity="0.16" stroke-width="1">`;
  for (let i = 0; i < 9; i += 1) {
    const y = 470 + i * i * 4.6;
    g += `<line x1="0" y1="${y}" x2="${W}" y2="${y}"/>`;
  }
  for (let i = -8; i <= 8; i += 1) {
    g += `<line x1="${600 + i * 46}" y1="470" x2="${600 + i * 190}" y2="${H}"/>`;
  }
  return `${g}</g>`;
};

const frame = (c, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${c.label}">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0.28" y2="1"><stop offset="0" stop-color="${c.sky1}"/><stop offset="1" stop-color="${c.sky2}"/></linearGradient>
<radialGradient id="glow" cx="0.72" cy="0.22" r="0.68"><stop offset="0" stop-color="${c.accent}" stop-opacity="0.55"/><stop offset="1" stop-color="${c.accent}" stop-opacity="0"/></radialGradient>
<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.floor1}"/><stop offset="1" stop-color="${c.floor2}"/></linearGradient>
<linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05060d" stop-opacity="0"/><stop offset="1" stop-color="#05060d" stop-opacity="0.86"/></linearGradient>
<radialGradient id="vig" cx="0.5" cy="0.42" r="0.78"><stop offset="0.5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.5"/></radialGradient>
</defs>
<rect width="${W}" height="${H}" fill="url(#sky)"/>
<rect width="${W}" height="${H}" fill="url(#glow)"/>
<rect y="470" width="${W}" height="${H - 470}" fill="url(#floor)"/>
${perspective(c.line)}
${body}
<rect width="${W}" height="${H}" fill="url(#fade)"/>
<rect width="${W}" height="${H}" fill="url(#vig)"/>
</svg>`;

const art = {
  'minecraft-java': {
    label: 'Minecraft Java Edition world artwork',
    sky1: '#0f3b2e', sky2: '#06120f', accent: '#63d68a', floor1: '#123c2b', floor2: '#050c09', line: '#8ef0b0',
    body: `
      <g opacity="0.5" fill="#ffffff">
        <rect x="140" y="120" width="96" height="18" rx="2"/><rect x="120" y="150" width="140" height="18" rx="2"/>
        <rect x="860" y="96" width="120" height="16" rx="2"/><rect x="884" y="124" width="76" height="16" rx="2"/>
      </g>
      <ellipse cx="600" cy="520" rx="330" ry="46" fill="#000" opacity="0.35"/>
      ${cube(470, 420, 96, '#7ac74f', '#6b4423', '#8a5a2e')}
      ${cube(660, 420, 96, '#6fbf4a', '#5d3a1e', '#7d5028')}
      ${cube(565, 300, 96, '#86d75b', '#6b4423', '#8a5a2e')}
      ${cube(830, 470, 62, '#5fae43', '#4f3018', '#6d4522')}
      ${cube(340, 470, 62, '#5fae43', '#4f3018', '#6d4522')}
      <g fill="#a6e88a" opacity="0.85">
        <rect x="540" y="286" width="10" height="10"/><rect x="566" y="278" width="8" height="8"/><rect x="592" y="292" width="9" height="9"/>
      </g>`,
  },
  'minecraft-bedrock': {
    label: 'Minecraft Bedrock Edition nether portal artwork',
    sky1: '#241033', sky2: '#0a0512', accent: '#b072ff', floor1: '#1b0f2b', floor2: '#06040b', line: '#c9a2ff',
    body: `
      <ellipse cx="600" cy="470" rx="300" ry="60" fill="#7b3cff" opacity="0.25"/>
      <rect x="452" y="196" width="296" height="300" rx="8" fill="#12061f" stroke="#3a1f5c" stroke-width="14"/>
      <rect x="478" y="222" width="244" height="248" rx="4" fill="#8a3ffc" opacity="0.85"/>
      <rect x="478" y="222" width="244" height="248" rx="4" fill="url(#glow)"/>
      <g fill="#2a1740">
        <rect x="418" y="164" width="56" height="56" rx="3"/><rect x="726" y="164" width="56" height="56" rx="3"/>
        <rect x="418" y="470" width="56" height="56" rx="3"/><rect x="726" y="470" width="56" height="56" rx="3"/>
        <rect x="418" y="232" width="34" height="44" rx="3"/><rect x="748" y="232" width="34" height="44" rx="3"/>
        <rect x="418" y="386" width="34" height="44" rx="3"/><rect x="748" y="386" width="34" height="44" rx="3"/>
      </g>
      ${cube(330, 470, 54, '#3d2a55', '#241733', '#2f2044')}
      ${cube(880, 480, 54, '#3d2a55', '#241733', '#2f2044')}
      <g fill="#d9b8ff" opacity="0.8">
        <rect x="530" y="270" width="12" height="12"/><rect x="600" y="330" width="10" height="10"/><rect x="660" y="286" width="12" height="12"/><rect x="556" y="396" width="9" height="9"/>
      </g>`,
  },
  'counter-strike-1-6': {
    label: 'Counter-Strike 1.6 desert map artwork',
    sky1: '#4a3a24', sky2: '#150f0a', accent: '#e8b563', floor1: '#3a2c1a', floor2: '#0b0805', line: '#ffd79a',
    body: `
      <circle cx="900" cy="170" r="86" fill="#ffcf7a" opacity="0.35"/>
      <g fill="#c9a36a">
        <path d="M120 470V300a70 70 0 0 1 140 0v170h-44V300a26 26 0 0 0-52 0v170Z" opacity="0.85"/>
        <path d="M820 470V280a86 86 0 0 1 172 0v190h-40V280a46 46 0 0 0-92 0v190Z" opacity="0.7"/>
        <rect x="300" y="330" width="220" height="140" fill="#b98f55"/>
      </g>
      <g fill="#8d6a3d"><rect x="316" y="346" width="88" height="88"/><rect x="420" y="346" width="84" height="52"/></g>
      <g stroke="#ffe6b0" stroke-width="3" opacity="0.9">
        <line x1="640" y1="230" x2="640" y2="300"/><line x1="610" y1="265" x2="670" y2="265"/>
      </g>
      <circle cx="640" cy="265" r="26" fill="none" stroke="#ffe6b0" stroke-width="3" opacity="0.75"/>
      <g fill="#6f5330"><rect x="520" y="440" width="70" height="60"/><rect x="700" y="452" width="54" height="48"/></g>`,
  },
  'counter-strike-2': {
    label: 'Counter-Strike 2 smoke grenade artwork',
    sky1: '#16283f', sky2: '#080d16', accent: '#f59e42', floor1: '#152436', floor2: '#05080e', line: '#ffd0a0',
    body: `
      <g fill="#f59e42">
        <circle cx="760" cy="300" r="150" opacity="0.16"/><circle cx="700" cy="330" r="118" opacity="0.2"/>
        <circle cx="640" cy="290" r="92" opacity="0.24"/><circle cx="820" cy="360" r="86" opacity="0.22"/>
        <circle cx="560" cy="360" r="66" opacity="0.26"/>
      </g>
      <g fill="#7fb2ff" opacity="0.14">
        <circle cx="330" cy="250" r="120"/><circle cx="250" cy="330" r="90"/>
      </g>
      <g fill="#1c2c42">
        <rect x="90" y="380" width="260" height="90" rx="4"/><rect x="880" y="400" width="230" height="70" rx="4"/>
        <rect x="380" y="430" width="150" height="40" rx="3"/>
      </g>
      <g stroke="#ffffff" stroke-width="3" opacity="0.92">
        <line x1="600" y1="196" x2="600" y2="268"/><line x1="564" y1="232" x2="636" y2="232"/>
      </g>
      <circle cx="600" cy="232" r="30" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.8"/>`,
  },
  rust: {
    label: 'Rust survival wasteland artwork',
    sky1: '#4a2512', sky2: '#140a06', accent: '#ff7a2f', floor1: '#3a2213', floor2: '#0a0604', line: '#ffb27a',
    body: `
      <circle cx="840" cy="200" r="110" fill="#ff8a3d" opacity="0.4"/>
      <g fill="#2a1a10">
        <polygon points="120,470 210,250 300,470"/><polygon points="260,470 360,300 460,470"/>
        <rect x="700" y="300" width="40" height="170"/><rect x="760" y="340" width="26" height="130"/>
      </g>
      <g>
        <rect x="480" y="300" width="300" height="170" fill="#7a4a26"/>
        <g fill="#8f5a30">
          ${Array.from({ length: 15 }, (_, i) => `<rect x="${484 + i * 20}" y="300" width="9" height="170"/>`).join('')}
        </g>
        <rect x="470" y="286" width="320" height="18" fill="#5d3720"/>
      </g>
      <g fill="#c96a2e" opacity="0.7">
        <rect x="500" y="330" width="34" height="26"/><rect x="610" y="360" width="26" height="34"/><rect x="700" y="326" width="30" height="24"/>
      </g>
      <g fill="#2a1a10"><rect x="180" y="440" width="90" height="40"/><rect x="900" y="450" width="70" height="30"/></g>`,
  },
  ark: {
    label: 'ARK Survival Evolved dinosaur artwork',
    sky1: '#3d1c2c', sky2: '#120811', accent: '#ff6b8a', floor1: '#2c1626', floor2: '#08040a', line: '#ffb0c4',
    body: `
      <circle cx="820" cy="170" r="96" fill="#ff8fa3" opacity="0.3"/>
      <polygon points="930,470 1000,200 1070,470" fill="#221019" opacity="0.9"/>
      <g fill="#1b0d15">
        <path d="M180 470c40-90 90-140 170-150 60-8 120 14 150 54 14 18 22 40 34 52 10 10 34 14 48 8l14 36H180Z"/>
        <path d="M300 330l30-60 26 52-30 22Z"/>
        <path d="M470 372c40-18 84-10 108 18 12 14 18 34 14 48l-40 4c4-24-14-40-40-34Z"/>
      </g>
      <g stroke="#3a1f2c" stroke-width="12" stroke-linecap="round">
        <line x1="280" y1="430" x2="270" y2="480"/><line x1="360" y1="440" x2="356" y2="486"/>
        <line x1="470" y1="436" x2="486" y2="482"/>
      </g>
      <g fill="#122019">
        <rect x="150" y="380" width="16" height="110" rx="6"/>
        <path d="M158 380c-46-24-70-8-84 12 30-4 56 2 84 16Z"/>
        <path d="M158 380c44-26 72-12 88 8-30-2-58 6-88 20Z"/>
      </g>
      <ellipse cx="560" cy="500" rx="330" ry="40" fill="#000" opacity="0.35"/>`,
  },
  terraria: {
    label: 'Terraria pixel adventure artwork',
    sky1: '#123a5c', sky2: '#061420', accent: '#59d6ff', floor1: '#173d2a', floor2: '#050d09', line: '#9be9ff',
    body: `
      <rect x="880" y="120" width="90" height="90" fill="#ffe08a" opacity="0.55"/>
      <g fill="#2f6b3a">
        <rect x="520" y="250" width="34" height="220"/>
        <rect x="470" y="210" width="134" height="60" rx="6"/>
        <rect x="452" y="262" width="172" height="42" rx="6"/>
        <rect x="496" y="180" width="82" height="38" rx="6"/>
      </g>
      <g fill="#3f8b4b">
        <rect x="470" y="330" width="44" height="30"/><rect x="556" y="352" width="40" height="28"/>
      </g>
      <g fill="#4a3a2a">
        <rect x="120" y="470" width="960" height="60"/>
      </g>
      <g fill="#4f9c52">
        <rect x="120" y="452" width="960" height="22"/>
        ${Array.from({ length: 16 }, (_, i) => `<rect x="${140 + i * 58}" y="436" width="10" height="18"/>`).join('')}
      </g>
      <g fill="#3a4a6a" opacity="0.95">
        <rect x="180" y="230" width="150" height="30" rx="4"/>
        <rect x="210" y="262" width="90" height="18" fill="#5b7bb0"/>
      </g>
      <g fill="#9be9ff" opacity="0.7">
        <rect x="240" y="200" width="8" height="8"/><rect x="300" y="176" width="6" height="6"/><rect x="700" y="150" width="7" height="7"/>
      </g>`,
  },
  valheim: {
    label: 'Valheim viking longship artwork',
    sky1: '#0f2a3d', sky2: '#05101a', accent: '#5ff0c8', floor1: '#0d2a33', floor2: '#040b0e', line: '#a6ffe8',
    body: `
      <g opacity="0.4" stroke="#5ff0c8" stroke-width="26" fill="none" stroke-linecap="round">
        <path d="M60 150c220 60 420-60 640-10s340 40 460-10"/>
        <path d="M40 220c240 70 430-40 660 0s320 30 470-20"/>
      </g>
      <g fill="#0b1a22">
        <polygon points="60,470 220,250 380,470"/><polygon points="300,470 470,300 640,470"/>
        <polygon points="600,470 760,270 920,470"/><polygon points="860,470 1000,320 1140,470"/>
      </g>
      <g>
        <path d="M300 470c60 40 320 40 380 0l-24 22c-70 26-262 26-332 0Z" fill="#3a2a1c"/>
        <rect x="480" y="300" width="14" height="170" fill="#4a3624"/>
        <path d="M494 306h96l-20 96h-76Z" fill="#c9b28a" opacity="0.9"/>
        <path d="M420 470c-30-10-56-26-70-44 30 8 60 10 88 6Z" fill="#3a2a1c"/>
      </g>
      <g stroke="#7a5c3a" stroke-width="8"><line x1="360" y1="466" x2="330" y2="486"/><line x1="640" y1="466" x2="670" y2="486"/></g>`,
  },
  palworld: {
    label: 'Palworld creature survival artwork',
    sky1: '#143a34', sky2: '#06140f', accent: '#7cf59a', floor1: '#123027', floor2: '#040b08', line: '#b6ffd0',
    body: `
      <g fill="#0c241d" opacity="0.95">
        <polygon points="60,470 130,300 200,470"/><polygon points="170,470 250,250 330,470"/>
        <polygon points="900,470 980,280 1060,470"/><polygon points="1010,470 1090,320 1170,470"/>
      </g>
      <ellipse cx="600" cy="500" rx="300" ry="36" fill="#000" opacity="0.4"/>
      <g fill="#8ef0a8">
        <ellipse cx="560" cy="400" rx="120" ry="104"/>
        <ellipse cx="470" cy="300" rx="34" ry="52" transform="rotate(-18 470 300)"/>
        <ellipse cx="650" cy="300" rx="34" ry="52" transform="rotate(18 650 300)"/>
      </g>
      <g fill="#123027">
        <circle cx="520" cy="382" r="16"/><circle cx="606" cy="382" r="16"/>
        <path d="M556 430c18 0 30 10 30 10s-14 12-32 12-30-12-30-12 14-10 32-10Z"/>
      </g>
      <g>
        <circle cx="850" cy="300" r="58" fill="#0d1f1a" stroke="#7cf59a" stroke-width="6"/>
        <path d="M792 300h116" stroke="#7cf59a" stroke-width="6"/>
        <circle cx="850" cy="300" r="20" fill="#7cf59a" opacity="0.8"/>
      </g>`,
  },
  'team-fortress-2': {
    label: 'Team Fortress 2 team battle artwork',
    sky1: '#2b2f38', sky2: '#0b0d11', accent: '#ff9f5a', floor1: '#242832', floor2: '#06070a', line: '#ffd0b0',
    body: `
      <path d="M0 470 600 180v290Z" fill="#b4462f" opacity="0.75"/>
      <path d="M1200 470 600 180v290Z" fill="#3f6bb5" opacity="0.75"/>
      <g fill="#1a1d24">
        <rect x="120" y="380" width="240" height="90" rx="6"/>
        <rect x="840" y="380" width="240" height="90" rx="6"/>
        <rect x="480" y="410" width="240" height="60" rx="6"/>
      </g>
      <g>
        <path d="M300 300c0-30 26-52 58-52s58 22 58 52v18h-116Z" fill="#d9583c"/>
        <rect x="336" y="316" width="44" height="34" fill="#a8402a"/>
        <path d="M840 300c0-30 26-52 58-52s58 22 58 52v18H840Z" fill="#4f7fd1"/>
        <rect x="876" y="316" width="44" height="34" fill="#39609f"/>
      </g>
      <g fill="none" stroke="#ffd0b0" stroke-width="8" opacity="0.55">
        <circle cx="600" cy="300" r="46"/><circle cx="600" cy="300" r="16"/>
        ${Array.from({ length: 8 }, (_, i) => {
          const a = (i * Math.PI) / 4;
          return `<line x1="${600 + Math.cos(a) * 56}" y1="${300 + Math.sin(a) * 56}" x2="${600 + Math.cos(a) * 74}" y2="${300 + Math.sin(a) * 74}"/>`;
        }).join('')}
      </g>`,
  },
  'garrys-mod': {
    label: 'Garrys Mod sandbox physics artwork',
    sky1: '#2a1a3d', sky2: '#0a0612', accent: '#9d7bff', floor1: '#221436', floor2: '#06040b', line: '#c9b0ff',
    body: `
      <g opacity="0.5">
        <circle cx="300" cy="280" r="150" fill="#ff8a3d" opacity="0.25"/>
        <circle cx="900" cy="300" r="150" fill="#4f9dff" opacity="0.25"/>
      </g>
      ${cube(330, 330, 80, '#b78cff', '#6a4bb0', '#8b64d8')}
      ${cube(880, 300, 70, '#7fb2ff', '#3f63a8', '#5b86cc')}
      ${cube(600, 400, 96, '#ffb87a', '#a86a3a', '#d08a52')}
      ${cube(760, 470, 54, '#9d7bff', '#5b3fa0', '#7c5ac4')}
      <g stroke="#ffffff" stroke-opacity="0.35" stroke-width="3" stroke-dasharray="10 12" fill="none">
        <path d="M410 330c70-40 170-30 240 20"/>
        <path d="M700 470c60 10 100-20 130-70"/>
      </g>
      <g fill="#ffffff" opacity="0.5">
        <rect x="150" y="150" width="10" height="10"/><rect x="1010" y="180" width="8" height="8"/><rect x="540" y="140" width="7" height="7"/>
      </g>`,
  },
};

mkdirSync(OUT, { recursive: true });
for (const [slug, config] of Object.entries(art)) {
  writeFileSync(`${OUT}/${slug}.svg`, frame(config, config.body).trim() + '\n');
}
console.log(`wrote ${Object.keys(art).length} game artworks to ${OUT}`);
