import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';

const PORT = Number(process.env.PORT || 3000);
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const SESSION_TTL_SEC = Math.floor(SESSION_TTL_MS / 1000);
const SESSION_COOKIE_NAME = 'coach_engy_admin_session';
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const RATE_LIMIT_MAX_ATTEMPTS = 15;

// Precomputed salted scrypt hash (no plaintext credentials stored in code)
const DEFAULT_ADMIN_PASSWORD_SCRYPT_HASH =
  'scrypt$606d31f2c47128de0fe32594eafbf931$0ff79845356422790df76e59c410661b967b29c8c7dc5a6f8e2fdac852c26c258b807a7a00e59bb6a6b462afdb65d054e81bcdcfb9cbffcaf632bda8e7bb4150';

/**
 * @param {string} password
 * @returns {string}
 */
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derivedKey}`;
}

/**
 * @param {string} inputPassword
 * @param {string} storedHash
 * @returns {boolean}
 */
function verifyScryptPassword(inputPassword, storedHash) {
  try {
    const parts = storedHash.split('$');
    if (parts.length !== 3 || parts[0] !== 'scrypt') {
      return false;
    }
    const [, salt, expectedHex] = parts;
    if (!salt || !expectedHex) {
      return false;
    }

    const expectedBuffer = Buffer.from(expectedHex, 'hex');
    const derivedBuffer = crypto.scryptSync(inputPassword, salt, 64);
    if (expectedBuffer.length === 0 || expectedBuffer.length !== derivedBuffer.length) {
      return false;
    }
    return crypto.timingSafeEqual(expectedBuffer, derivedBuffer);
  } catch {
    return false;
  }
}

/**
 * @param {string} a
 * @param {string} b
 * @returns {boolean}
 */
function safeCompareStrings(a, b) {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

const rawEnvUsername = (process.env.ADMIN_USERNAME || '').trim();
const ADMIN_USERNAME =
  rawEnvUsername && rawEnvUsername !== 'MY_ADMIN_USERNAME' ? rawEnvUsername : 'Engy';

const rawEnvPassword = (process.env.ADMIN_PASSWORD || '').trim();
const rawEnvHash = (process.env.ADMIN_PASSWORD_HASH || '').trim();
const ACTIVE_ADMIN_PASSWORD_HASH =
  rawEnvPassword && rawEnvPassword !== 'MY_ADMIN_PASSWORD'
    ? hashPassword(rawEnvPassword)
    : rawEnvHash && rawEnvHash.startsWith('scrypt$')
    ? rawEnvHash
    : DEFAULT_ADMIN_PASSWORD_SCRYPT_HASH;

const SESSION_SECRET =
  (process.env.SESSION_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');

/** @type {Set<string>} */
const revokedTokenIds = new Set();
/** @type {Map<string, { count: number, resetAt: number }>} */
const failedLoginTracker = new Map();

/**
 * @param {string} username
 * @returns {{ token: string, expiresAt: number }}
 */
function signSessionToken(username) {
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;
  const payload = {
    sub: username,
    role: 'admin',
    iat: now,
    exp: expiresAt,
    jti: crypto.randomUUID(),
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return { token: `${encodedPayload}.${signature}`, expiresAt };
}

/**
 * @param {string | null | undefined} token
 */
function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  if (!safeCompareStrings(providedSig, expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
    if (
      !parsed ||
      parsed.role !== 'admin' ||
      typeof parsed.sub !== 'string' ||
      typeof parsed.exp !== 'number' ||
      typeof parsed.jti !== 'string'
    ) {
      return null;
    }

    if (Date.now() > parsed.exp || revokedTokenIds.has(parsed.jti)) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

/**
 * @param {string | undefined} cookieHeader
 * @param {string} cookieName
 * @returns {string | null}
 */
function readCookieValue(cookieHeader, cookieName) {
  if (!cookieHeader || typeof cookieHeader !== 'string') return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIndex = pair.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = pair.slice(0, eqIndex).trim();
    if (key === cookieName) {
      const val = pair.slice(eqIndex + 1).trim();
      try {
        return decodeURIComponent(val) || null;
      } catch {
        return val || null;
      }
    }
  }
  return null;
}

/**
 * @param {import('express').Request} req
 * @returns {string | null}
 */
function extractSessionToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  return readCookieValue(req.headers.cookie, SESSION_COOKIE_NAME);
}

/**
 * @param {import('express').Request} req
 * @returns {boolean}
 */
function isHttpsRequest(req) {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return Boolean(req.secure || forwardedProto.includes('https'));
}

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {string} token
 */
function setSessionCookie(req, res, token) {
  const encoded = encodeURIComponent(token);
  if (isHttpsRequest(req)) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encoded}; Path=/; Max-Age=${SESSION_TTL_SEC}; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encoded}; Path=/; Max-Age=${SESSION_TTL_SEC}; HttpOnly; SameSite=Lax`
    );
  }
}

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
function clearSessionCookie(req, res) {
  if (isHttpsRequest(req)) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`
    );
  }
}

/**
 * @param {import('express').Request} req
 * @returns {boolean}
 */
function hasTrustedOriginOrCsrfHeader(req) {
  if (req.headers['x-requested-with'] === 'CoachEngyAdmin') {
    return true;
  }
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (typeof origin === 'string' && typeof host === 'string') {
    try {
      return new URL(origin).host === host.split(',')[0].trim();
    } catch {
      return false;
    }
  }
  return Boolean(req.headers.authorization?.startsWith('Bearer '));
}

/**
 * @param {import('express').Request} req
 * @returns {string}
 */
function getClientIp(req) {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

/**
 * @param {string} ip
 * @returns {{ allowed: boolean, retryAfterSec: number }}
 */
function checkRateLimit(ip) {
  const now = Date.now();
  const entry = failedLoginTracker.get(ip);
  if (!entry || now > entry.resetAt) {
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= RATE_LIMIT_MAX_ATTEMPTS) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  return { allowed: true, retryAfterSec: 0 };
}

/**
 * @param {string} ip
 */
function recordFailedLogin(ip) {
  const now = Date.now();
  const entry = failedLoginTracker.get(ip);
  if (!entry || now > entry.resetAt) {
    failedLoginTracker.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

/**
 * @param {string} ip
 */
function clearFailedLogins(ip) {
  failedLoginTracker.delete(ip);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  // Prevent direct public access to server/env/rules files
  app.use((req, res, next) => {
    const lowerPath = req.path.toLowerCase();
    if (
      lowerPath === '/server.ts' ||
      lowerPath.startsWith('/.env') ||
      lowerPath === '/firestore.rules' ||
      lowerPath === '/firebase-blueprint.json' ||
      lowerPath === '/eslint.config.js'
    ) {
      res.status(404).end();
      return;
    }
    next();
  });

  // Never cache admin auth API responses at CDN/proxy layers
  app.use('/api/admin', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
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
    res.json({ ok: true, mode: isProduction ? 'production' : 'development' });
  });

  // Admin Login Endpoint (scrypt-verified on server + persistent HttpOnly cookie)
  app.post('/api/admin/login', (req, res) => {
    const clientIp = getClientIp(req);
    const rateCheck = checkRateLimit(clientIp);
    if (!rateCheck.allowed) {
      res.status(429).json({
        authenticated: false,
        error: 'Too many login attempts. Please try again later.',
      });
      return;
    }

    const { username, password } = req.body ?? {};
    if (typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({
        authenticated: false,
        error: 'Username and password are required.',
      });
      return;
    }

    const normalizedInputUser = username.trim().toLowerCase();
    const normalizedExpectedUser = ADMIN_USERNAME.toLowerCase();
    const trimmedPassword = password.trim();

    const userMatches = safeCompareStrings(normalizedInputUser, normalizedExpectedUser);
    const passMatches = verifyScryptPassword(trimmedPassword, ACTIVE_ADMIN_PASSWORD_HASH);

    if (!userMatches || !passMatches) {
      recordFailedLogin(clientIp);
      res.status(401).json({
        authenticated: false,
        error: 'Invalid credentials.',
      });
      return;
    }

    clearFailedLogins(clientIp);
    const { token, expiresAt } = signSessionToken(ADMIN_USERNAME);
    setSessionCookie(req, res, token);

    res.json({
      authenticated: true,
      token,
      username: ADMIN_USERNAME,
      expiresAt,
    });
  });

  // Admin Session Verification Endpoint (supports Bearer header and HttpOnly cookie)
  app.get('/api/admin/session', (req, res) => {
    const token = extractSessionToken(req);
    const payload = verifySessionToken(token);
    if (!payload) {
      res.status(401).json({ authenticated: false });
      return;
    }
    res.json({
      authenticated: true,
      username: payload.sub,
      expiresAt: payload.exp,
    });
  });

  // Admin Logout Endpoint
  app.post('/api/admin/logout', (req, res) => {
    if (!hasTrustedOriginOrCsrfHeader(req)) {
      res.status(403).json({ ok: false, error: 'Forbidden' });
      return;
    }

    const bearerHeader = req.headers.authorization;
    if (bearerHeader && bearerHeader.startsWith('Bearer ')) {
      const p1 = verifySessionToken(bearerHeader.slice(7).trim());
      if (p1) revokedTokenIds.add(p1.jti);
    }
    const cookieToken = readCookieValue(req.headers.cookie, SESSION_COOKIE_NAME);
    if (cookieToken) {
      const p2 = verifySessionToken(cookieToken);
      if (p2) revokedTokenIds.add(p2.jti);
    }

    clearSessionCookie(req, res);
    res.json({ ok: true });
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
    console.log(`Coach Engy server listening on http://0.0.0.0:${PORT} (${isProduction ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
