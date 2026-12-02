import db, { getSetting, setSetting } from './db.js';
import { defaultRoleDefinitions } from './lib/permissions.js';
import { hashPassword } from './lib/crypto.js';
import { DEFAULT_SETTINGS, THEME_PRESETS, defaultAppearance } from './lib/theme.js';

const OWNER_EMAILS = ['pkg950626@gmail.com', 'sudais7881@gmail.com'];

const LOCATIONS = [
  { name: 'Frankfurt', city: 'Frankfurt', country: 'Germany', region: 'EU', flag: 'DE', sort_order: 1 },
  { name: 'London', city: 'London', country: 'United Kingdom', region: 'EU', flag: 'GB', sort_order: 2 },
  { name: 'New York', city: 'New York', country: 'United States', region: 'NA', flag: 'US', sort_order: 3 },
  { name: 'Dallas', city: 'Dallas', country: 'United States', region: 'NA', flag: 'US', sort_order: 4 },
  { name: 'Singapore', city: 'Singapore', country: 'Singapore', region: 'APAC', flag: 'SG', sort_order: 5 },
  { name: 'Mumbai', city: 'Mumbai', country: 'India', region: 'APAC', flag: 'IN', sort_order: 6 },
];

const OS_LIST = ['Ubuntu 24.04 LTS', 'Ubuntu 22.04 LTS', 'Debian 12', 'AlmaLinux 9', 'Rocky Linux 9', 'Windows Server 2022'];

function plan(o) {
  return {
    category: 'game',
    game_slug: '',
    game_name: '',
    description: '',
    setup_fee: 0,
    discount_percent: 0,
    cpu_desc: '',
    storage_type: 'NVMe',
    network_speed: '1 Gbps',
    ipv4_count: 1,
    os_options: [],
    stock: null,
    featured: 0,
    active: 1,
    ...o,
  };
}

