# CRAFTINGER — Premium Hosting Platform

CRAFTINGER is a complete, self-hosted hosting business platform: a premium marketing site, real
customer accounts, a full customer dashboard, and a powerful owner control panel. It runs as a single
Node.js service with a persistent SQLite database, so it can be deployed anywhere Node runs.

> Nothing is faked. Server power state, player counts, provisioning and payment approvals only appear
> as successful after the backend confirms them. When a provider, node, Google login or SMTP account
> is not configured, the UI says so instead of pretending.

---

## 1. Feature overview

**Public website**
- Home with hero, featured game/VPS/dedicated plans, locations, features, FAQs and testimonials.
- Game hosting catalogue (Minecraft Java/Bedrock, CS 1.6, CS2, Rust, ARK, plus custom games).
- VPS hosting with plan comparison and order forms; dedicated server listings.
- Pricing, Locations, Features, About, Contact, Support, Knowledge Base, Terms, Privacy, Refund policy.
- Every homepage section, page body, FAQ and policy is editable from the owner panel.

**Accounts and security**
- Email + password registration and login with signed, HTTP-only session cookies.
- Google sign-in (OAuth 2.0) once credentials are added in the owner panel.
- Password reset by email, profile management, session list with remote sign-out, login history.
- Server-side authorization on every route: roles and permissions are enforced in the API, not the UI.
- Two seeded super-owner accounts: `pkg950626@gmail.com` and `sudais7881@gmail.com`.

**Customer dashboard**
- Overview, My Services, game server controls (start / stop / restart, console, file manager,
  configuration, players, resource usage), VPS list, Orders, Invoices, Support tickets with
  attachments, Notifications, Account and Security settings.

**Owner panel**
- Dashboard, Users, Roles & permissions, Plans (game / VPS / dedicated), Locations, Providers, Nodes,
  Services, Orders, Payments, Payment methods, Invoices, Discounts, Free orders & gifts, Tickets,
  Notifications/announcements, Website settings, Theme studio, SEO, Security, Audit logs, Backups.
- Role management with custom roles, per-permission toggles, promote/demote, suspend/restore.
- Order workflow: pending → payment submitted → approved → processing → active (or suspended,
  cancelled, refunded). Provisioning only runs against a configured provider adapter.

**Theme studio**
Six ready-made looks — Premium Dark, Premium Light, Cyber Gaming, Minimal Professional, Luxury
Hosting and Custom — plus full control of colours, radius, fonts, header/footer/card style,
background effect, animations and sanitized custom CSS, with a live preview and publish action.

---

## 2. Tech stack

| Layer     | Choice |
|-----------|--------|
| Server    | Node.js (>= 20), Express 5 |
| Database  | SQLite via `sql.js` with WAL-style file persistence in `DATA_DIR` |
| Frontend  | React 19, React Router 7, Vite 8 |
| Uploads   | `multer`, stored under `DATA_DIR/uploads` |
| Email     | `nodemailer` (SMTP settings are configured in the owner panel) |
| Container | Alpine Node image, non-root user, single port |

---

## 3. Local development

```bash
npm install          # install dependencies
cp .env.example .env # configure environment (optional for local use)
npm run build        # build the React client into dist/
npm start            # http://localhost:3000
```

For frontend hot reload, run `npm run dev` (Vite on :5173, proxying `/api` to :3000) alongside
`npm start`.

### Scripts

| Script | Purpose |
|--------|---------|
| `npm start` | Start the production server (serves `dist/` and the API) |
| `npm run build` | Build the client bundle |
| `npm run dev` | Vite dev server |
| `npm test` | API regression suite (`node --test tests/`) |

### Environment variables

See `.env.example`. Only these are read from the environment:

| Name | Required | Purpose |
|------|----------|---------|
| `PORT` | no (default `3000`) | HTTP port, bound to `0.0.0.0` |
| `DATA_DIR` | no (default `./data`) | Database, uploads and backups directory |
| `DB_FILE` | no | Explicit database path (overrides `DATA_DIR/craftinger.db`) |
| `SECRET_KEY` | **yes in production** | Signs session tokens and password-reset links |
| `OWNER_INITIAL_PASSWORD` | no | Initial password for the two seeded super-owner accounts |

Google OAuth and SMTP credentials are **not** environment variables — they are stored in the database
and managed from **Owner panel → Settings → Integrations**, so they never appear in source control.

---

## 4. First run

1. Set `SECRET_KEY` and `OWNER_INITIAL_PASSWORD`, then start the server.
2. On boot the database is created and migrated, default settings, themes, roles, locations and demo
   catalogue plans are seeded.
3. Sign in as `pkg950626@gmail.com` (or `sudais7881@gmail.com`) with `OWNER_INITIAL_PASSWORD`.
   Both accounts hold the Super Owner role and are forced to change the password on first login.
4. Open **Owner panel → Theme** to pick a look, **Plans** to price your products, **Payment methods**
   to add Easypaisa/JazzCash/bank details, and **Settings → General** for branding and contact details.

The two owner addresses are the only accounts that automatically receive super-owner access; every
other account is created by registration or by an owner.

