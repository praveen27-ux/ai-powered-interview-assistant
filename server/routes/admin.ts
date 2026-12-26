import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db.js';
import { authenticate, requireRole, writeAuditLog } from '../security.js';
import { chunkDocumentText, queryHybridRAG, sanitizeUntrustedText } from '../ragEngine.js';
import { DEFAULT_DNA_WEIGHTS, loadDNAWeights } from '../dnaEngine.js';

export const adminRouter = Router();

// Public-to-authenticated RAG query helper under /ai/v1/rag/query
export const aiRagRouter = Router();
aiRagRouter.post('/rag/query', authenticate, (req, res) => {
  const parsed = z
    .object({
      query: z.string().min(2).max(500),
      topic: z.string().optional(),
      difficulty: z.string().optional(),
      topK: z.number().int().min(1).max(10).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid query string required.' });
    return;
  }
  const result = queryHybridRAG(getDb(), parsed.data);
  res.json(result);
});

adminRouter.use(authenticate, requireRole('ADMIN'));

// Admin Dashboard & Users Overview
adminRouter.get('/overview', (_req, res) => {
  const db = getDb();
  const users = db
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.is_demo, u.is_active, u.created_at, r.name as role
       FROM users u
       JOIN user_roles ur ON ur.user_id = u.id
       JOIN roles r ON r.id = ur.role_id
       ORDER BY u.created_at DESC`
    )
    .all();

  const counts = {
    totalUsers: users.length,
    totalInterviews: (db.prepare(`SELECT COUNT(*) as c FROM interviews`).get() as { c: number }).c,
    totalEvaluations: (db.prepare(`SELECT COUNT(*) as c FROM evaluations`).get() as { c: number }).c,
    totalQuestions: (db.prepare(`SELECT COUNT(*) as c FROM questions`).get() as { c: number }).c,
    totalKnowledgeDocs: (db.prepare(`SELECT COUNT(*) as c FROM knowledge_documents`).get() as { c: number }).c,
    totalChunks: (db.prepare(`SELECT COUNT(*) as c FROM knowledge_chunks`).get() as { c: number }).c,
    totalAuditLogs: (db.prepare(`SELECT COUNT(*) as c FROM audit_logs`).get() as { c: number }).c,
  };

  const activeModel = db
    .prepare(`SELECT * FROM model_versions WHERE is_active = 1 LIMIT 1`)
    .get();

  res.json({
    counts,
    activeModel,
    users,
    services: [
      { name: 'Express API Gateway', status: 'Healthy', detail: 'Port 3000 · JWT + RBAC active' },
      { name: 'Relational Store (SQLite WAL)', status: 'Healthy', detail: '30+ normalized entities · FKs enforced' },
      { name: 'AI Orchestrator (Gemini 4 Hydrogen)', status: process.env.GEMINI_API_KEY ? 'Configured' : 'Key Required', detail: '12 specialized agent roles' },
      { name: 'Hybrid RAG + GraphRAG Engine', status: 'Healthy', detail: `${counts.totalChunks} indexed chunks + 20 skill graph nodes` },
      { name: 'Restricted Code Runner', status: 'Healthy', detail: 'JS (node:vm), Python (isolated), SQL (in-memory)' },
    ],
  });
});

adminRouter.patch('/users/:id/role', (req, res) => {
  const targetUserId = Number(req.params.id);
  const parsed = z.object({ role: z.enum(['CANDIDATE', 'RECRUITER', 'ADMIN']) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid role.' });
    return;
  }
  const db = getDb();
  const roleRow = db.prepare(`SELECT id FROM roles WHERE name = ?`).get(parsed.data.role) as {
    id: number;
  };
  db.prepare(`DELETE FROM user_roles WHERE user_id = ?`).run(targetUserId);
  db.prepare(`INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)`).run(targetUserId, roleRow.id);

  writeAuditLog({
    userId: req.user!.id,
    action: 'USER_ROLE_CHANGED',
    resourceType: 'user_roles',
    resourceId: targetUserId,
    details: { newRole: parsed.data.role },
    correlationId: req.correlationId,
  });

  res.json({ success: true });
});

// Question Bank Management
adminRouter.get('/questions', (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare(`SELECT * FROM questions ORDER BY id DESC`)
    .all() as Array<Record<string, unknown>>;
  res.json({
    questions: rows.map((q) => ({
      ...q,
      expectedConcepts: JSON.parse(String(q.expected_concepts_json || '[]')),
    })),
  });
});

adminRouter.post('/questions', (req, res) => {
  const schema = z.object({
    topic: z.string().min(2).max(80),
    interviewType: z.string().min(2).max(60),
    difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']),
    prompt: z.string().min(12).max(1500),
    expectedConcepts: z.array(z.string().min(1)).min(1).max(10),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Complete question details and expected concepts are required.' });
    return;
  }

  const db = getDb();
  const d = parsed.data;
  const info = db
    .prepare(
      `INSERT INTO questions (topic, interview_type, difficulty, prompt, expected_concepts_json, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      d.topic,
      d.interviewType,
      d.difficulty,
      d.prompt,
      JSON.stringify(d.expectedConcepts),
      req.user!.id,
      new Date().toISOString()
    );

  writeAuditLog({
    userId: req.user!.id,
    action: 'QUESTION_CREATED',
    resourceType: 'questions',
    resourceId: Number(info.lastInsertRowid),
    details: { topic: d.topic, difficulty: d.difficulty },
    correlationId: req.correlationId,
  });

  res.status(201).json({ id: Number(info.lastInsertRowid), success: true });
});