const PLANS = [
  // Minecraft Java
  plan({ category: 'game', game_slug: 'minecraft-java', game_name: 'Minecraft Java', name: 'Dirt', slug: 'minecraft-java-dirt', price_monthly: 4.99, price_yearly: 49.9, ram_mb: 2048, cpu_cores: 1, storage_gb: 15, player_slots: 20, description: 'A tidy vanilla world for a small group of friends.', sort_order: 1 }),
  plan({ category: 'game', game_slug: 'minecraft-java', game_name: 'Minecraft Java', name: 'Stone', slug: 'minecraft-java-stone', price_monthly: 8.99, price_yearly: 89.9, ram_mb: 4096, cpu_cores: 2, storage_gb: 30, player_slots: 40, description: 'Room for a few plugins and a growing community.', featured: 1, sort_order: 2 }),
  plan({ category: 'game', game_slug: 'minecraft-java', game_name: 'Minecraft Java', name: 'Iron', slug: 'minecraft-java-iron', price_monthly: 12.99, price_yearly: 129.9, ram_mb: 6144, cpu_cores: 3, storage_gb: 50, player_slots: 80, description: 'Modpacks, plugins and redstone-heavy worlds.', sort_order: 3 }),
  plan({ category: 'game', game_slug: 'minecraft-java', game_name: 'Minecraft Java', name: 'Netherite', slug: 'minecraft-java-netherite', price_monthly: 24.99, price_yearly: 249.9, ram_mb: 12288, cpu_cores: 4, storage_gb: 100, player_slots: 200, description: 'Large modpacks and busy public servers.', sort_order: 4 }),
  // Bedrock
  plan({ category: 'game', game_slug: 'minecraft-bedrock', game_name: 'Minecraft Bedrock', name: 'Bedrock 4GB', slug: 'minecraft-bedrock-4gb', price_monthly: 7.99, price_yearly: 79.9, ram_mb: 4096, cpu_cores: 2, storage_gb: 25, player_slots: 30, description: 'Cross-play Bedrock server for phones and consoles.', sort_order: 1 }),
  plan({ category: 'game', game_slug: 'minecraft-bedrock', game_name: 'Minecraft Bedrock', name: 'Bedrock 8GB', slug: 'minecraft-bedrock-8gb', price_monthly: 13.99, price_yearly: 139.9, ram_mb: 8192, cpu_cores: 3, storage_gb: 50, player_slots: 60, description: 'Bigger Bedrock worlds with add-on packs.', featured: 1, sort_order: 2 }),
  // CS 1.6
  plan({ category: 'game', game_slug: 'counter-strike-1-6', game_name: 'Counter-Strike 1.6', name: 'CS 1.6 — 16 slots', slug: 'cs16-16', price_monthly: 3.99, price_yearly: 39.9, ram_mb: 1024, cpu_cores: 1, storage_gb: 10, player_slots: 16, description: 'Classic GoldSrc deathmatch and public servers.', sort_order: 1 }),
  plan({ category: 'game', game_slug: 'counter-strike-1-6', game_name: 'Counter-Strike 1.6', name: 'CS 1.6 — 32 slots', slug: 'cs16-32', price_monthly: 6.99, price_yearly: 69.9, ram_mb: 2048, cpu_cores: 2, storage_gb: 20, player_slots: 32, description: 'Full public server with AMX Mod X headroom.', sort_order: 2 }),
  // CS2
  plan({ category: 'game', game_slug: 'counter-strike-2', game_name: 'Counter-Strike 2', name: 'CS2 — 12 slots', slug: 'cs2-12', price_monthly: 9.99, price_yearly: 99.9, ram_mb: 4096, cpu_cores: 2, storage_gb: 40, player_slots: 12, description: 'Competitive CS2 server with tickrate headroom.', sort_order: 1 }),
  plan({ category: 'game', game_slug: 'counter-strike-2', game_name: 'Counter-Strike 2', name: 'CS2 — 24 slots', slug: 'cs2-24', price_monthly: 16.99, price_yearly: 169.9, ram_mb: 8192, cpu_cores: 4, storage_gb: 80, player_slots: 24, description: 'Community CS2 server with plugins and stats.', featured: 1, sort_order: 2 }),
  // Rust
  plan({ category: 'game', game_slug: 'rust', game_name: 'Rust', name: 'Rust 4GB', slug: 'rust-4gb', price_monthly: 12.99, price_yearly: 129.9, ram_mb: 4096, cpu_cores: 2, storage_gb: 40, player_slots: 50, description: 'Small wipe-cycle Rust server.', sort_order: 1 }),
  plan({ category: 'game', game_slug: 'rust', game_name: 'Rust', name: 'Rust 8GB', slug: 'rust-8gb', price_monthly: 19.99, price_yearly: 199.9, ram_mb: 8192, cpu_cores: 4, storage_gb: 80, player_slots: 100, description: 'Busy Rust server with oxide plugins.', sort_order: 2 }),
  // ARK
  plan({ category: 'game', game_slug: 'ark', game_name: 'ARK: Survival Evolved', name: 'ARK 8GB', slug: 'ark-8gb', price_monthly: 16.99, price_yearly: 169.9, ram_mb: 8192, cpu_cores: 3, storage_gb: 60, player_slots: 20, description: 'Cluster-ready ARK map server.', sort_order: 1 }),
  plan({ category: 'game', game_slug: 'ark', game_name: 'ARK: Survival Evolved', name: 'ARK 12GB', slug: 'ark-12gb', price_monthly: 24.99, price_yearly: 249.9, ram_mb: 12288, cpu_cores: 4, storage_gb: 100, player_slots: 40, description: 'Heavy mod maps and larger tribes.', sort_order: 2 }),
  // VPS
  plan({ category: 'vps', name: 'VPS Starter', slug: 'vps-starter', price_monthly: 7.99, price_yearly: 79.9, ram_mb: 4096, cpu_cores: 2, storage_gb: 60, bandwidth_tb: 4, network_speed: '1 Gbps', description: 'A dependable small VPS for services, bots and staging.', os_options: OS_LIST, featured: 1, sort_order: 1 }),
  plan({ category: 'vps', name: 'VPS Pro', slug: 'vps-pro', price_monthly: 15.99, price_yearly: 159.9, ram_mb: 8192, cpu_cores: 4, storage_gb: 120, bandwidth_tb: 8, network_speed: '1 Gbps', description: 'Production workloads, containers and busy APIs.', os_options: OS_LIST, featured: 1, sort_order: 2 }),
  plan({ category: 'vps', name: 'VPS Business', slug: 'vps-business', price_monthly: 29.99, price_yearly: 299.9, ram_mb: 16384, cpu_cores: 6, storage_gb: 240, bandwidth_tb: 16, network_speed: '2 Gbps', description: 'Databases, game backends and multi-service stacks.', os_options: OS_LIST, sort_order: 3 }),
  plan({ category: 'vps', name: 'VPS Elite', slug: 'vps-elite', price_monthly: 54.99, price_yearly: 549.9, ram_mb: 32768, cpu_cores: 8, storage_gb: 480, bandwidth_tb: 32, network_speed: '2 Gbps', description: 'High-memory workloads without a dedicated box.', os_options: OS_LIST, sort_order: 4 }),
  // Dedicated
  plan({ category: 'dedicated', name: 'Dedicated Xeon E-2236', slug: 'dedicated-xeon-e2236', price_monthly: 89, price_yearly: 890, ram_mb: 32768, cpu_cores: 6, cpu_desc: 'Intel Xeon E-2236 (6c/12t, 3.4 GHz)', storage_gb: 2000, storage_type: '2 × 1 TB NVMe', bandwidth_tb: 20, network_speed: '1 Gbps', ipv4_count: 1, description: 'Single-socket workhorse for game communities.', sort_order: 1 }),
  plan({ category: 'dedicated', name: 'Dedicated Ryzen 7 3700X', slug: 'dedicated-ryzen-3700x', price_monthly: 129, price_yearly: 1290, ram_mb: 65536, cpu_cores: 8, cpu_desc: 'AMD Ryzen 7 3700X (8c/16t, 3.6 GHz)', storage_gb: 2000, storage_type: '2 × 1 TB NVMe', bandwidth_tb: 20, network_speed: '1 Gbps', ipv4_count: 1, description: 'High clock speed for Minecraft and CS2 networks.', featured: 1, sort_order: 2 }),
  plan({ category: 'dedicated', name: 'Dedicated EPYC 7443P', slug: 'dedicated-epyc-7443p', price_monthly: 219, price_yearly: 2190, ram_mb: 131072, cpu_cores: 24, cpu_desc: 'AMD EPYC 7443P (24c/48t, 2.85 GHz)', storage_gb: 4000, storage_type: '2 × 2 TB NVMe', bandwidth_tb: 30, network_speed: '10 Gbps', ipv4_count: 2, description: 'Multi-tenant clusters and heavy virtualisation.', sort_order: 3 }),
];

