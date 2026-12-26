import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db.js';
import { authenticate, requireRole, writeAuditLog } from '../security.js';
import { recomputeCandidateDNA, recordAssessmentEvidence } from '../dnaEngine.js';

export const recruiterRouter = Router();

recruiterRouter.use(authenticate, requireRole('RECRUITER', 'ADMIN'));

// Recruiter Dashboard Analytics (real DB records)
recruiterRouter.get('/dashboard', (_req, res) => {
  const db = getDb();
  const totalJobs = (
    db.prepare(`SELECT COUNT(*) as c FROM job_roles WHERE status = 'ACTIVE'`).get() as { c: number }
  ).c;
  const totalInterviews = (
    db.prepare(`SELECT COUNT(*) as c FROM interviews`).get() as { c: number }
  ).c;
  const completedInterviews = (
    db.prepare(`SELECT COUNT(*) as c FROM interviews WHERE status = 'COMPLETED'`).get() as { c: number }
  ).c;
  const pendingChallenges = (
    db
      .prepare(`SELECT COUNT(*) as c FROM evaluations WHERE challenged = 1 AND human_override_score IS NULL`)
      .get() as { c: number }
  ).c;
  const consentedCandidates = (
    db
      .prepare(
        `SELECT COUNT(*) as c FROM candidate_profiles cp
         JOIN users u ON u.id = cp.user_id
         WHERE cp.recruiter_visibility_consent = 1 AND u.is_active = 1`
      )
      .get() as { c: number }
  ).c;

  const jobStats = db
    .prepare(
      `SELECT jr.id, jr.title, jr.department, jr.experience_level,
              (SELECT COUNT(*) FROM job_applications ja WHERE ja.job_role_id = jr.id) as match_count,
              (SELECT ROUND(AVG(ja.coverage_pct)) FROM job_applications ja WHERE ja.job_role_id = jr.id) as avg_coverage
       FROM job_roles jr
       WHERE jr.status = 'ACTIVE'
       ORDER BY jr.created_at DESC`
    )
    .all();

  const recentReviews = db
    .prepare(
      `SELECT e.id, e.overall_score, e.human_override_score, e.challenged, e.challenge_reason,
              iq.topic, iq.question_text, u.full_name as candidate_name, i.job_role_title, e.created_at
       FROM evaluations e
       JOIN interviews i ON i.id = e.interview_id
       JOIN users u ON u.id = i.user_id
       JOIN answers a ON a.id = e.answer_id
       JOIN interview_questions iq ON iq.id = a.interview_question_id
       ORDER BY e.challenged DESC, e.created_at DESC
       LIMIT 8`
    )
    .all();

  res.json({
    metrics: {
      activeJobs: totalJobs,
      consentedCandidates,
      totalInterviews,
      completionRatePct:
        totalInterviews > 0 ? Math.round((completedInterviews / totalInterviews) * 100) : 0,
      pendingChallenges,
    },
    jobStats,
    recentReviews,
  });
});

