import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db.js';
import {
  authenticate,
  generateRefreshToken,
  hashPassword,
  hashToken,
  signAccessToken,
  verifyPassword,
  writeAuditLog,
  type AuthUser,
  type UserRole,
} from '../security.js';

export const authRouter = Router();

const registerSchema = z.object({
  email: z.string().email().max(160),
  password: z.string().min(8).max(128),
  fullName: z.string().min(2).max(120),
  role: z.enum(['CANDIDATE', 'RECRUITER']).default('CANDIDATE'),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const claimAdminSchema = z.object({
  email: z.string().email().max(160),
  fullName: z.string().min(2).max(120),
  password: z.string().min(10).max(128),
});

function issueSessionTokens(user: AuthUser) {
  const db = getDb();
  const accessToken = signAccessToken(user);
  const refresh = generateRefreshToken();
  db.prepare(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at, revoked, created_at)
     VALUES (?, ?, ?, 0, ?)`
  ).run(user.id, refresh.hash, refresh.expiresAt, new Date().toISOString());

  return {
    accessToken,
    refreshToken: refresh.raw,
    user,
  };
}

function getAdminExists(): boolean {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.id FROM users u
       JOIN user_roles ur ON ur.user_id = u.id
       JOIN roles r ON r.id = ur.role_id
       WHERE r.name = 'ADMIN' AND u.is_active = 1
       LIMIT 1`
    )
    .get();
  return Boolean(row);
}

authRouter.get('/status', (_req, res) => {
  const adminConfigured = getAdminExists();
  const envAdminConfigured = Boolean(process.env.ADMIN_BOOTSTRAP_PASSWORD?.trim());
  res.json({
    adminClaimAvailable: !adminConfigured && !envAdminConfigured,
    adminConfigured,
    demoAccountsAvailable: true,
  });
});

authRouter.post('/claim-admin', (req, res) => {
  if (getAdminExists() || process.env.ADMIN_BOOTSTRAP_PASSWORD?.trim()) {
    res.status(409).json({
      error: 'Administrator account is already configured. Sign in using your admin credentials.',
    });
    return;
  }

  const parsed = claimAdminSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid email, name, and password (min 10 chars) required.' });
    return;
  }

  const db = getDb();
  const email = parsed.data.email.trim().toLowerCase();
  const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
  if (existing) {
    res.status(409).json({ error: 'An account with that email already exists.' });
    return;
  }

  const now = new Date().toISOString();
  const adminRole = db.prepare(`SELECT id FROM roles WHERE name = 'ADMIN'`).get() as { id: number };
  const passHash = hashPassword(parsed.data.password);

  const tx = db.transaction(() => {
    if (getAdminExists()) {
      throw new Error('ADMIN_ALREADY_CLAIMED');
    }
    const info = db
      .prepare(
        `INSERT INTO users (email, password_hash, full_name, is_demo, is_active, created_at, updated_at)
         VALUES (?, ?, ?, 0, 1, ?, ?)`
      )
      .run(email, passHash, parsed.data.fullName.trim(), now, now);
    const uid = Number(info.lastInsertRowid);
    db.prepare(`INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)`).run(uid, adminRole.id);
    return uid;
  });

  try {
    const userId = tx();
    const user: AuthUser = {
      id: userId,
      email,
      fullName: parsed.data.fullName.trim(),
      role: 'ADMIN',
      isDemo: false,
    };
    writeAuditLog({
      userId,
      action: 'ADMIN_BOOTSTRAP_CLAIMED',
      resourceType: 'users',
      resourceId: userId,
      details: { email },
      correlationId: req.correlationId,
    });
    res.status(201).json(issueSessionTokens(user));
  } catch (err) {
    res.status(409).json({
      error: err instanceof Error && err.message === 'ADMIN_ALREADY_CLAIMED'
        ? 'Admin account was already claimed.'
        : 'Unable to claim admin account.',
    });
  }
});

authRouter.post('/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Please enter a valid name, email, and password (at least 8 characters).',
    });
    return;
  }

  const db = getDb();
  const email = parsed.data.email.trim().toLowerCase();
  const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const now = new Date().toISOString();
  const roleRow = db
    .prepare(`SELECT id FROM roles WHERE name = ?`)
    .get(parsed.data.role) as { id: number };

  const info = db
    .prepare(
      `INSERT INTO users (email, password_hash, full_name, is_demo, is_active, created_at, updated_at)
       VALUES (?, ?, ?, 0, 1, ?, ?)`
    )
    .run(email, hashPassword(parsed.data.password), parsed.data.fullName.trim(), now, now);

  const userId = Number(info.lastInsertRowid);
  db.prepare(`INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)`).run(userId, roleRow.id);

  if (parsed.data.role === 'CANDIDATE') {
    db.prepare(`INSERT INTO candidate_profiles (user_id, updated_at) VALUES (?, ?)`).run(userId, now);
    db.prepare(
      `INSERT INTO notifications (user_id, category, title, message, is_read, link_path, created_at)
       VALUES (?, 'ONBOARDING', 'Welcome to INTERVIEWX AI', 'Upload your resume or launch an adaptive technical interview to initialize your Interview DNA.', 0, '/resume/upload', ?)`
    ).run(userId, now);
  } else {
    db.prepare(`INSERT INTO recruiter_profiles (user_id, updated_at) VALUES (?, ?)`).run(userId, now);
  }

  const user: AuthUser = {
    id: userId,
    email,
    fullName: parsed.data.fullName.trim(),
    role: parsed.data.role,
    isDemo: false,
  };

  writeAuditLog({
    userId,
    action: 'USER_REGISTERED',
    resourceType: 'users',
    resourceId: userId,
    details: { role: parsed.data.role },
    correlationId: req.correlationId,
  });

  res.status(201).json(issueSessionTokens(user));
});