const FAQS = [
  ['How fast is my server activated?', 'Orders are reviewed by our billing team. Once the payment is verified, a service is provisioned automatically when a provider is connected to the node, otherwise a staff member provisions it manually and you receive a notification.', 'orders'],
  ['Do you support manual payments?', 'Yes. Easypaisa, JazzCash and bank transfer can be enabled by the owner with real account details. You upload a payment proof and the billing team verifies it.', 'billing'],
  ['Can I change my plan later?', 'Open a ticket from your dashboard and our team will move your service to another plan. Your data is preserved during the move.', 'services'],
  ['Where are your servers located?', 'Locations are listed on the Locations page and come from the location records configured in the owner panel, so the list always matches real availability.', 'general'],
  ['What happens if I exceed my player slots?', 'Player slots are a soft limit published per plan. If your community grows, upgrade the plan from a support ticket.', 'services'],
  ['Do you offer refunds?', 'Yes, within the window described in our Refund Policy for eligible services.', 'billing'],
];

const KB = [
  ['How to connect to your Minecraft server', 'getting-started', '## 1. Open your service\nGo to Dashboard → My Game Servers and open the service.\n\n## 2. Copy the address\nWhen your service is active the connection address and port are shown on the overview tab.\n\n## 3. Connect\nIn Minecraft, choose Multiplayer → Add Server and paste the address.'],
  ['Uploading plugins and mods', 'game-servers', 'Use the File Manager tab in your service to upload jars into the plugins folder, then restart the server so they load.'],
  ['Understanding your invoice status', 'billing', 'An invoice is marked paid only after the billing team verifies your payment. A submitted proof stays pending until reviewed.'],
  ['Connecting over SSH to your VPS', 'vps', 'Your VPS credentials are sent after provisioning. Use ssh root@your-server-ip and change the password on first login.'],
  ['Opening a support ticket', 'support', 'Dashboard → Support Tickets → New ticket. Choose a priority and attach screenshots if useful. Replies appear in the ticket thread.'],
  ['Securing your account', 'security', 'Use a long unique password, review your login history in Security Settings, and sign out sessions you do not recognise.'],
];

