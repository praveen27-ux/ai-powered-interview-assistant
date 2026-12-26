import { Router } from 'express';
import multer from 'multer';
import mammoth from 'mammoth';
import { z } from 'zod';
import { getDb } from '../db.js';
import { authenticate, writeAuditLog } from '../security.js';
import {
  loadDNAWeights,
  recomputeCandidateDNA,
  recordAssessmentEvidence,
} from '../dnaEngine.js';
import {
  runJobMatchingAgent,
  runLearningCoachAgent,
  runResumeIntelligenceAgent,
} from '../aiOrchestrator.js';
import { queryHybridRAG, sanitizeUntrustedText } from '../ragEngine.js';

export const candidateRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max
});

async function extractTextFromUploadedFile(file: Express.Multer.File): Promise<string> {
  const lower = file.originalname.toLowerCase();
  if (lower.endsWith('.docx')) {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    return result.value;
  }
  if (lower.endsWith('.pdf')) {
    // Dynamically import pdf-parse to avoid side effects
    const pdfParseModule = await import('pdf-parse');
    const pdfParse = (pdfParseModule as unknown as { default?: (buf: Buffer) => Promise<{ text: string }> }).default
      ?? (pdfParseModule as unknown as (buf: Buffer) => Promise<{ text: string }>);
    const parsed = await pdfParse(file.buffer);
    return parsed.text;
  }
  if (lower.endsWith('.txt') || lower.endsWith('.md')) {
    return file.buffer.toString('utf8');
  }
  throw new Error('Unsupported file format. Please upload PDF, DOCX, TXT, or MD.');
}

// Candidate Dashboard Overview (100% real DB metrics)
candidateRouter.get('/dashboard', authenticate, (req, res) => {
  const db = getDb();
  const uid = req.user!.id;
  const dna = recomputeCandidateDNA(db, uid);
  const assessed = dna.filter((s) => s.evidenceCount > 0);
  const verified = assessed.filter((s) => !s.provisional);
  const avgScore =
    verified.length > 0
      ? Math.round(verified.reduce((acc, s) => acc + s.score, 0) / verified.length)
      : assessed.length > 0
        ? Math.round(assessed.reduce((acc, s) => acc + s.score, 0) / assessed.length)
        : 0;

  const interviews = db
    .prepare(
      `SELECT id, job_role_title, interview_type, difficulty, status, overall_score, started_at, completed_at
       FROM interviews WHERE user_id = ? ORDER BY started_at DESC LIMIT 6`
    )
    .all(uid);

  const codingCount = (
    db.prepare(`SELECT COUNT(*) as c FROM coding_submissions WHERE user_id = ?`).get(uid) as {
      c: number;
    }
  ).c;

  const tasks = db
    .prepare(
      `SELECT id, skill_name, title, task_type, estimated_minutes, due_label, completed
       FROM learning_tasks WHERE user_id = ? ORDER BY completed ASC, id DESC LIMIT 6`
    )
    .all(uid);

  const latestResume = db
    .prepare(
      `SELECT id, file_name, completeness_score, extraction_confidence, created_at
       FROM resumes WHERE user_id = ? ORDER BY created_at DESC LIMIT 1`
    )
    .get(uid);

  const invitations = db
    .prepare(
      `SELECT ri.id, ri.interview_type, ri.scheduled_for, ri.status, ri.notes, jr.title as job_title, u.full_name as recruiter_name
       FROM recruiter_invitations ri
       LEFT JOIN job_roles jr ON jr.id = ri.job_role_id
       JOIN users u ON u.id = ri.recruiter_id
       WHERE ri.candidate_id = ?
       ORDER BY ri.created_at DESC LIMIT 5`
    )
    .all(uid);

  res.json({
    metrics: {
      overallDnaScore: avgScore,
      verifiedSkillsCount: verified.length,
      provisionalSkillsCount: assessed.filter((s) => s.provisional).length,
      interviewsCompleted: (
        db
          .prepare(`SELECT COUNT(*) as c FROM interviews WHERE user_id = ? AND status = 'COMPLETED'`)
          .get(uid) as { c: number }
      ).c,
      codingSubmissions: codingCount,
      openLearningTasks: (
        db
          .prepare(`SELECT COUNT(*) as c FROM learning_tasks WHERE user_id = ? AND completed = 0`)
          .get(uid) as { c: number }
      ).c,
    },
    topSkills: assessed.sort((a, b) => b.score - a.score).slice(0, 6),
    skillGaps: assessed.filter((s) => s.needsReassessment).slice(0, 5),
    recentInterviews: interviews,
    learningTasks: tasks,
    latestResume: latestResume ?? null,
    invitations,
  });
});