authRouter.post('/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const db = getDb();
  const email = parsed.data.email.trim().toLowerCase();
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.password_hash, u.is_demo, u.is_active, r.name as role_name
       FROM users u
       JOIN user_roles ur ON ur.user_id = u.id
       JOIN roles r ON r.id = ur.role_id
       WHERE u.email = ?
       LIMIT 1`
    )
    .get(email) as
    | {
        id: number;
        email: string;
        full_name: string;
        password_hash: string;
        is_demo: number;
        is_active: number;
        role_name: UserRole;
      }
    | undefined;

  if (!row || !row.is_active) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  // Env-configured admin password overrides fallback hash if set
  let valid = verifyPassword(parsed.data.password, row.password_hash);
  if (
    !valid &&
    row.role_name === 'ADMIN' &&
    process.env.ADMIN_BOOTSTRAP_PASSWORD?.trim() &&
    parsed.data.password === process.env.ADMIN_BOOTSTRAP_PASSWORD.trim()
  ) {
    valid = true;
  }

  if (!valid) {
    writeAuditLog({
      userId: row.id,
      action: 'LOGIN_FAILED',
      resourceType: 'auth',
      details: { email },
      correlationId: req.correlationId,
    });
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const user: AuthUser = {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role_name,
    isDemo: Boolean(row.is_demo),
  };

  writeAuditLog({
    userId: user.id,
    action: 'LOGIN_SUCCESS',
    resourceType: 'auth',
    details: { role: user.role },
    correlationId: req.correlationId,
  });

  res.json(issueSessionTokens(user));
});

/**
 * Dedicated demo login strictly limited to seeded is_demo=1 Candidate & Recruiter profiles.
 */
authRouter.post('/demo', (req, res) => {
  const roleSchema = z.object({ role: z.enum(['CANDIDATE', 'RECRUITER']) });
  const parsed = roleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Demo role must be CANDIDATE or RECRUITER.' });
    return;
  }

  const db = getDb();
  const targetEmail =
    parsed.data.role === 'CANDIDATE'
      ? 'candidate@demo.interviewx.ai'
      : 'recruiter@demo.interviewx.ai';

  const row = db
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.is_demo, r.name as role_name
       FROM users u
       JOIN user_roles ur ON ur.user_id = u.id
       JOIN roles r ON r.id = ur.role_id
       WHERE u.email = ? AND u.is_demo = 1 AND u.is_active = 1
       LIMIT 1`
    )
    .get(targetEmail) as
    | { id: number; email: string; full_name: string; is_demo: number; role_name: UserRole }
    | undefined;

  if (!row) {
    res.status(404).json({ error: 'Demo profile unavailable.' });
    return;
  }

  const user: AuthUser = {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role_name,
    isDemo: true,
  };

  writeAuditLog({
    userId: user.id,
    action: 'DEMO_LOGIN',
    resourceType: 'auth',
    details: { role: user.role },
    correlationId: req.correlationId,
  });

  res.json(issueSessionTokens(user));
});

