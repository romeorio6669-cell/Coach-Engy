import {
  handleAdminLogin,
  handleAdminSession,
  handleAdminLogout,
  sendJson,
} from './_lib/adminAuth.js';

/**
 * @param {any} req
 * @returns {string}
 */
function resolveAction(req) {
  const qAction = req.query?.action;
  if (typeof qAction === 'string' && qAction.trim()) {
    return qAction.trim().replace(/^\/+|\/+$/g, '').toLowerCase();
  }
  if (Array.isArray(qAction) && typeof qAction[0] === 'string') {
    return qAction[0].trim().replace(/^\/+|\/+$/g, '').toLowerCase();
  }

  try {
    const parsedUrl = new URL(req.url || '/', 'http://localhost');
    const queryAction = parsedUrl.searchParams.get('action');
    if (queryAction) {
      return queryAction.trim().replace(/^\/+|\/+$/g, '').toLowerCase();
    }
    return parsedUrl.pathname
      .replace(/^\/api\/admin\/?/i, '')
      .replace(/\/+$/g, '')
      .toLowerCase();
  } catch {
    return '';
  }
}

/**
 * Unified Vercel Serverless Function for /api/admin/login, /api/admin/session, /api/admin/logout
 * @param {any} req
 * @param {any} res
 */
export default async function handler(req, res) {
  const action = resolveAction(req);

  if (action === 'login') {
    await handleAdminLogin(req, res);
    return;
  }

  if (action === 'session') {
    handleAdminSession(req, res);
    return;
  }

  if (action === 'logout') {
    handleAdminLogout(req, res);
    return;
  }

  sendJson(res, 404, { error: 'Not Found' });
}