// Create Job Role
recruiterRouter.post('/jobs', (req, res) => {
  const schema = z.object({
    title: z.string().min(3).max(140),
    company: z.string().min(2).max(120),
    department: z.string().min(2).max(100),
    experienceLevel: z.string().min(2).max(80),
    location: z.string().min(2).max(100),
    description: z.string().min(20).max(5000),
    requirements: z
      .array(
        z.object({
          skillName: z.string().min(1),
          minScore: z.number().int().min(20).max(100),
          isMandatory: z.boolean().default(true),
        })
      )
      .min(1),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Complete job details and at least 1 skill requirement are needed.' });
    return;
  }

  const db = getDb();
  const d = parsed.data;
  const now = new Date().toISOString();
  const info = db
    .prepare(
      `INSERT INTO job_roles (recruiter_id, title, company, department, experience_level, location, description, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?)`
    )
    .run(
      req.user!.id,
      d.title,
      d.company,
      d.department,
      d.experienceLevel,
      d.location,
      d.description,
      now
    );

  const jobId = Number(info.lastInsertRowid);
  const insReq = db.prepare(
    `INSERT INTO job_requirements (job_role_id, skill_name, min_score, weight, is_mandatory) VALUES (?, ?, ?, 1.0, ?)`
  );
  for (const r of d.requirements) {
    insReq.run(jobId, r.skillName, r.minScore, r.isMandatory ? 1 : 0);
  }

  writeAuditLog({
    userId: req.user!.id,
    action: 'JOB_ROLE_CREATED',
    resourceType: 'job_roles',
    resourceId: jobId,
    details: { title: d.title },
    correlationId: req.correlationId,
  });

  res.status(201).json({ id: jobId, success: true });
});

recruiterRouter.delete('/jobs/:id', (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  db.prepare(`DELETE FROM job_roles WHERE id = ?`).run(id);
  writeAuditLog({
    userId: req.user!.id,
    action: 'JOB_ROLE_DELETED',
    resourceType: 'job_roles',
    resourceId: id,
    correlationId: req.correlationId,
  });
  res.json({ success: true });
});

// List Consented Candidates with Interview DNA snapshot
recruiterRouter.get('/candidates', (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT u.id, u.full_name, u.email, u.is_demo, u.created_at,
              cp.headline, cp.target_role, cp.experience_years, cp.location, cp.recruiter_visibility_consent
       FROM users u
       JOIN user_roles ur ON ur.user_id = u.id
       JOIN roles r ON r.id = ur.role_id
       LEFT JOIN candidate_profiles cp ON cp.user_id = u.id
       WHERE r.name = 'CANDIDATE' AND u.is_active = 1 AND COALESCE(cp.recruiter_visibility_consent, 1) = 1
       ORDER BY u.created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  const enriched = rows.map((c) => {
    const uid = Number(c.id);
    const dna = recomputeCandidateDNA(db, uid).filter((s) => s.evidenceCount > 0);
    const verified = dna.filter((s) => !s.provisional);
    const avgScore =
      verified.length > 0
        ? Math.round(verified.reduce((a, b) => a + b.score, 0) / verified.length)
        : 0;
    const interviews = db
      .prepare(`SELECT id, job_role_title, interview_type, status, overall_score, completed_at FROM interviews WHERE user_id = ? ORDER BY started_at DESC LIMIT 5`)
      .all(uid);

    return {
      ...c,
      verifiedSkillsCount: verified.length,
      provisionalSkillsCount: dna.filter((s) => s.provisional).length,
      avgVerifiedScore: avgScore,
      topSkills: dna.sort((a, b) => b.score - a.score).slice(0, 5),
      interviews,
    };
  });

  res.json({ candidates: enriched });
});

// Invitations & Interview Scheduling
recruiterRouter.get('/invitations', (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT ri.*, u.full_name as candidate_name, u.email as candidate_email, jr.title as job_title
       FROM recruiter_invitations ri
       JOIN users u ON u.id = ri.candidate_id
       LEFT JOIN job_roles jr ON jr.id = ri.job_role_id
       ORDER BY ri.created_at DESC`
    )
    .all();
  res.json({ invitations: rows });
});

recruiterRouter.post('/invitations', (req, res) => {
  const schema = z.object({
    candidateId: z.number().int(),
    jobRoleId: z.number().int().nullable().optional(),
    interviewType: z.string().min(2).max(60),
    scheduledFor: z.string().min(4).max(80),
    notes: z.string().max(500).default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Candidate, interview type, and schedule date are required.' });
    return;
  }

  const db = getDb();
  const d = parsed.data;
  const now = new Date().toISOString();

  // Check candidate consent
  const consent = db
    .prepare(`SELECT recruiter_visibility_consent FROM candidate_profiles WHERE user_id = ?`)
    .get(d.candidateId) as { recruiter_visibility_consent?: number } | undefined;
  if (consent && consent.recruiter_visibility_consent === 0) {
    res.status(403).json({ error: 'Candidate has disabled recruiter visibility consent.' });
    return;
  }

  const info = db
    .prepare(
      `INSERT INTO recruiter_invitations (recruiter_id, candidate_id, job_role_id, interview_type, scheduled_for, notes, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'INVITED', ?)`
    )
    .run(req.user!.id, d.candidateId, d.jobRoleId ?? null, d.interviewType, d.scheduledFor, d.notes, now);

  db.prepare(
    `INSERT INTO notifications (user_id, category, title, message, is_read, link_path, created_at)
     VALUES (?, 'INVITATION', 'Interview Scheduled by Recruiter', ?, 0, '/interview/setup', ?)`
  ).run(
    d.candidateId,
    `${req.user!.fullName} invited you to a ${d.interviewType} interview scheduled for ${d.scheduledFor}.`,
    now
  );

  writeAuditLog({
    userId: req.user!.id,
    action: 'INTERVIEW_INVITATION_SENT',
    resourceType: 'recruiter_invitations',
    resourceId: Number(info.lastInsertRowid),
    details: { candidateId: d.candidateId, interviewType: d.interviewType },
    correlationId: req.correlationId,
  });

  res.status(201).json({ id: Number(info.lastInsertRowid), success: true });
});

// Recruiter Assessment Review & Authorized Human Reviewer Score Override
recruiterRouter.get('/reviews', (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT e.id, e.interview_id, e.overall_score, e.human_override_score, e.human_override_notes,
              e.challenged, e.challenge_reason, e.confidence, e.model_version, e.created_at, e.reviewed_at,
              iq.topic, iq.difficulty, iq.question_text,
              a.answer_text,
              u.id as candidate_id, u.full_name as candidate_name, i.job_role_title
       FROM evaluations e
       JOIN answers a ON a.id = e.answer_id
       JOIN interview_questions iq ON iq.id = a.interview_question_id
       JOIN interviews i ON i.id = e.interview_id
       JOIN users u ON u.id = i.user_id
       LEFT JOIN candidate_profiles cp ON cp.user_id = u.id
       WHERE COALESCE(cp.recruiter_visibility_consent, 1) = 1
       ORDER BY e.challenged DESC, e.created_at DESC
       LIMIT 50`
    )
    .all();

  res.json({ reviews: rows });
});