authRouter.post('/refresh', (req, res) => {
  const parsed = z.object({ refreshToken: z.string().min(10) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Refresh token required.' });
    return;
  }

  const db = getDb();
  const tokenHash = hashToken(parsed.data.refreshToken);
  const existing = db
    .prepare(
      `SELECT rt.id, rt.user_id, rt.expires_at, rt.revoked, u.email, u.full_name, u.is_demo, r.name as role_name
       FROM refresh_tokens rt
       JOIN users u ON u.id = rt.user_id
       JOIN user_roles ur ON ur.user_id = u.id
       JOIN roles r ON r.id = ur.role_id
       WHERE rt.token_hash = ?
       LIMIT 1`
    )
    .get(tokenHash) as
    | {
        id: number;
        user_id: number;
        expires_at: string;
        revoked: number;
        email: string;
        full_name: string;
        is_demo: number;
        role_name: UserRole;
      }
    | undefined;

  if (!existing || existing.revoked || Date.parse(existing.expires_at) <= Date.now()) {
    res.status(401).json({ error: 'Refresh token expired or revoked.' });
    return;
  }

  // Rotate refresh token (revoke old, issue new)
  db.prepare(`UPDATE refresh_tokens SET revoked = 1 WHERE id = ?`).run(existing.id);

  const user: AuthUser = {
    id: existing.user_id,
    email: existing.email,
    fullName: existing.full_name,
    role: existing.role_name,
    isDemo: Boolean(existing.is_demo),
  };

  res.json(issueSessionTokens(user));
});

authRouter.post('/logout', authenticate, (req, res) => {
  const db = getDb();
  if (req.body?.refreshToken && typeof req.body.refreshToken === 'string') {
    db.prepare(`UPDATE refresh_tokens SET revoked = 1 WHERE token_hash = ?`).run(
      hashToken(req.body.refreshToken)
    );
  }
  writeAuditLog({
    userId: req.user!.id,
    action: 'LOGOUT',
    resourceType: 'auth',
    correlationId: req.correlationId,
  });
  res.json({ success: true });
});

authRouter.post('/forgot-password', (req, res) => {
  const parsed = z.object({ email: z.string().email() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid email required.' });
    return;
  }
  const db = getDb();
  const user = db
    .prepare(`SELECT id FROM users WHERE email = ?`)
    .get(parsed.data.email.trim().toLowerCase()) as { id: number } | undefined;

  if (user) {
    const raw = crypto.randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + 30 * 60_000).toISOString();
    db.prepare(
      `INSERT INTO password_resets (user_id, token_hash, expires_at, used, created_at) VALUES (?, ?, ?, 0, ?)`
    ).run(user.id, hashToken(raw), expiresAt, new Date().toISOString());
    writeAuditLog({
      userId: user.id,
      action: 'PASSWORD_RESET_REQUESTED',
      resourceType: 'auth',
      correlationId: req.correlationId,
    });
  }

  // Uniform response prevents email enumeration
  res.json({
    success: true,
    message: 'If an account matches that address, a password reset link has been queued.',
  });
});

authRouter.get('/me', authenticate, (req, res) => {
  const db = getDb();
  const user = req.user!;
  const candidateProfile = db
    .prepare(`SELECT * FROM candidate_profiles WHERE user_id = ?`)
    .get(user.id);
  const recruiterProfile = db
    .prepare(`SELECT * FROM recruiter_profiles WHERE user_id = ?`)
    .get(user.id);

  res.json({
    user,
    candidateProfile: candidateProfile ?? null,
    recruiterProfile: recruiterProfile ?? null,
  });
});

authRouter.patch('/me', authenticate, (req, res) => {
  const schema = z.object({
    fullName: z.string().min(2).max(120).optional(),
    headline: z.string().max(180).optional(),
    bio: z.string().max(1200).optional(),
    targetRole: z.string().max(120).optional(),
    experienceYears: z.number().min(0).max(50).optional(),
    location: z.string().max(120).optional(),
    githubUrl: z.string().max(240).optional(),
    linkedinUrl: z.string().max(240).optional(),
    preferredLanguage: z.enum(['English', 'Telugu']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile fields.' });
    return;
  }

  const db = getDb();
  const now = new Date().toISOString();
  const d = parsed.data;

  if (d.fullName) {
    db.prepare(`UPDATE users SET full_name = ?, updated_at = ? WHERE id = ?`).run(
      d.fullName.trim(),
      now,
      req.user!.id
    );
  }

  db.prepare(
    `INSERT INTO candidate_profiles (user_id, headline, bio, target_role, experience_years, location, github_url, linkedin_url, preferred_language, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       headline = COALESCE(?, headline),
       bio = COALESCE(?, bio),
       target_role = COALESCE(?, target_role),
       experience_years = COALESCE(?, experience_years),
       location = COALESCE(?, location),
       github_url = COALESCE(?, github_url),
       linkedin_url = COALESCE(?, linkedin_url),
       preferred_language = COALESCE(?, preferred_language),
       updated_at = ?`
  ).run(
    req.user!.id,
    d.headline ?? '',
    d.bio ?? '',
    d.targetRole ?? 'Software Engineer',
    d.experienceYears ?? 0,
    d.location ?? '',
    d.githubUrl ?? '',
    d.linkedinUrl ?? '',
    d.preferredLanguage ?? 'English',
    now,
    d.headline ?? null,
    d.bio ?? null,
    d.targetRole ?? null,
    d.experienceYears ?? null,
    d.location ?? null,
    d.githubUrl ?? null,
    d.linkedinUrl ?? null,
    d.preferredLanguage ?? null,
    now
  );

  writeAuditLog({
    userId: req.user!.id,
    action: 'PROFILE_UPDATED',
    resourceType: 'candidate_profiles',
    resourceId: req.user!.id,
    correlationId: req.correlationId,
  });

  const updatedProfile = db
    .prepare(`SELECT * FROM candidate_profiles WHERE user_id = ?`)
    .get(req.user!.id);
  res.json({ success: true, candidateProfile: updatedProfile });
});
