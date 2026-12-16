import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';

const PORT = Number(process.env.PORT || 3000);
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const RATE_LIMIT_MAX_ATTEMPTS = 15;

// Precomputed salted scrypt hash (no plaintext credentials stored in code)
const DEFAULT_ADMIN_PASSWORD_SCRYPT_HASH =
  'scrypt$606d31f2c47128de0fe32594eafbf931$0ff79845356422790df76e59c410661b967b29c8c7dc5a6f8e2fdac852c26c258b807a7a00e59bb6a6b462afdb65d054e81bcdcfb9cbffcaf632bda8e7bb4150';

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derivedKey}`;
}

function verifyScryptPassword(inputPassword: string, storedHash: string): boolean {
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
  if (expectedBuffer.length !== derivedBuffer.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuffer, derivedBuffer);
}

function safeCompareStrings(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

const ADMIN_USERNAME = (process.env.ADMIN_USERNAME || 'Engy').trim();
const ACTIVE_ADMIN_PASSWORD_HASH = process.env.ADMIN_PASSWORD
  ? hashPassword(process.env.ADMIN_PASSWORD)
  : process.env.ADMIN_PASSWORD_HASH && process.env.ADMIN_PASSWORD_HASH.startsWith('scrypt$')
  ? process.env.ADMIN_PASSWORD_HASH
  : DEFAULT_ADMIN_PASSWORD_SCRYPT_HASH;

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const revokedTokenIds = new Set<string>();
const failedLoginTracker = new Map<string, { count: number; resetAt: number }>();

interface SessionPayload {
  sub: string;
  role: 'admin';
  iat: number;
  exp: number;
  jti: string;
}

function signSessionToken(username: string): { token: string; expiresAt: number } {
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;
  const payload: SessionPayload = {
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

function verifySessionToken(token: string): SessionPayload | null {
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
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as SessionPayload;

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

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  return authHeader.slice(7).trim() || null;
}

function getClientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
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

function recordFailedLogin(ip: string): void {
  const now = Date.now();
  const entry = failedLoginTracker.get(ip);
  if (!entry || now > entry.resetAt) {
    failedLoginTracker.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearFailedLogins(ip: string): void {
  failedLoginTracker.delete(ip);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  // Prevent direct public access to server/env/rules files
  app.use((req: Request, res: Response, next: NextFunction) => {
    const lowerPath = req.path.toLowerCase();
    if (
      lowerPath === '/server.ts' ||
      lowerPath.startsWith('/.env') ||
      lowerPath === '/firestore.rules' ||
      lowerPath === '/firebase-blueprint.json'
    ) {
      res.status(404).end();
      return;
    }
    next();
  });

  // Admin Login Endpoint (scrypt-verified on server)
  app.post('/api/admin/login', (req: Request, res: Response) => {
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
    res.json({
      authenticated: true,
      token,
      username: ADMIN_USERNAME,
      expiresAt,
    });
  });

  // Admin Session Verification Endpoint
  app.get('/api/admin/session', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    const payload = token ? verifySessionToken(token) : null;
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
  app.post('/api/admin/logout', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    const payload = token ? verifySessionToken(token) : null;
    if (payload) {
      revokedTokenIds.add(payload.jti);
    }
    res.json({ ok: true });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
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
    console.log(`Coach Engy server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