recruiterRouter.post('/reviews/:evaluationId/override', (req, res) => {
  const evalId = Number(req.params.evaluationId);
  const schema = z.object({
    overrideScore: z.number().int().min(0).max(100),
    notes: z.string().min(5).max(1000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide an override score (0-100) and reviewer justification.' });
    return;
  }

  const db = getDb();
  const row = db
    .prepare(
      `SELECT e.id, i.user_id as candidate_id, iq.topic
       FROM evaluations e
       JOIN answers a ON a.id = e.answer_id
       JOIN interview_questions iq ON iq.id = a.interview_question_id
       JOIN interviews i ON i.id = e.interview_id
       WHERE e.id = ?`
    )
    .get(evalId) as { id: number; candidate_id: number; topic: string } | undefined;

  if (!row) {
    res.status(404).json({ error: 'Evaluation not found.' });
    return;
  }

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE evaluations
     SET human_override_score = ?, human_override_notes = ?, reviewed_by = ?, reviewed_at = ?
     WHERE id = ?`
  ).run(parsed.data.overrideScore, parsed.data.notes.trim(), req.user!.id, now, evalId);

  // Record highest-weight HUMAN_REVIEW (1.0x) evidence into Candidate Interview DNA!
  recordAssessmentEvidence(db, {
    userId: row.candidate_id,
    skillName: row.topic,
    sourceType: 'HUMAN_REVIEW',
    rawScore: parsed.data.overrideScore,
    confidence: 0.98,
    summary: `Authorized human reviewer calibration (${parsed.data.overrideScore}/100): ${parsed.data.notes.trim()}`,
    sourceRefId: `human_override:${evalId}`,
  });

  db.prepare(
    `INSERT INTO notifications (user_id, category, title, message, is_read, link_path, created_at)
     VALUES (?, 'REVIEW', 'Human Reviewer Score Calibration', ?, 0, '/dna', ?)`
  ).run(
    row.candidate_id,
    `Your ${row.topic} evaluation was calibrated by ${req.user!.fullName} to ${parsed.data.overrideScore}/100. Interview DNA updated.`,
    now
  );

  writeAuditLog({
    userId: req.user!.id,
    action: 'HUMAN_EVALUATION_OVERRIDE',
    resourceType: 'evaluations',
    resourceId: evalId,
    details: {
      candidateId: row.candidate_id,
      topic: row.topic,
      overrideScore: parsed.data.overrideScore,
    },
    correlationId: req.correlationId,
  });

  res.json({ success: true });
});