---

## 5. Orders, payments and provisioning

```
customer picks plan → order (pending) → uploads payment proof (payment_submitted)
  → owner approves payment (approved) → owner provisions (processing)
  → provider adapter creates the service (active) → customer sees real status
```

- Payment proofs are uploaded files stored under `DATA_DIR/uploads`; owners approve or reject with a
  verification note. A rejected payment never marks an order paid.
- Free orders and gifts are created by owners with a duration and reason, and can be revoked.
- Provisioning requires a node with a provider adapter (`manual`, `pterodactyl`, `proxmox`, …) whose
  API endpoint and key are configured in the owner panel. Without one, the order stays `processing`
  with an honest message — the platform never reports a server as online on its own.
- API keys are stored server-side only and are never returned to the browser.

---

## 6. Deployment

### Docker

```bash
docker build -t craftinger .
docker run -p 3000:3000 \
  -e SECRET_KEY="$(openssl rand -hex 32)" \
  -e OWNER_INITIAL_PASSWORD='choose-a-strong-password' \
  -v craftinger-data:/app/data \
  craftinger
```

The image builds the client, prunes dev dependencies, refreshes Alpine packages, drops privileges to
UID 10001 and runs `npm start` on port 3000. Mount `/app/data` to keep the database, uploads and
backups across redeploys.

### Any Node host (Render, Railway, Fly, a VPS)

```
Build command: npm install && npm run build
Start command: npm start
```

Set `SECRET_KEY`, and keep `DATA_DIR` on a persistent volume.

### Cloudflare

The frontend is a static bundle served by the Node process, so Cloudflare can proxy the whole app
(orange cloud) with WebSockets and caching for `/assets/*`. Cloudflare Pages/Workers alone cannot host
the backend because the app needs a Node process and a writable SQLite file; use a Node origin behind
Cloudflare instead. TLS terminates at Cloudflare, so the server trusts one proxy hop
(`trust proxy` is enabled for correct client IPs in audit logs).

---

## 7. Project layout

```
server/
  index.js            Express app: security headers, routes, static client, error handling
  db.js               Schema, migrations, settings helpers
  seed.js             Roles, permissions, owners, locations, catalogue, content
  lib/                auth, sessions, permissions, theme, uploads, provider adapters, mail
  routes/             auth.js · public.js · customer.js · admin.js
client/
  src/main.jsx        Router and providers
  src/site.jsx        Site settings + live theme application
  src/ui.jsx          Shared UI primitives
  src/pages/          Home, Hosting, Content, Auth, Order, Dashboard, admin/*
tests/api.test.js     API regression suite
```

## 8. Database schema and migrations

The database is SQLite, created on first boot under `DATA_DIR` (`data/craftinger.db` by default).
The authoritative schema lives in **`server/db.js`** — every table is created with
`CREATE TABLE IF NOT EXISTS`, so a fresh install needs no manual SQL.

**Tables**

| Area | Tables |
|------|--------|
| Identity & access | `users`, `roles`, `sessions`, `password_resets`, `login_history`, `audit_logs` |
| Catalogue & infrastructure | `plans`, `locations`, `providers`, `nodes` |
| Commerce | `orders`, `invoices`, `payments`, `payment_methods`, `discounts` |
| Service delivery | `services`, `service_commands`, `service_files`, `service_logs` |
| Support & content | `tickets`, `ticket_messages`, `contact_messages`, `notifications`, `kb_articles`, `faqs`, `testimonials` |
| Platform | `settings`, `backups`, `_migrations` |

**Migrations**

- Migrations are the ordered `migrations` array in `server/db.js`; each entry has an `id` and a `name`.
- On boot `migrate()` reads the applied ids from `_migrations`, runs only the missing entries and
  records each one with a timestamp. Existing installations upgrade in place — no manual steps.
- To add a schema change, append a new entry with the next id. Never edit an already-applied migration.

**Backups**

`data/craftinger.db` is a single file, so copying it while the server is stopped backs up the whole
database; **Owner panel → Backups** writes snapshots to `DATA_DIR/backups` instead. `DATA_DIR/uploads`
holds payment proofs and ticket attachments and must be backed up alongside the database file.

## 9. Testing

`npm test` boots the server on a temporary database and asserts real behaviour: the public catalogue
and six theme presets, registration plus session issuance, customer-only access to the dashboard API,
a 403 when a customer calls the owner API, order creation persisted as `pending` with a priced total,
and super-owner login followed by publishing a theme that changes the public site.

---

## 10. Security notes

- Session tokens are signed with `SECRET_KEY` and set as HTTP-only, SameSite=Lax cookies.
- Passwords are hashed with scrypt and a per-user salt; login attempts are throttled.
- Every owner endpoint passes through a permission check; the super-owner flag is separate from roles.
- Custom CSS is sanitized (no `@import`, `expression()`, or `javascript:` URLs) before it is served.
- Uploads are restricted by type and size and served from `/uploads` without script execution.
- Audit logs record administrative actions, and login history records every sign-in attempt.

Set a strong `SECRET_KEY`, change the seeded owner passwords, and keep `.env` out of Git.
