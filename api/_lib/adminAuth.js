import crypto from 'node:crypto';

export const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
export const SESSION_TTL_SEC = Math.floor(SESSION_TTL_MS / 1000);
export const SESSION_COOKIE_NAME = 'coach_engy_admin_session';
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const RATE_LIMIT_MAX_ATTEMPTS = 15;

// Precomputed salted scrypt hash (no plaintext credentials stored in code)
const DEFAULT_ADMIN_PASSWORD_SCRYPT_HASH =
  'scrypt$606d31f2c47128de0fe32594eafbf931$0ff79845356422790df76e59c410661b967b29c8c7dc5a6f8e2fdac852c26c258b807a7a00e59bb6a6b462afdb65d054e81bcdcfb9cbffcaf632bda8e7bb4150';

/**
 * @param {string} password
 * @returns {string}
 */
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derivedKey}`;
}

/**
 * @param {string} inputPassword
 * @param {string} storedHash
 * @returns {boolean}
 */
export function verifyScryptPassword(inputPassword, storedHash) {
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
export function safeCompareStrings(a, b) {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

const rawEnvUsername = (process.env.ADMIN_USERNAME || '').trim();
export const ADMIN_USERNAME =
  rawEnvUsername && rawEnvUsername !== 'MY_ADMIN_USERNAME' ? rawEnvUsername : 'Engy';

const rawEnvPassword = (process.env.ADMIN_PASSWORD || '').trim();
const rawEnvHash = (process.env.ADMIN_PASSWORD_HASH || '').trim();
export const ACTIVE_ADMIN_PASSWORD_HASH =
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
export function signSessionToken(username) {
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
export function verifySessionToken(token) {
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
export function readCookieValue(cookieHeader, cookieName) {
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
 * @param {any} req
 * @returns {string | null}
 */
export function extractSessionToken(req) {
  const authHeader = req.headers?.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  return readCookieValue(req.headers?.cookie, SESSION_COOKIE_NAME);
}

/**
 * @param {any} req
 * @returns {boolean}
 */
export function isHttpsRequest(req) {
  const forwardedProto = String(req.headers?.['x-forwarded-proto'] || '').toLowerCase();
  return Boolean(req.secure || forwardedProto.includes('https') || process.env.VERCEL === '1');
}

/**
 * @param {any} req
 * @param {any} res
 * @param {string} token
 */
export function setSessionCookie(req, res, token) {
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
 * @param {any} req
 * @param {any} res
 */
export function clearSessionCookie(req, res) {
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
 * @param {any} req
 * @returns {boolean}
 */
export function hasTrustedOriginOrCsrfHeader(req) {
  if (req.headers?.['x-requested-with'] === 'CoachEngyAdmin') {
    return true;
  }
  const origin = req.headers?.origin;
  const host = req.headers?.['x-forwarded-host'] || req.headers?.host;
  if (typeof origin === 'string' && typeof host === 'string') {
    try {
      return new URL(origin).host === host.split(',')[0].trim();
    } catch {
      return false;
    }
  }
  return Boolean(
    typeof req.headers?.authorization === 'string' && req.headers.authorization.startsWith('Bearer ')
  );
}

/**
 * @param {any} req
 * @returns {string}
 */
export function getClientIp(req) {
  const xff = req.headers?.['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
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

/**
 * @param {any} res
 */
export function applyNoStoreHeaders(res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
}

/**
 * @param {any} res
 * @param {number} statusCode
 * @param {Record<string, unknown>} payload
 */
export function sendJson(res, statusCode, payload) {
  applyNoStoreHeaders(res);
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    res.status(statusCode).json(payload);
    return;
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

/**
 * @param {any} req
 * @returns {Promise<Record<string, unknown>>}
 */
export async function parseJsonBody(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body;
  }
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  if (Buffer.isBuffer(req.body)) {
    try {
      const parsed = JSON.parse(req.body.toString('utf8'));
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  return await new Promise((resolve) => {
    let raw = '';
    let size = 0;
    let settled = false;
    req.on?.('data', (chunk) => {
      if (settled) return;
      size += chunk.length;
      if (size > 100 * 1024) {
        settled = true;
        resolve({});
        return;
      }
      raw += chunk.toString('utf8');
    });
    req.on?.('end', () => {
      if (settled) return;
      settled = true;
      try {
        const parsed = JSON.parse(raw || '{}');
        resolve(parsed && typeof parsed === 'object' ? parsed : {});
      } catch {
        resolve({});
      }
    });
    req.on?.('error', () => {
      if (!settled) {
        settled = true;
        resolve({});
      }
    });
  });
}

/**
 * @param {any} req
 * @param {any} res
 */
export async function handleAdminLogin(req, res) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { authenticated: false, error: 'Method Not Allowed' });
    return;
  }

  const clientIp = getClientIp(req);
  const rateCheck = checkRateLimit(clientIp);
  if (!rateCheck.allowed) {
    sendJson(res, 429, {
      authenticated: false,
      error: 'Too many login attempts. Please try again later.',
    });
    return;
  }

  const body = await parseJsonBody(req);
  const { username, password } = body;
  if (typeof username !== 'string' || typeof password !== 'string') {
    sendJson(res, 400, {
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
    sendJson(res, 401, {
      authenticated: false,
      error: 'Invalid credentials.',
    });
    return;
  }

  clearFailedLogins(clientIp);
  const { token, expiresAt } = signSessionToken(ADMIN_USERNAME);
  setSessionCookie(req, res, token);

  sendJson(res, 200, {
    authenticated: true,
    token,
    username: ADMIN_USERNAME,
    expiresAt,
  });
}

/**
 * @param {any} req
 * @param {any} res
 */
export function handleAdminSession(req, res) {
  if (req.method !== 'GET') {
    sendJson(res, 405, { authenticated: false, error: 'Method Not Allowed' });
    return;
  }

  const token = extractSessionToken(req);
  const payload = verifySessionToken(token);
  if (!payload) {
    sendJson(res, 401, { authenticated: false });
    return;
  }

  sendJson(res, 200, {
    authenticated: true,
    username: payload.sub,
    expiresAt: payload.exp,
  });
}

/**
 * @param {any} req
 * @param {any} res
 */
export function handleAdminLogout(req, res) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
    return;
  }

  if (!hasTrustedOriginOrCsrfHeader(req)) {
    sendJson(res, 403, { ok: false, error: 'Forbidden' });
    return;
  }

  const bearerHeader = req.headers?.authorization;
  if (typeof bearerHeader === 'string' && bearerHeader.startsWith('Bearer ')) {
    const p1 = verifySessionToken(bearerHeader.slice(7).trim());
    if (p1) revokedTokenIds.add(p1.jti);
  }
  const cookieToken = readCookieValue(req.headers?.cookie, SESSION_COOKIE_NAME);
  if (cookieToken) {
    const p2 = verifySessionToken(cookieToken);
    if (p2) revokedTokenIds.add(p2.jti);
  }

  clearSessionCookie(req, res);
  sendJson(res, 200, { ok: true });
}
