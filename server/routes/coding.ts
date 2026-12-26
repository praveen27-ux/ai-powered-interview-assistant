import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db.js';
import { authenticate } from '../security.js';
import { executeSandboxedCode, type TestCase } from '../codeRunner.js';
import { runCodingAssessmentAgent } from '../aiOrchestrator.js';
import { recordAssessmentEvidence } from '../dnaEngine.js';

export const codingRouter = Router();

codingRouter.get('/problems', authenticate, (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare(`SELECT * FROM coding_problems ORDER BY id ASC`)
    .all() as Array<Record<string, unknown>>;

  res.json({
    problems: rows.map((p) => {
      const allTests = JSON.parse(String(p.test_cases_json || '[]')) as TestCase[];
      return {
        id: p.id,
        slug: p.slug,
        title: p.title,
        difficulty: p.difficulty,
        skillName: p.skill_name,
        languages: JSON.parse(String(p.languages_json || '[]')),
        description: p.description,
        examples: JSON.parse(String(p.examples_json || '[]')),
        starterCode: JSON.parse(String(p.starter_code_json || '{}')),
        functionName: p.function_name,
        visibleTestCount: allTests.filter((t) => !t.isHidden).length,
        hiddenTestCount: allTests.filter((t) => t.isHidden).length,
      };
    }),
  });
});

codingRouter.get('/submissions', authenticate, (req, res) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT cs.*, cp.title as problem_title, cp.difficulty, cp.skill_name
       FROM coding_submissions cs
       JOIN coding_problems cp ON cp.id = cs.problem_id
       WHERE cs.user_id = ?
       ORDER BY cs.created_at DESC
       LIMIT 25`
    )
    .all(req.user!.id) as Array<Record<string, unknown>>;

  res.json({
    submissions: rows.map((r) => ({
      ...r,
      aiAnalysis: r.ai_analysis_json ? JSON.parse(String(r.ai_analysis_json)) : null,
    })),
  });
});

codingRouter.post('/execute', authenticate, async (req, res) => {
  const schema = z.object({
    problemId: z.number().int(),
    language: z.enum(['javascript', 'python', 'sql', 'java']),
    code: z.string().min(5).max(20_000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid problemId, language, and code required.' });
    return;
  }

  const db = getDb();
  const prob = db
    .prepare(`SELECT * FROM coding_problems WHERE id = ?`)
    .get(parsed.data.problemId) as Record<string, unknown> | undefined;

  if (!prob) {
    res.status(404).json({ error: 'Coding problem not found.' });
    return;
  }

  const testCases = JSON.parse(String(prob.test_cases_json || '[]')) as TestCase[];
  const execResult = await executeSandboxedCode({
    language: parsed.data.language,
    code: parsed.data.code,
    functionName: String(prob.function_name),
    testCases,
    sqlSetup: String(prob.sql_setup || ''),
  });

  let submissionId: number | null = null;
  if (execResult.sandboxAvailable) {
    const now = new Date().toISOString();
    const subInfo = db
      .prepare(
        `INSERT INTO coding_submissions (user_id, problem_id, language, code, status, passed_count, total_count, score, execution_time_ms, memory_kb, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.user!.id,
        parsed.data.problemId,
        parsed.data.language,
        parsed.data.code,
        execResult.status,
        execResult.passedCount,
        execResult.totalCount,
        execResult.score,
        execResult.executionTimeMs,
        execResult.memoryEstimateKb,
        now
      );
    submissionId = Number(subInfo.lastInsertRowid);

    const insTest = db.prepare(
      `INSERT INTO coding_test_results (submission_id, test_id, is_hidden, passed, actual_output, expected_output, runtime_ms)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const tr of execResult.testResults) {
      insTest.run(
        submissionId,
        tr.testId,
        tr.isHidden ? 1 : 0,
        tr.passed ? 1 : 0,
        tr.actual,
        tr.expected,
        tr.runtimeMs
      );
    }

    // Actual execution results deterministically update Interview DNA (CODING_TEST weight 0.85)
    recordAssessmentEvidence(db, {
      userId: req.user!.id,
      skillName: String(prob.skill_name),
      sourceType: 'CODING_TEST',
      rawScore: execResult.score,
      confidence: 0.92,
      summary: `Sandbox coding submission "${prob.title}" (${parsed.data.language}): ${execResult.passedCount}/${execResult.totalCount} tests passed`,
      sourceRefId: `coding:${submissionId}`,
    });
  }

  res.json({
    submissionId,
    execution: execResult,
  });
});

codingRouter.post('/analyze', authenticate, async (req, res) => {
  const schema = z.object({
    problemId: z.number().int(),
    submissionId: z.number().int().nullable().optional(),
    language: z.enum(['javascript', 'python', 'sql', 'java']),
    code: z.string().min(5).max(20_000),
    executionSummary: z.string().max(1000).default('Not executed yet'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid code payload required for AI analysis.' });
    return;
  }

  const db = getDb();
  const prob = db
    .prepare(`SELECT title, description FROM coding_problems WHERE id = ?`)
    .get(parsed.data.problemId) as { title: string; description: string } | undefined;

  if (!prob) {
    res.status(404).json({ error: 'Problem not found.' });
    return;
  }

  try {
    const analysis = await runCodingAssessmentAgent({
      problemTitle: prob.title,
      problemDescription: prob.description,
      language: parsed.data.language,
      code: parsed.data.code,
      executionSummary: parsed.data.executionSummary,
      correlationId: req.correlationId,
    });

    if (parsed.data.submissionId) {
      db.prepare(
        `UPDATE coding_submissions SET ai_analysis_json = ? WHERE id = ? AND user_id = ?`
      ).run(JSON.stringify(analysis), parsed.data.submissionId, req.user!.id);
    }

    res.json({ analysis });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Coding analysis failed.',
      correlationId: req.correlationId,
    });
  }
});