// Resumes list
candidateRouter.get('/resumes', authenticate, (req, res) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, file_name, mime_type, file_size, parsed_json, completeness_score, extraction_confidence, user_corrections_json, created_at, updated_at
       FROM resumes WHERE user_id = ? ORDER BY created_at DESC`
    )
    .all(req.user!.id) as Array<Record<string, unknown>>;

  res.json({
    resumes: rows.map((r) => ({
      ...r,
      parsed: JSON.parse(String(r.parsed_json || '{}')),
      corrections: JSON.parse(String(r.user_corrections_json || '{}')),
    })),
  });
});

// Resume Upload & AI Intelligence Parsing
candidateRouter.post('/resumes/upload', authenticate, upload.single('file'), async (req, res) => {
  try {
    let rawText = '';
    let fileName = 'pasted-resume.txt';
    let mimeType = 'text/plain';
    let fileSize = 0;

    if (req.file) {
      fileName = req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
      mimeType = req.file.mimetype;
      fileSize = req.file.size;
      rawText = await extractTextFromUploadedFile(req.file);
    } else if (typeof req.body?.resumeText === 'string' && req.body.resumeText.trim().length >= 30) {
      rawText = req.body.resumeText.trim();
      fileName =
        typeof req.body.fileName === 'string' && req.body.fileName.trim()
          ? req.body.fileName.trim()
          : 'Submitted_Resume.txt';
      fileSize = Buffer.byteLength(rawText, 'utf8');
    } else {
      res.status(400).json({
        error: 'Upload a PDF/DOCX/TXT resume file or paste at least 30 characters of resume text.',
      });
      return;
    }

    const sanitized = sanitizeUntrustedText(rawText);
    const targetRole =
      typeof req.body?.targetRole === 'string' ? req.body.targetRole : 'Software Engineer';

    const parsed = await runResumeIntelligenceAgent({
      rawText: sanitized,
      targetRole,
      correlationId: req.correlationId,
    });

    const db = getDb();
    const now = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO resumes (user_id, file_name, mime_type, file_size, raw_text, parsed_json, completeness_score, extraction_confidence, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.user!.id,
        fileName,
        mimeType,
        fileSize,
        sanitized,
        JSON.stringify(parsed),
        Math.max(0, Math.min(100, Math.round(parsed.completenessScore))),
        Math.max(0.2, Math.min(1, Number(parsed.extractionConfidence) || 0.8)),
        now,
        now
      );

    const resumeId = Number(info.lastInsertRowid);
    for (const sk of parsed.skills) {
      db.prepare(
        `INSERT INTO extracted_skills (resume_id, skill_name, category, confidence, verified_by_user)
         VALUES (?, ?, ?, ?, 0)`
      ).run(resumeId, sk.name, sk.category, sk.confidence);

      // Record strictly as RESUME_CLAIM (0.15 weight, provisional until verified!)
      recordAssessmentEvidence(db, {
        userId: req.user!.id,
        skillName: sk.name,
        sourceType: 'RESUME_CLAIM',
        rawScore: Math.round(Math.min(72, 45 + sk.confidence * 25)),
        confidence: Math.min(0.8, sk.confidence),
        summary: `Extracted from resume "${fileName}" (awaiting technical verification)`,
        sourceRefId: `resume:${resumeId}`,
      });
    }

    db.prepare(
      `INSERT INTO notifications (user_id, category, title, message, is_read, link_path, created_at)
       VALUES (?, 'RESUME', 'Resume Analysis Complete', ?, 0, '/resume/report', ?)`
    ).run(
      req.user!.id,
      `Extracted ${parsed.skills.length} skills from ${fileName}. Resume claims are marked Provisional in Interview DNA until verified.`,
      now
    );

    writeAuditLog({
      userId: req.user!.id,
      action: 'RESUME_UPLOADED_AND_PARSED',
      resourceType: 'resumes',
      resourceId: resumeId,
      details: { fileName, skillsExtracted: parsed.skills.length },
      correlationId: req.correlationId,
    });

    res.status(201).json({
      id: resumeId,
      fileName,
      completenessScore: parsed.completenessScore,
      extractionConfidence: parsed.extractionConfidence,
      parsed,
    });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Resume parsing failed.',
      correlationId: req.correlationId,
    });
  }
});

// User corrections to extracted resume information
candidateRouter.patch('/resumes/:id/corrections', authenticate, (req, res) => {
  const resumeId = Number(req.params.id);
  const schema = z.object({
    summary: z.string().max(1500).optional(),
    skills: z.array(z.object({ name: z.string(), category: z.string(), confidence: z.number() })).optional(),
    notes: z.string().max(1000).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid correction payload.' });
    return;
  }

  const db = getDb();
  const row = db
    .prepare(`SELECT id, parsed_json FROM resumes WHERE id = ? AND user_id = ?`)
    .get(resumeId, req.user!.id) as { id: number; parsed_json: string } | undefined;

  if (!row) {
    res.status(404).json({ error: 'Resume not found.' });
    return;
  }

  const currentParsed = JSON.parse(row.parsed_json) as Record<string, unknown>;
  const updatedParsed = {
    ...currentParsed,
    ...(parsed.data.summary ? { summary: parsed.data.summary } : {}),
    ...(parsed.data.skills ? { skills: parsed.data.skills } : {}),
  };

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE resumes SET parsed_json = ?, user_corrections_json = ?, updated_at = ? WHERE id = ?`
  ).run(JSON.stringify(updatedParsed), JSON.stringify(parsed.data), now, resumeId);

  writeAuditLog({
    userId: req.user!.id,
    action: 'RESUME_CORRECTED',
    resourceType: 'resumes',
    resourceId: resumeId,
    correlationId: req.correlationId,
  });

  res.json({ success: true, parsed: updatedParsed });
});