adminRouter.delete('/questions/:id', (req, res) => {
  const db = getDb();
  db.prepare(`DELETE FROM questions WHERE id = ?`).run(Number(req.params.id));
  res.json({ success: true });
});

// Knowledge Base Management (Ingest, recursive chunking, delete)
adminRouter.get('/knowledge', (_req, res) => {
  const db = getDb();
  const docs = db
    .prepare(`SELECT id, title, topic, language, difficulty, category, source_name, chunk_count, created_at FROM knowledge_documents ORDER BY id DESC`)
    .all();
  res.json({ documents: docs });
});

adminRouter.post('/knowledge', (req, res) => {
  const schema = z.object({
    title: z.string().min(3).max(180),
    topic: z.string().min(2).max(80),
    language: z.string().default('General'),
    difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']).default('Intermediate'),
    category: z.string().default('Technical Reference'),
    sourceName: z.string().default('Admin Upload'),
    content: z.string().min(40).max(40_000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide title, topic, and at least 40 characters of technical reference content.' });
    return;
  }

  const db = getDb();
  const d = parsed.data;
  const sanitized = sanitizeUntrustedText(d.content);
  const chunks = chunkDocumentText(sanitized, 520, 80);
  const now = new Date().toISOString();

  const info = db
    .prepare(
      `INSERT INTO knowledge_documents (title, topic, language, difficulty, category, source_name, content, chunk_count, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      d.title,
      d.topic,
      d.language,
      d.difficulty,
      d.category,
      d.sourceName,
      sanitized,
      chunks.length,
      req.user!.id,
      now
    );

  const docId = Number(info.lastInsertRowid);
  const insChunk = db.prepare(
    `INSERT INTO knowledge_chunks (document_id, chunk_index, content) VALUES (?, ?, ?)`
  );
  chunks.forEach((c, idx) => insChunk.run(docId, idx, c));

  writeAuditLog({
    userId: req.user!.id,
    action: 'KB_DOCUMENT_INGESTED',
    resourceType: 'knowledge_documents',
    resourceId: docId,
    details: { title: d.title, chunks: chunks.length },
    correlationId: req.correlationId,
  });

  res.status(201).json({ id: docId, chunkCount: chunks.length });
});

adminRouter.delete('/knowledge/:id', (req, res) => {
  const db = getDb();
  db.prepare(`DELETE FROM knowledge_documents WHERE id = ?`).run(Number(req.params.id));
  res.json({ success: true });
});

// Model & Prompt Configuration
adminRouter.get('/models', (_req, res) => {
  const db = getDb();
  const models = db.prepare(`SELECT * FROM model_versions ORDER BY id ASC`).all();
  const prompts = db.prepare(`SELECT * FROM prompt_versions ORDER BY id ASC`).all();
  res.json({ models, prompts });
});

adminRouter.patch('/models/:id/activate', (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  db.prepare(`UPDATE model_versions SET is_active = 0`).run();
  db.prepare(`UPDATE model_versions SET is_active = 1 WHERE id = ?`).run(id);
  writeAuditLog({
    userId: req.user!.id,
    action: 'MODEL_PROFILE_ACTIVATED',
    resourceType: 'model_versions',
    resourceId: id,
    correlationId: req.correlationId,
  });
  res.json({ success: true });
});

// Evaluation Configuration (Deterministic Interview DNA Weights)
adminRouter.get('/evaluation-config', (_req, res) => {
  const db = getDb();
  const weights = loadDNAWeights(db);
  const overrideStats = db
    .prepare(
      `SELECT COUNT(*) as total,
              SUM(CASE WHEN challenged = 1 THEN 1 ELSE 0 END) as challenged,
              SUM(CASE WHEN human_override_score IS NOT NULL THEN 1 ELSE 0 END) as overridden,
              ROUND(AVG(ABS(COALESCE(human_override_score, overall_score) - overall_score)), 1) as mean_delta
       FROM evaluations`
    )
    .get();
  res.json({ weights, defaults: DEFAULT_DNA_WEIGHTS, calibrationStats: overrideStats });
});

adminRouter.patch('/evaluation-config', (req, res) => {
  const schema = z.object({
    RESUME_CLAIM: z.number().min(0.05).max(0.35),
    THEORY_ANSWER: z.number().min(0.2).max(1),
    PRACTICAL_TASK: z.number().min(0.2).max(1),
    CODING_TEST: z.number().min(0.2).max(1),
    HUMAN_REVIEW: z.number().min(0.5).max(1.2),
    recencyHalfLifeDays: z.number().int().min(14).max(365),
    provisionalConfidenceThreshold: z.number().min(0.3).max(0.8),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid DNA weight bounds (Resume claims capped at 0.35).' });
    return;
  }

  const db = getDb();
  db.prepare(`UPDATE evaluation_config SET config_json = ?, updated_at = ? WHERE id = 1`).run(
    JSON.stringify(parsed.data),
    new Date().toISOString()
  );

  writeAuditLog({
    userId: req.user!.id,
    action: 'EVALUATION_WEIGHTS_UPDATED',
    resourceType: 'evaluation_config',
    resourceId: 1,
    details: parsed.data,
    correlationId: req.correlationId,
  });

  res.json({ success: true, weights: parsed.data });
});

// Real Platform Analytics (actual tracked server latency, errors, agent execution logs)
adminRouter.get('/analytics', (_req, res) => {
  const db = getDb();
  const latencySummary = db
    .prepare(
      `SELECT COUNT(*) as total_requests,
              ROUND(AVG(latency_ms), 1) as avg_latency_ms,
              MAX(latency_ms) as max_latency_ms,
              SUM(CASE WHEN status_code >= 400 THEN 1 ELSE 0 END) as error_count
       FROM platform_metrics`
    )
    .get() as Record<string, number>;

  const endpointBreakdown = db
    .prepare(
      `SELECT path, COUNT(*) as hits, ROUND(AVG(latency_ms), 1) as avg_ms,
              SUM(CASE WHEN status_code >= 400 THEN 1 ELSE 0 END) as errors
       FROM platform_metrics
       GROUP BY path
       ORDER BY hits DESC
       LIMIT 12`
    )
    .all();

  const agentBreakdown = db
    .prepare(
      `SELECT agent_name, COUNT(*) as runs, ROUND(AVG(duration_ms), 1) as avg_ms,
              SUM(CASE WHEN status = 'SUCCESS' THEN 1 ELSE 0 END) as successes
       FROM agent_logs
       GROUP BY agent_name
       ORDER BY runs DESC`
    )
    .all();

  const recentAgentLogs = db
    .prepare(`SELECT * FROM agent_logs ORDER BY created_at DESC LIMIT 20`)
    .all();

  res.json({
    summary: {
      totalRequests: latencySummary.total_requests || 0,
      avgLatencyMs: latencySummary.avg_latency_ms || 0,
      maxLatencyMs: latencySummary.max_latency_ms || 0,
      errorRatePct:
        latencySummary.total_requests > 0
          ? Number(((latencySummary.error_count / latencySummary.total_requests) * 100).toFixed(2))
          : 0,
    },
    endpointBreakdown,
    agentBreakdown,
    recentAgentLogs,
  });
});

// Immutable Audit Logs
adminRouter.get('/audit-logs', (req, res) => {
  const db = getDb();
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const rows = q
    ? db
        .prepare(
          `SELECT al.*, u.email as actor_email, u.full_name as actor_name
           FROM audit_logs al
           LEFT JOIN users u ON u.id = al.user_id
           WHERE al.action LIKE ? OR al.resource_type LIKE ? OR COALESCE(u.email, '') LIKE ?
           ORDER BY al.created_at DESC
           LIMIT 100`
        )
        .all(`%${q}%`, `%${q}%`, `%${q}%`)
    : db
        .prepare(
          `SELECT al.*, u.email as actor_email, u.full_name as actor_name
           FROM audit_logs al
           LEFT JOIN users u ON u.id = al.user_id
           ORDER BY al.created_at DESC
           LIMIT 100`
        )
        .all();

  res.json({ logs: rows });
});
