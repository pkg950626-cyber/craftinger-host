import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import db, { migrate, getSetting, UPLOAD_DIR } from './db.js';
import { seed } from './seed.js';
import { attachUser } from './lib/auth.js';
import authRoutes from './routes/auth.js';
import publicRoutes from './routes/public.js';
import customerRoutes from './routes/customer.js';
import adminRoutes from './routes/admin.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT || 3000);

migrate();
await seed();

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  next();
});

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: false, limit: '2mb' }));
app.use(attachUser);

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    app: 'CRAFTINGER',
    time: new Date().toISOString(),
    database: 'sqlite',
    configured: {
      google: Boolean(getSetting('integrations', {})?.google?.clientId),
      smtp: Boolean(getSetting('integrations', {})?.smtp?.host),
    },
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/customer', customerRoutes);
app.use('/api/admin', adminRoutes);

app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '1h', index: false }));

if (fs.existsSync(DIST)) {
  app.use(express.static(DIST, { index: false, maxAge: '1h' }));
  app.get(/^(?!\/api\/|\/uploads\/).*/, (req, res) => {
    res.sendFile(path.join(DIST, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.type('text/plain').send('CRAFTINGER API is running. Run "npm run build" to serve the website.');
  });
}

app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'not_found', message: 'Unknown API endpoint.' });
  }
  res.status(404).type('text/plain').send('Not found');
});

app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status >= 500) console.error('[craftinger]', err);
  if (res.headersSent) return next(err);
  res.status(status).json({
    error: err.code || 'server_error',
    message: status >= 500 ? 'Something went wrong on our side. Please try again.' : err.message,
  });
});

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`CRAFTINGER listening on http://0.0.0.0:${PORT}`);
});

function shutdown() {
  server.close(() => {
    try {
      db.persist();
    } catch {
      /* ignore */
    }
    process.exit(0);
  });
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

export default app;