// Deterministic Interview DNA endpoint
candidateRouter.get('/dna', authenticate, (req, res) => {
  const db = getDb();
  const uid = req.user!.id;
  const skills = recomputeCandidateDNA(db, uid);
  const weights = loadDNAWeights(db);

  const evidenceLog = db
    .prepare(
      `SELECT ae.id, s.name as skillName, ae.source_type as sourceType, ae.raw_score as rawScore,
              ae.confidence, ae.summary, ae.created_at as createdAt
       FROM assessment_evidence ae
       JOIN skills s ON s.id = ae.skill_id
       WHERE ae.user_id = ?
       ORDER BY ae.created_at DESC
       LIMIT 40`
    )
    .all(uid);

  // Build historical progression points chronologically
  const historyRows = db
    .prepare(
      `SELECT substr(created_at, 1, 10) as day, ROUND(AVG(raw_score)) as avgScore, COUNT(*) as count
       FROM assessment_evidence
       WHERE user_id = ? AND source_type != 'RESUME_CLAIM'
       GROUP BY substr(created_at, 1, 10)
       ORDER BY day ASC`
    )
    .all(uid);

  res.json({
    weights,
    skills,
    coreSkills: skills.slice(0, 15),
    evidenceLog,
    historicalProgress: historyRows,
  });
});