const TESTIMONIALS = [];

function seedRoles() {
  const existing = db.prepare('SELECT COUNT(*) AS c FROM roles').get().c;
  if (existing > 0) return;
  const insert = db.prepare('INSERT INTO roles (name, slug, description, is_system, permissions) VALUES (?, ?, ?, ?, ?)');
  for (const role of defaultRoleDefinitions()) {
    insert.run(role.name, role.slug, role.description, 1, JSON.stringify(role.permissions));
  }
}

function seedSettings() {
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    if (!getSetting(key, null)) setSetting(key, value);
  }

  const stored = getSetting('appearance', null);
  if (!stored) {
    setSetting('appearance', defaultAppearance());
    return;
  }

  // Design refresh: move a pre-violet premium-dark look onto the new palette
  // exactly once. Owner choices (fonts, radius, layout, header/footer, custom
  // CSS, animations) and any non-default theme are preserved untouched.
  if (!stored.designVersion) {
    const isStockDark = !stored.theme || stored.theme === 'premium-dark';
    const preset = THEME_PRESETS.find((p) => p.id === (stored.theme || 'premium-dark'));
    const upgraded = { ...stored, designVersion: 2 };
    if (isStockDark && preset) upgraded.colors = { ...preset.colors };
    setSetting('appearance', upgraded);
  }
}

function seedOwners() {
  const superRole = db.prepare("SELECT id FROM roles WHERE slug = 'super-owner'").get();
  const customerRole = db.prepare("SELECT id FROM roles WHERE slug = 'customer'").get();
  const initialPassword = process.env.OWNER_INITIAL_PASSWORD || 'Craftinger#Owner2026';
  for (const email of OWNER_EMAILS) {
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      db.prepare('UPDATE users SET is_super_owner = 1, role_id = ?, status = ? WHERE id = ?').run(
        superRole?.id ?? null,
        'active',
        existing.id,
      );
      continue;
    }
    db.prepare(
      `INSERT INTO users (email, password_hash, name, role_id, is_super_owner, status, email_verified, must_change_password)
       VALUES (?, ?, ?, ?, 1, 'active', 1, 1)`,
    ).run(email, hashPassword(initialPassword), email.split('@')[0], superRole?.id ?? null);
  }
  const adminRole = db.prepare("SELECT id FROM roles WHERE slug = 'administrator'").get();
  if (adminRole && customerRole) {
    // no demo users are created: every account must be registered by a real person
  }
}

