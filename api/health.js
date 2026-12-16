import { sendJson } from './_lib/adminAuth.js';

/**
 * Vercel Serverless health check endpoint for /api/health
 * @param {any} _req
 * @param {any} res
 */
export default function handler(_req, res) {
  sendJson(res, 200, {
    ok: true,
    mode: process.env.NODE_ENV === 'development' ? 'development' : 'production',
    runtime: process.env.VERCEL ? 'vercel-serverless' : 'node',
    hasSessionSecret: Boolean((process.env.SESSION_SECRET || '').trim()),
  });
}