// Interactive Skill Knowledge Graph + GraphRAG Query Explorer
candidateRouter.get('/graph', authenticate, (req, res) => {
  const db = getDb();
  const uid = req.user!.id;
  const dnaList = recomputeCandidateDNA(db, uid);
  const dnaById = new Map(dnaList.map((d) => [d.skillId, d]));

  const nodes = (
    db.prepare(`SELECT id, name, category, is_core, description FROM skills ORDER BY id ASC`).all() as Array<{
      id: number;
      name: string;
      category: string;
      is_core: number;
      description: string;
    }>
  ).map((s) => {
    const d = dnaById.get(s.id);
    return {
      ...s,
      score: d?.score ?? 0,
      confidence: d?.confidence ?? 0,
      provisional: d?.provisional ?? true,
      level: d?.level ?? 'Unverified (Provisional)',
      evidenceCount: d?.evidenceCount ?? 0,
    };
  });

  const edges = db
    .prepare(
      `SELECT se.id, se.source_skill_id as sourceId, s1.name as sourceName,
              se.target_skill_id as targetId, s2.name as targetName, se.relation_type as relation
       FROM skill_edges se
       JOIN skills s1 ON s1.id = se.source_skill_id
       JOIN skills s2 ON s2.id = se.target_skill_id`
    )
    .all();

  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const ragPreview = query ? queryHybridRAG(db, { query, topK: 4 }) : null;

  res.json({ nodes, edges, ragPreview });
});

// Personalized Learning Coach
candidateRouter.get('/learning', authenticate, (req, res) => {
  const db = getDb();
  const uid = req.user!.id;
  const dna = recomputeCandidateDNA(db, uid);
  const recommendations = db
    .prepare(
      `SELECT * FROM learning_recommendations WHERE user_id = ? ORDER BY created_at DESC LIMIT 3`
    )
    .all(uid) as Array<Record<string, unknown>>;

  const tasks = db
    .prepare(`SELECT * FROM learning_tasks WHERE user_id = ? ORDER BY completed ASC, id DESC`)
    .all(uid);

  const completedCount = (tasks as Array<{ completed: number }>).filter((t) => t.completed === 1).length;

  res.json({
    gaps: dna.filter((s) => s.evidenceCount > 0 && s.needsReassessment),
    recommendations: recommendations.map((r) => ({
      ...r,
      roadmap: JSON.parse(String(r.roadmap_json || '[]')),
    })),
    tasks,
    progressPct: tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0,
  });
});

candidateRouter.post('/learning/generate', authenticate, async (req, res) => {
  try {
    const db = getDb();
    const uid = req.user!.id;
    const dna = recomputeCandidateDNA(db, uid);
    const profile = db
      .prepare(`SELECT target_role FROM candidate_profiles WHERE user_id = ?`)
      .get(uid) as { target_role?: string } | undefined;

    const gaps = dna
      .filter((s) => s.evidenceCount > 0)
      .sort((a, b) => a.score - b.score)
      .slice(0, 6);

    const summary =
      gaps.length > 0
        ? gaps
            .map(
              (g) =>
                `${g.skillName}: ${g.score}% (${g.level}, confidence ${Math.round(g.confidence * 100)}%, reason: ${g.reassessmentReason || 'active'})`
            )
            .join('\n')
        : 'New candidate with no verified assessments yet; prioritize DSA, SQL, Java/JavaScript fundamentals, and System Design.';

    const plan = await runLearningCoachAgent({
      dnaGapsSummary: summary,
      targetRole: profile?.target_role || 'Software Engineer',
      correlationId: req.correlationId,
    });

    const now = new Date().toISOString();
    const currentFocus = dna.find(
      (s) => s.skillName.toLowerCase() === plan.focusSkill.toLowerCase()
    );
    const recInfo = db
      .prepare(
        `INSERT INTO learning_recommendations (user_id, focus_skill, current_score, target_score, rationale, roadmap_json, created_at)
         VALUES (?, ?, ?, 85, ?, ?, ?)`
      )
      .run(
        uid,
        plan.focusSkill,
        currentFocus?.score ?? 45,
        plan.rationale,
        JSON.stringify(plan.roadmap),
        now
      );

    const insTask = db.prepare(
      `INSERT INTO learning_tasks (user_id, recommendation_id, skill_name, title, task_type, estimated_minutes, due_label, completed, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`
    );
    for (const t of plan.tasks) {
      insTask.run(
        uid,
        recInfo.lastInsertRowid,
        t.skillName,
        t.title,
        t.taskType,
        t.estimatedMinutes,
        t.dueLabel,
        now
      );
    }

    res.status(201).json({
      recommendationId: Number(recInfo.lastInsertRowid),
      ...plan,
    });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Unable to generate learning plan.',
      correlationId: req.correlationId,
    });
  }
});