function seedCatalog() {
  if (db.prepare('SELECT COUNT(*) AS c FROM locations').get().c === 0) {
    const insert = db.prepare(
      'INSERT INTO locations (name, city, country, region, flag, active, sort_order) VALUES (?, ?, ?, ?, ?, 1, ?)',
    );
    for (const l of LOCATIONS) insert.run(l.name, l.city, l.country, l.region, l.flag, l.sort_order);
  }
  if (db.prepare('SELECT COUNT(*) AS c FROM plans').get().c === 0) {
    const locations = db.prepare('SELECT id, name FROM locations ORDER BY sort_order').all();
    const insert = db.prepare(
      `INSERT INTO plans (category, game_slug, game_name, name, slug, description, price_monthly, price_yearly, setup_fee,
        discount_percent, ram_mb, cpu_cores, cpu_desc, storage_gb, storage_type, bandwidth_tb, network_speed, player_slots,
        ipv4_count, os_options, location_id, stock, featured, active, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    PLANS.forEach((p, index) => {
      const loc = locations[index % Math.max(locations.length, 1)];
      insert.run(
        p.category,
        p.game_slug || '',
        p.game_name || '',
        p.name,
        p.slug,
        p.description || '',
        p.price_monthly ?? 0,
        p.price_yearly ?? 0,
        p.setup_fee ?? 0,
        p.discount_percent ?? 0,
        p.ram_mb ?? null,
        p.cpu_cores ?? null,
        p.cpu_desc || '',
        p.storage_gb ?? null,
        p.storage_type || 'NVMe',
        p.bandwidth_tb ?? null,
        p.network_speed || '',
        p.player_slots ?? null,
        p.ipv4_count ?? 1,
        JSON.stringify(p.os_options || []),
        loc ? loc.id : null,
        p.stock ?? null,
        p.featured ?? 0,
        p.active ?? 1,
        p.sort_order ?? index + 1,
      );
    });
  }
  if (db.prepare('SELECT COUNT(*) AS c FROM payment_methods').get().c === 0) {
    const insert = db.prepare(
      'INSERT INTO payment_methods (name, type, account_title, account_number, instructions, enabled, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)',
    );
    insert.run('Easypaisa', 'easypaisa', '', '', 'Send the exact invoice total to our Easypaisa account, then enter the transaction ID (TID) from your Easypaisa receipt. Add the real account title and number in Owner panel → Payment Methods before enabling this method.', 0, 1);
    insert.run('JazzCash', 'jazzcash', '', '', 'Send the exact invoice total to our JazzCash account, then enter the transaction ID (TID) from your JazzCash receipt. Add the real account title and number in Owner panel → Payment Methods before enabling this method.', 0, 2);
    insert.run('Bank Transfer', 'bank', '', '', 'Transfer the invoice total to our bank account and upload the deposit slip. Add the real bank account details in Owner panel → Payment Methods before enabling this method.', 0, 3);
    insert.run('Manual Payment', 'manual', '', '', 'Contact support for alternative payment arrangements.', 0, 4);
  }
  if (db.prepare('SELECT COUNT(*) AS c FROM faqs').get().c === 0) {
    const insert = db.prepare('INSERT INTO faqs (question, answer, category, sort_order, active) VALUES (?, ?, ?, ?, 1)');
    FAQS.forEach(([q, a, c], i) => insert.run(q, a, c, i + 1));
  }
  if (db.prepare('SELECT COUNT(*) AS c FROM kb_articles').get().c === 0) {
    const insert = db.prepare('INSERT INTO kb_articles (title, slug, category, body, published) VALUES (?, ?, ?, ?, 1)');
    KB.forEach(([title, category, body]) =>
      insert.run(title, title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), category, body),
    );
  }
  if (db.prepare('SELECT COUNT(*) AS c FROM testimonials').get().c === 0) {
    const insert = db.prepare('INSERT INTO testimonials (name, role, quote, rating, approved) VALUES (?, ?, ?, ?, 1)');
    TESTIMONIALS.forEach(([name, role, quote, rating]) => insert.run(name, role, quote, rating));
  }
  if (db.prepare('SELECT COUNT(*) AS c FROM discounts').get().c === 0) {
    db.prepare(
      "INSERT INTO discounts (code, type, value, applies_to, max_uses, uses, active) VALUES ('WELCOME10', 'percent', 10, 'all', 100, 0, 1)",
    ).run();
  }
}

export function seed() {
  seedRoles();
  seedSettings();
  seedOwners();
  seedCatalog();
}

export { OWNER_EMAILS };
