import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import {
  handleAdminLogin,
  handleAdminSession,
  handleAdminLogout,
  sendJson,
} from './api/_lib/adminAuth.js';

const PORT = Number(process.env.PORT || 3000);

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  // Prevent direct public access to server/env/rules/config files
  app.use((req, res, next) => {
    const lowerPath = req.path.toLowerCase();
    if (
      lowerPath === '/server.ts' ||
      lowerPath.startsWith('/.env') ||
      lowerPath === '/firestore.rules' ||
      lowerPath === '/firebase-blueprint.json' ||
      lowerPath === '/eslint.config.js' ||
      lowerPath === '/vercel.json' ||
      lowerPath === '/api/admin.js' ||
      lowerPath === '/api/health.js' ||
      lowerPath.startsWith('/api/_lib')
    ) {
      res.status(404).end();
      return;
    }
    next();
  });

  const distDir = path.resolve(process.cwd(), 'dist');
  const distIndexPath = path.join(distDir, 'index.html');
  const isProduction =
    process.env.NODE_ENV !== 'development' &&
    (process.env.NODE_ENV === 'production' ||
      Boolean(process.env.K_SERVICE) ||
      fs.existsSync(distIndexPath));

  app.get('/api/health', (_req, res) => {
    sendJson(res, 200, {
      ok: true,
      mode: isProduction ? 'production' : 'development',
      runtime: 'express',
      hasSessionSecret: Boolean((process.env.SESSION_SECRET || '').trim()),
    });
  });

  app.post('/api/admin/login', (req, res) => {
    void handleAdminLogin(req, res);
  });

  app.get('/api/admin/session', (req, res) => {
    handleAdminSession(req, res);
  });

  app.post('/api/admin/logout', (req, res) => {
    handleAdminLogout(req, res);
  });

  if (isProduction) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(distIndexPath);
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Coach Engy server listening on http://0.0.0.0:${PORT} (${isProduction ? 'production' : 'development'})`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