candidateRouter.patch('/learning/tasks/:id', authenticate, (req, res) => {
  const id = Number(req.params.id);
  const completed = req.body?.completed ? 1 : 0;
  const db = getDb();
  const task = db
    .prepare(`SELECT id, skill_name FROM learning_tasks WHERE id = ? AND user_id = ?`)
    .get(id, req.user!.id) as { id: number; skill_name: string } | undefined;
  if (!task) {
    res.status(404).json({ error: 'Learning task not found.' });
    return;
  }
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE learning_tasks SET completed = ?, completed_at = ? WHERE id = ?`
  ).run(completed, completed ? now : null, id);

  res.json({ success: true, id, completed: Boolean(completed) });
});

// Job Matching (Deterministic Coverage % — explicitly not a hiring probability)
candidateRouter.get('/jobs', authenticate, (_req, res) => {
  const db = getDb();
  const jobs = db
    .prepare(`SELECT * FROM job_roles WHERE status = 'ACTIVE' ORDER BY created_at DESC`)
    .all() as Array<Record<string, unknown>>;

  const reqStmt = db.prepare(`SELECT * FROM job_requirements WHERE job_role_id = ?`);
  res.json({
    jobs: jobs.map((j) => ({
      ...j,
      requirements: reqStmt.all(j.id),
    })),
  });
});

candidateRouter.post('/jobs/match', authenticate, async (req, res) => {
  try {
    const schema = z.object({
      jobRoleId: z.number().int().optional(),
      customTitle: z.string().max(160).optional(),
      customDescription: z.string().max(8000).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide either a jobRoleId or a custom job description.' });
      return;
    }

    const db = getDb();
    const uid = req.user!.id;
    const dna = recomputeCandidateDNA(db, uid);
    const dnaMap = new Map(dna.map((s) => [s.skillName.toLowerCase(), s]));

    let title = parsed.data.customTitle || 'Custom Target Role';
    let description = parsed.data.customDescription || '';
    let requirements: Array<{ skillName: string; targetScore: number; priority: string }> = [];
    let preparationPlan: string[] = [];
    let recommendedInterviewTopics: string[] = [];

    if (parsed.data.jobRoleId) {
      const job = db
        .prepare(`SELECT * FROM job_roles WHERE id = ?`)
        .get(parsed.data.jobRoleId) as { id: number; title: string; description: string } | undefined;
      if (!job) {
        res.status(404).json({ error: 'Job role not found.' });
        return;
      }
      title = job.title;
      description = job.description;
      const dbReqs = db
        .prepare(`SELECT skill_name, min_score, is_mandatory FROM job_requirements WHERE job_role_id = ?`)
        .all(job.id) as Array<{ skill_name: string; min_score: number; is_mandatory: number }>;

      requirements = dbReqs.map((r) => ({
        skillName: r.skill_name,
        targetScore: r.min_score,
        priority: r.is_mandatory ? 'Required' : 'Preferred',
      }));
    } else if (description.trim().length >= 25) {
      const aiExtracted = await runJobMatchingAgent({
        jobTitle: title,
        jobDescription: description,
        candidateDnaJson: JSON.stringify(dna.filter((s) => s.evidenceCount > 0)),
        correlationId: req.correlationId,
      });
      requirements = aiExtracted.extractedRequirements;
      preparationPlan = aiExtracted.preparationPlan;
      recommendedInterviewTopics = aiExtracted.recommendedInterviewTopics;
    } else {
      res.status(400).json({ error: 'Paste at least 25 characters of job description text.' });
      return;
    }

    // Deterministic skill coverage calculation
    const breakdown = requirements.map((reqItem) => {
      const match = dnaMap.get(reqItem.skillName.toLowerCase());
      const currentScore = match?.score ?? 0;
      const provisional = match ? match.provisional : true;
      const met = !provisional && currentScore >= reqItem.targetScore;
      const gap = Math.max(0, reqItem.targetScore - currentScore);
      return {
        skillName: reqItem.skillName,
        priority: reqItem.priority,
        targetScore: reqItem.targetScore,
        currentScore,
        provisional,
        status: met ? 'MET' : provisional && currentScore > 0 ? 'PROVISIONAL' : 'GAP',
        gap,
      };
    });

    const totalRatio = breakdown.reduce(
      (acc, b) => acc + Math.min(1, (b.provisional ? b.currentScore * 0.5 : b.currentScore) / Math.max(1, b.targetScore)),
      0
    );
    const skillCoveragePct =
      breakdown.length > 0 ? Math.round((totalRatio / breakdown.length) * 100) : 0;

    const missingRequirements = breakdown
      .filter((b) => b.status !== 'MET')
      .map((b) => `${b.skillName} (${b.provisional ? 'Provisional — verify in interview' : `current ${b.currentScore}% vs target ${b.targetScore}%`})`);

    if (preparationPlan.length === 0) {
      preparationPlan = breakdown
        .filter((b) => b.status !== 'MET')
        .slice(0, 4)
        .map(
          (b) =>
            `Strengthen ${b.skillName}: close ${b.gap}-point gap toward ${b.targetScore}% via targeted mock interview and sandbox drill.`
        );
    }
    if (recommendedInterviewTopics.length === 0) {
      recommendedInterviewTopics = breakdown
        .filter((b) => b.status !== 'MET')
        .map((b) => b.skillName)
        .slice(0, 4);
      if (recommendedInterviewTopics.length === 0) {
        recommendedInterviewTopics = breakdown.map((b) => b.skillName).slice(0, 3);
      }
    }

    if (parsed.data.jobRoleId) {
      db.prepare(
        `INSERT INTO job_applications (job_role_id, candidate_id, coverage_pct, status, created_at) VALUES (?, ?, ?, 'MATCHED', ?)`
      ).run(parsed.data.jobRoleId, uid, skillCoveragePct, new Date().toISOString());
    }

    res.json({
      jobTitle: title,
      skillCoveragePct,
      disclaimer:
        'Skill coverage measures deterministic alignment between your verified Interview DNA and stated job requirements. It is NOT a hiring probability.',
      breakdown,
      missingRequirements,
      preparationPlan,
      recommendedInterviewTopics,
    });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Job matching failed.',
      correlationId: req.correlationId,
    });
  }
});

// Notifications
candidateRouter.get('/notifications', authenticate, (req, res) => {
  const db = getDb();
  const rows = db
    .prepare(`SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 40`)
    .all(req.user!.id);
  res.json({ notifications: rows });
});

candidateRouter.patch('/notifications/:id/read', authenticate, (req, res) => {
  const db = getDb();
  db.prepare(`UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?`).run(
    Number(req.params.id),
    req.user!.id
  );
  res.json({ success: true });
});

candidateRouter.post('/notifications/read-all', authenticate, (req, res) => {
  const db = getDb();
  db.prepare(`UPDATE notifications SET is_read = 1 WHERE user_id = ?`).run(req.user!.id);
  res.json({ success: true });
});

// Privacy & Consent Management
candidateRouter.get('/privacy', authenticate, (req, res) => {
  const db = getDb();
  const profile = db
    .prepare(
      `SELECT recruiter_visibility_consent, voice_recording_consent, audio_retention_days, updated_at
       FROM candidate_profiles WHERE user_id = ?`
    )
    .get(req.user!.id) as Record<string, unknown> | undefined;

  res.json({
    recruiterVisibilityConsent: Boolean(profile?.recruiter_visibility_consent ?? 1),
    voiceRecordingConsent: Boolean(profile?.voice_recording_consent ?? 0),
    audioRetentionDays: Number(profile?.audio_retention_days ?? 7),
    updatedAt: profile?.updated_at ?? null,
  });
});

candidateRouter.patch('/privacy', authenticate, (req, res) => {
  const schema = z.object({
    recruiterVisibilityConsent: z.boolean().optional(),
    voiceRecordingConsent: z.boolean().optional(),
    audioRetentionDays: z.number().int().min(0).max(90).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid privacy settings.' });
    return;
  }

  const db = getDb();
  const now = new Date().toISOString();
  const d = parsed.data;
  db.prepare(
    `INSERT INTO candidate_profiles (user_id, recruiter_visibility_consent, voice_recording_consent, audio_retention_days, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       recruiter_visibility_consent = COALESCE(?, recruiter_visibility_consent),
       voice_recording_consent = COALESCE(?, voice_recording_consent),
       audio_retention_days = COALESCE(?, audio_retention_days),
       updated_at = ?`
  ).run(
    req.user!.id,
    d.recruiterVisibilityConsent ? 1 : 0,
    d.voiceRecordingConsent ? 1 : 0,
    d.audioRetentionDays ?? 7,
    now,
    d.recruiterVisibilityConsent === undefined ? null : d.recruiterVisibilityConsent ? 1 : 0,
    d.voiceRecordingConsent === undefined ? null : d.voiceRecordingConsent ? 1 : 0,
    d.audioRetentionDays ?? null,
    now
  );

  writeAuditLog({
    userId: req.user!.id,
    action: 'PRIVACY_CONSENT_UPDATED',
    resourceType: 'candidate_profiles',
    resourceId: req.user!.id,
    details: d,
    correlationId: req.correlationId,
  });

  res.json({ success: true });
});

candidateRouter.get('/privacy/export', authenticate, (req, res) => {
  const db = getDb();
  const uid = req.user!.id;
  const exportBundle = {
    exportedAt: new Date().toISOString(),
    user: req.user,
    profile: db.prepare(`SELECT * FROM candidate_profiles WHERE user_id = ?`).get(uid),
    resumes: db.prepare(`SELECT id, file_name, completeness_score, created_at FROM resumes WHERE user_id = ?`).all(uid),
    dna: recomputeCandidateDNA(db, uid).filter((s) => s.evidenceCount > 0),
    interviews: db.prepare(`SELECT id, job_role_title, interview_type, status, overall_score, started_at FROM interviews WHERE user_id = ?`).all(uid),
  };
  writeAuditLog({
    userId: uid,
    action: 'PERSONAL_DATA_EXPORTED',
    resourceType: 'users',
    resourceId: uid,
    correlationId: req.correlationId,
  });
  res.json(exportBundle);
});

candidateRouter.delete('/privacy/account', authenticate, (req, res) => {
  if (req.user!.isDemo) {
    res.status(400).json({ error: 'Shared demo profiles cannot be permanently deleted. Register a personal account to test full erasure.' });
    return;
  }
  const db = getDb();
  writeAuditLog({
    userId: req.user!.id,
    action: 'ACCOUNT_DELETED_BY_USER',
    resourceType: 'users',
    resourceId: req.user!.id,
    correlationId: req.correlationId,
  });
  db.prepare(`DELETE FROM users WHERE id = ?`).run(req.user!.id);
  res.json({ success: true });
});
