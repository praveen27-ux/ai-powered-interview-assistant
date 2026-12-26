import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';
import { getDb } from './db.js';

export type UserRole = 'CANDIDATE' | 'RECRUITER' | 'ADMIN';

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  role: UserRole;
  isDemo: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      correlationId?: string;
    }
  }
}

// Signing secret from environment with secure in-memory ephemeral fallback
const JWT_SECRET =
  process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16
    ? process.env.JWT_SECRET
    : crypto.randomBytes(32).toString('hex');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, original);
}

export function signAccessToken(user: AuthUser): string {
  return jwt.sign(
    {
      sub: String(user.id),
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      isDemo: user.isDemo,
    },
    JWT_SECRET,
    { expiresIn: '2h' }
  );
}

export function verifyAccessToken(token: string): AuthUser | null {
  try {
    const payload = jwt.verify(token, JWT_SECRET) as jwt.JwtPayload;
    return {
      id: Number(payload.sub),
      email: String(payload.email),
      fullName: String(payload.fullName),
      role: payload.role as UserRole,
      isDemo: Boolean(payload.isDemo),
    };
  } catch {
    return null;
  }
}

export function generateRefreshToken(): { raw: string; hash: string; expiresAt: string } {
  const raw = crypto.randomBytes(40).toString('hex');
  const hash = hashToken(raw);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  return { raw, hash, expiresAt };
}

export function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export function correlationMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.header('x-correlation-id');
  const id = incoming && /^[a-zA-Z0-9_-]{8,64}$/.test(incoming) ? incoming : crypto.randomUUID();
  req.correlationId = id;
  res.setHeader('X-Correlation-ID', id);
  next();
}

// Simple in-memory sliding-window rate limiter per IP
const requestBuckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(maxPerWindow = 180, windowMs = 60_000) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = `${req.ip || 'local'}:${req.path.startsWith('/api/v1/auth') ? 'auth' : 'api'}`;
    const limit = req.path.startsWith('/api/v1/auth') ? Math.min(maxPerWindow, 60) : maxPerWindow;
    const now = Date.now();
    const bucket = requestBuckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      requestBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (bucket.count >= limit) {
      res.status(429).json({
        error: 'Rate limit exceeded. Please wait briefly before retrying.',
        correlationId: req.correlationId,
      });
      return;
    }

    bucket.count += 1;
    next();
  };
}

export function authenticate(req: Request, res: Response, next: NextFunction): void {
  const header = req.header('authorization');
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required', correlationId: req.correlationId });
    return;
  }
  const token = header.slice(7).trim();
  const decoded = verifyAccessToken(token);
  if (!decoded) {
    res.status(401).json({ error: 'Session expired or invalid token', correlationId: req.correlationId });
    return;
  }

  // Verify user still exists and load current role from DB
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.is_demo, r.name as role_name
       FROM users u
       JOIN user_roles ur ON ur.user_id = u.id
       JOIN roles r ON r.id = ur.role_id
       WHERE u.id = ? AND u.is_active = 1
       LIMIT 1`
    )
    .get(decoded.id) as
    | { id: number; email: string; full_name: string; is_demo: number; role_name: UserRole }
    | undefined;

  if (!row) {
    res.status(401).json({ error: 'Account unavailable', correlationId: req.correlationId });
    return;
  }

  req.user = {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role_name,
    isDemo: Boolean(row.is_demo),
  };
  next();
}

export function requireRole(...allowed: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required', correlationId: req.correlationId });
      return;
    }
    if (!allowed.includes(req.user.role)) {
      res.status(403).json({
        error: `Access denied. Requires role: ${allowed.join(' or ')}`,
        correlationId: req.correlationId,
      });
      return;
    }
    next();
  };
}

export function writeAuditLog(params: {
  userId?: number | null;
  action: string;
  resourceType: string;
  resourceId?: string | number | null;
  details?: Record<string, unknown>;
  correlationId?: string;
}): void {
  try {
    const db = getDb();
    db.prepare(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, details_json, correlation_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      params.userId ?? null,
      params.action,
      params.resourceType,
      params.resourceId != null ? String(params.resourceId) : null,
      JSON.stringify(params.details ?? {}),
      params.correlationId ?? null,
      new Date().toISOString()
    );
  } catch (err) {
    console.error('[audit_log_error]', err);
  }
}
