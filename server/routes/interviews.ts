import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db.js';
import { authenticate, writeAuditLog } from '../security.js';
import { recomputeCandidateDNA, recordAssessmentEvidence } from '../dnaEngine.js';
import {
  runAnswerEvaluationPipeline,
  runInterviewStartPipeline,
  runReportGenerationAgent,
  runSystemDesignReviewAgent,
} from '../aiOrchestrator.js';

export const interviewsRouter = Router();

const startInterviewSchema = z.object({
  jobRole: z.string().min(2).max(140),
  experienceLevel: z.enum(['Student / Intern', 'Fresh Graduate (0–1 yr)', 'Mid-Level (2–4 yrs)', 'Senior (5+ yrs)']),
  difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']),
  durationMinutes: z.number().int().min(10).max(90),
  topics: z.array(z.string().min(1)).min(1).max(6),
  language: z.enum(['English', 'Telugu']).default('English'),
  interviewType: z.enum([
    'Technical',
    'HR',
    'Coding',
    'Project-based',
    'SQL',
    'System design',
    'Full-stack',
    'AI/ML',
  ]),
  mode: z.enum(['TEXT', 'VOICE']).default('TEXT'),
});

// List user's interview history
interviewsRouter.get('/interviews', authenticate, (req, res) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT i.*,
              (SELECT COUNT(*) FROM answers a JOIN interview_questions iq ON iq.id = a.interview_question_id WHERE iq.interview_id = i.id) as answered_count
       FROM interviews i
       WHERE i.user_id = ?
       ORDER BY i.started_at DESC`
    )
    .all(req.user!.id) as Array<Record<string, unknown>>;

  res.json({
    interviews: rows.map((r) => ({
      ...r,
      topics: JSON.parse(String(r.topics_json || '[]')),
    })),
  });
});

// Start an adaptive autonomous interview
interviewsRouter.post('/interviews', authenticate, async (req, res) => {
  const parsed = startInterviewSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid interview configuration.' });
    return;
  }

  try {
    const db = getDb();
    const uid = req.user!.id;
    const d = parsed.data;

    const dna = recomputeCandidateDNA(db, uid).filter((s) => s.evidenceCount > 0);
    const dnaSummary =
      dna.length > 0
        ? dna.map((s) => `${s.skillName}: ${s.score}% (${s.provisional ? 'Provisional' : s.level})`).join(', ')
        : 'No prior verified skills.';

    const latestResume = db
      .prepare(`SELECT parsed_json FROM resumes WHERE user_id = ? ORDER BY created_at DESC LIMIT 1`)
      .get(uid) as { parsed_json: string } | undefined;

    const resumeSummary = latestResume ? latestResume.parsed_json : 'No resume uploaded.';

    const started = await runInterviewStartPipeline({
      jobRole: d.jobRole,
      experienceLevel: d.experienceLevel,
      difficulty: d.difficulty,
      topics: d.topics,
      language: d.language,
      interviewType: d.interviewType,
      dnaSummary,
      resumeSummary,
      correlationId: req.correlationId,
    });

    const now = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO interviews (
          user_id, job_role_title, experience_level, difficulty, duration_minutes,
          topics_json, language, interview_type, mode, status, strategy_json,
          current_difficulty, started_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'IN_PROGRESS', ?, ?, ?)`
      )
      .run(
        uid,
        d.jobRole,
        d.experienceLevel,
        d.difficulty,
        d.durationMinutes,
        JSON.stringify(d.topics),
        d.language,
        d.interviewType,
        d.mode,
        JSON.stringify({
          summary: started.strategySummary,
          focusTopics: started.focusTopics,
          agentTrace: started.agentTrace,
        }),
        started.firstQuestionDifficulty,
        now
      );

    const interviewId = Number(info.lastInsertRowid);
    const qInfo = db
      .prepare(
        `INSERT INTO interview_questions (interview_id, sequence_no, topic, difficulty, question_text, is_followup, rag_citations_json, asked_at)
         VALUES (?, 1, ?, ?, ?, 0, ?, ?)`
      )
      .run(
        interviewId,
        started.firstQuestionTopic,
        started.firstQuestionDifficulty,
        started.firstQuestionText,
        JSON.stringify(started.ragCitations),
        now
      );

    writeAuditLog({
      userId: uid,
      action: 'INTERVIEW_STARTED',
      resourceType: 'interviews',
      resourceId: interviewId,
      details: { type: d.interviewType, mode: d.mode, language: d.language },
      correlationId: req.correlationId,
    });

    res.status(201).json({
      interviewId,
      strategySummary: started.strategySummary,
      focusTopics: started.focusTopics,
      agentTrace: started.agentTrace,
      firstQuestion: {
        id: Number(qInfo.lastInsertRowid),
        sequenceNo: 1,
        topic: started.firstQuestionTopic,
        difficulty: started.firstQuestionDifficulty,
        questionText: started.firstQuestionText,
        isFollowUp: false,
        ragCitations: started.ragCitations,
      },
    });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Unable to start autonomous interview.',
      correlationId: req.correlationId,
    });
  }
});

// Load full interview state (supports resuming interrupted sessions)
interviewsRouter.get('/interviews/:id', authenticate, (req, res) => {
  const interviewId = Number(req.params.id);
  const db = getDb();
  const interview = db
    .prepare(`SELECT * FROM interviews WHERE id = ?`)
    .get(interviewId) as Record<string, unknown> | undefined;

  if (!interview) {
    res.status(404).json({ error: 'Interview session not found.' });
    return;
  }

  // Enforce ownership unless Admin/Recruiter with candidate consent
  if (interview.user_id !== req.user!.id && req.user!.role === 'CANDIDATE') {
    res.status(403).json({ error: 'Unauthorized interview access.' });
    return;
  }

  const questions = db
    .prepare(`SELECT * FROM interview_questions WHERE interview_id = ? ORDER BY sequence_no ASC`)
    .all(interviewId) as Array<Record<string, unknown>>;

  const turns = questions.map((q) => {
    const answer = db
      .prepare(`SELECT * FROM answers WHERE interview_question_id = ? LIMIT 1`)
      .get(q.id) as Record<string, unknown> | undefined;

    const evaluation = answer
      ? (db
          .prepare(`SELECT * FROM evaluations WHERE answer_id = ? LIMIT 1`)
          .get(answer.id) as Record<string, unknown> | undefined)
      : undefined;

    return {
      question: {
        id: q.id,
        sequenceNo: q.sequence_no,
        topic: q.topic,
        difficulty: q.difficulty,
        questionText: q.question_text,
        isFollowUp: Boolean(q.is_followup),
        ragCitations: JSON.parse(String(q.rag_citations_json || '[]')),
        askedAt: q.asked_at,
      },
      answer: answer
        ? {
            id: answer.id,
            answerText: answer.answer_text,
            inputMode: answer.input_mode,
            submittedAt: answer.submitted_at,
          }
        : null,
      evaluation: evaluation
        ? {
            id: evaluation.id,
            overallScore: evaluation.human_override_score ?? evaluation.overall_score,
            aiOriginalScore: evaluation.overall_score,
            humanOverrideScore: evaluation.human_override_score,
            humanOverrideNotes: evaluation.human_override_notes,
            challenged: Boolean(evaluation.challenged),
            challengeReason: evaluation.challenge_reason,
            categoryScores: JSON.parse(String(evaluation.category_scores_json || '{}')),
            correctConcepts: JSON.parse(String(evaluation.correct_concepts_json || '[]')),
            missingConcepts: JSON.parse(String(evaluation.missing_concepts_json || '[]')),
            incorrectConcepts: JSON.parse(String(evaluation.incorrect_concepts_json || '[]')),
            strengths: JSON.parse(String(evaluation.strengths_json || '[]')),
            weaknesses: JSON.parse(String(evaluation.weaknesses_json || '[]')),
            improvementSuggestions: JSON.parse(String(evaluation.suggestions_json || '[]')),
            supportingEvidence: JSON.parse(String(evaluation.supporting_evidence_json || '[]')),
            confidence: evaluation.confidence,
            recommendedNextTopic: evaluation.recommended_next_topic,
            recommendedDifficulty: evaluation.recommended_difficulty,
            modelVersion: evaluation.model_version,
            promptVersion: evaluation.prompt_version,
          }
        : null,
    };
  });

  res.json({
    interview: {
      ...interview,
      topics: JSON.parse(String(interview.topics_json || '[]')),
      strategy: JSON.parse(String(interview.strategy_json || '{}')),
    },
    turns,
  });
});

// Submit an answer (Text or Voice transcript) -> Evaluate -> Update Interview DNA -> Adapt & Ask Next Question
interviewsRouter.post('/interviews/:id/answer', authenticate, async (req, res) => {
  const interviewId = Number(req.params.id);
  const schema = z.object({
    questionId: z.number().int(),
    answerText: z.string().min(5).max(8000),
    inputMode: z.enum(['TEXT', 'VOICE']).default('TEXT'),
    durationSeconds: z.number().int().min(0).max(3600).default(0),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a response of at least 5 characters.' });
    return;
  }

  const db = getDb();
  const interview = db
    .prepare(`SELECT * FROM interviews WHERE id = ? AND user_id = ?`)
    .get(interviewId, req.user!.id) as Record<string, unknown> | undefined;
  if (!interview) {
    res.status(404).json({ error: 'Interview session not found.' });
    return;
  }
  if (interview.status === 'COMPLETED') {
    res.status(400).json({ error: 'This interview is already completed.' });
    return;
  }

  const question = db
    .prepare(`SELECT * FROM interview_questions WHERE id = ? AND interview_id = ?`)
    .get(parsed.data.questionId, interviewId) as Record<string, unknown> | undefined;
  if (!question) {
    res.status(404).json({ error: 'Question not found for this interview.' });
    return;
  }

  try {
    const existingQuestions = (
      db
        .prepare(`SELECT question_text FROM interview_questions WHERE interview_id = ? ORDER BY sequence_no ASC`)
        .all(interviewId) as Array<{ question_text: string }>
    ).map((r) => r.question_text);

    const topicsPool = JSON.parse(String(interview.topics_json || '[]')) as string[];

    const evalResult = await runAnswerEvaluationPipeline({
      interviewType: String(interview.interview_type),
      jobRole: String(interview.job_role_title),
      language: String(interview.language || 'English'),
      questionTopic: String(question.topic),
      questionDifficulty: String(question.difficulty),
      questionText: String(question.question_text),
      candidateAnswer: parsed.data.answerText,
      askedQuestions: existingQuestions,
      topicsPool,
      correlationId: req.correlationId,
    });

    const now = new Date().toISOString();
    const ansInfo = db
      .prepare(
        `INSERT INTO answers (interview_question_id, user_id, answer_text, input_mode, duration_seconds, submitted_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        parsed.data.questionId,
        req.user!.id,
        parsed.data.answerText.trim(),
        parsed.data.inputMode,
        parsed.data.durationSeconds,
        now
      );
    const answerId = Number(ansInfo.lastInsertRowid);

    const evInfo = db
      .prepare(
        `INSERT INTO evaluations (
          answer_id, interview_id, overall_score, category_scores_json,
          correct_concepts_json, missing_concepts_json, incorrect_concepts_json,
          strengths_json, weaknesses_json, suggestions_json, supporting_evidence_json,
          confidence, recommended_next_topic, recommended_difficulty,
          model_version, prompt_version, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        answerId,
        interviewId,
        evalResult.overallScore,
        JSON.stringify(evalResult.categoryScores),
        JSON.stringify(evalResult.correctConcepts),
        JSON.stringify(evalResult.missingConcepts),
        JSON.stringify(evalResult.incorrectConcepts),
        JSON.stringify(evalResult.strengths),
        JSON.stringify(evalResult.weaknesses),
        JSON.stringify(evalResult.improvementSuggestions),
        JSON.stringify(evalResult.supportingEvidence),
        evalResult.confidence,
        evalResult.recommendedNextTopic,
        evalResult.recommendedDifficulty,
        'gemini-4-hydrogen',
        'v2.4.0',
        now
      );

    // Deterministic Interview DNA Engine update (never letting LLM directly overwrite skill score!)
    const updatedDna = recordAssessmentEvidence(db, {
      userId: req.user!.id,
      skillName: String(question.topic),
      sourceType: 'THEORY_ANSWER',
      rawScore: evalResult.overallScore,
      confidence: evalResult.confidence,
      summary: `Adaptive ${interview.interview_type} interview answer (${evalResult.overallScore}/100)`,
      sourceRefId: `evaluation:${evInfo.lastInsertRowid}`,
    });

    // Save next adapted question if fewer than 8 questions asked
    let nextQuestion = null;
    if (existingQuestions.length < 8) {
      const nextSeq = existingQuestions.length + 1;
      const nqInfo = db
        .prepare(
          `INSERT INTO interview_questions (interview_id, sequence_no, topic, difficulty, question_text, is_followup, rag_citations_json, asked_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          interviewId,
          nextSeq,
          evalResult.nextQuestionTopic,
          evalResult.recommendedDifficulty,
          evalResult.nextQuestionText,
          evalResult.isFollowUp ? 1 : 0,
          JSON.stringify(evalResult.supportingEvidence),
          now
        );

      db.prepare(`UPDATE interviews SET current_difficulty = ? WHERE id = ?`).run(
        evalResult.recommendedDifficulty,
        interviewId
      );

      nextQuestion = {
        id: Number(nqInfo.lastInsertRowid),
        sequenceNo: nextSeq,
        topic: evalResult.nextQuestionTopic,
        difficulty: evalResult.recommendedDifficulty,
        questionText: evalResult.nextQuestionText,
        isFollowUp: evalResult.isFollowUp,
        ragCitations: evalResult.supportingEvidence,
      };
    }

    const updatedSkill = updatedDna.find(
      (s) => s.skillName.toLowerCase() === String(question.topic).toLowerCase()
    );

    res.json({
      evaluationId: Number(evInfo.lastInsertRowid),
      evaluation: evalResult,
      nextQuestion,
      dnaUpdate: updatedSkill ?? null,
    });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Answer evaluation failed.',
      correlationId: req.correlationId,
    });
  }
});

// Challenge an AI evaluation for authorized human review
interviewsRouter.post('/evaluations/:id/challenge', authenticate, (req, res) => {
  const evalId = Number(req.params.id);
  const parsed = z.object({ reason: z.string().min(10).max(800) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please explain why you are challenging this evaluation (min 10 chars).' });
    return;
  }

  const db = getDb();
  const row = db
    .prepare(
      `SELECT e.id, i.user_id FROM evaluations e
       JOIN interviews i ON i.id = e.interview_id
       WHERE e.id = ?`
    )
    .get(evalId) as { id: number; user_id: number } | undefined;

  if (!row || row.user_id !== req.user!.id) {
    res.status(404).json({ error: 'Evaluation not found.' });
    return;
  }

  db.prepare(`UPDATE evaluations SET challenged = 1, challenge_reason = ? WHERE id = ?`).run(
    parsed.data.reason.trim(),
    evalId
  );

  writeAuditLog({
    userId: req.user!.id,
    action: 'EVALUATION_CHALLENGED',
    resourceType: 'evaluations',
    resourceId: evalId,
    details: { reason: parsed.data.reason.trim() },
    correlationId: req.correlationId,
  });

  res.json({ success: true, message: 'Evaluation flagged for authorized human reviewer calibration.' });
});

// Complete Interview & Generate Structured Evidence Report
interviewsRouter.post('/interviews/:id/complete', authenticate, async (req, res) => {
  const interviewId = Number(req.params.id);
  const db = getDb();
  const interview = db
    .prepare(`SELECT * FROM interviews WHERE id = ? AND user_id = ?`)
    .get(interviewId, req.user!.id) as Record<string, unknown> | undefined;

  if (!interview) {
    res.status(404).json({ error: 'Interview not found.' });
    return;
  }

  const evalRows = db
    .prepare(
      `SELECT iq.topic, iq.difficulty, iq.question_text, a.answer_text,
              COALESCE(e.human_override_score, e.overall_score) as final_score,
              e.strengths_json, e.weaknesses_json, e.supporting_evidence_json
       FROM interview_questions iq
       JOIN answers a ON a.interview_question_id = iq.id
       JOIN evaluations e ON e.answer_id = a.id
       WHERE iq.interview_id = ?
       ORDER BY iq.sequence_no ASC`
    )
    .all(interviewId) as Array<Record<string, unknown>>;

  const overallScore =
    evalRows.length > 0
      ? Math.round(
          evalRows.reduce((acc, r) => acc + Number(r.final_score), 0) / evalRows.length
        )
      : 0;

  try {
    const transcript = evalRows
      .map(
        (r, i) =>
          `Q${i + 1} (${r.topic}/${r.difficulty}): ${r.question_text}\nA: ${r.answer_text}\nScore: ${r.final_score}/100`
      )
      .join('\n\n');

    const synthesized =
      evalRows.length > 0
        ? await runReportGenerationAgent({
            interviewMeta: `${interview.job_role_title} · ${interview.interview_type} · ${interview.experience_level} · Avg Score ${overallScore}/100`,
            qaTranscript: transcript,
            correlationId: req.correlationId,
          })
        : {
            executiveSummary: 'Interview ended before any answers were submitted.',
            keyStrengths: [],
            priorityGaps: ['Complete at least 3 questions for full Interview DNA calibration'],
            nextSteps: ['Launch a new practice session to capture verified skill evidence'],
            readinessBand: 'Incomplete',
          };

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE interviews SET status = 'COMPLETED', overall_score = ?, completed_at = ? WHERE id = ?`
    ).run(overallScore, now, interviewId);

    db.prepare(
      `INSERT INTO interview_reports (interview_id, user_id, overall_score, summary, report_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(interview_id) DO UPDATE SET
         overall_score = excluded.overall_score,
         summary = excluded.summary,
         report_json = excluded.report_json`
    ).run(
      interviewId,
      req.user!.id,
      overallScore,
      synthesized.executiveSummary,
      JSON.stringify(synthesized),
      now
    );

    db.prepare(
      `INSERT INTO notifications (user_id, category, title, message, is_read, link_path, created_at)
       VALUES (?, 'REPORT', 'Interview Report Ready', ?, 0, ?, ?)`
    ).run(
      req.user!.id,
      `${interview.job_role_title} (${interview.interview_type}) report generated with overall score ${overallScore}/100.`,
      `/reports/${interviewId}`,
      now
    );

    res.json({
      interviewId,
      overallScore,
      report: synthesized,
    });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Report generation failed.',
      correlationId: req.correlationId,
    });
  }
});

// Get Interview Report
interviewsRouter.get('/reports/:interviewId', authenticate, (req, res) => {
  const interviewId = Number(req.params.interviewId);
  const db = getDb();
  const interview = db
    .prepare(
      `SELECT i.*, u.full_name as candidate_name, u.email as candidate_email
       FROM interviews i
       JOIN users u ON u.id = i.user_id
       WHERE i.id = ?`
    )
    .get(interviewId) as Record<string, unknown> | undefined;

  if (!interview) {
    res.status(404).json({ error: 'Interview report not found.' });
    return;
  }

  if (interview.user_id !== req.user!.id && req.user!.role === 'CANDIDATE') {
    res.status(403).json({ error: 'Unauthorized report access.' });
    return;
  }

  const reportRow = db
    .prepare(`SELECT * FROM interview_reports WHERE interview_id = ?`)
    .get(interviewId) as Record<string, unknown> | undefined;

  const details = db
    .prepare(
      `SELECT iq.sequence_no, iq.topic, iq.difficulty, iq.question_text,
              a.answer_text, a.input_mode,
              e.id as evaluation_id, e.overall_score, e.human_override_score, e.human_override_notes,
              e.challenged, e.challenge_reason, e.category_scores_json, e.correct_concepts_json,
              e.missing_concepts_json, e.strengths_json, e.weaknesses_json,
              e.suggestions_json, e.supporting_evidence_json, e.confidence, e.model_version
       FROM interview_questions iq
       LEFT JOIN answers a ON a.interview_question_id = iq.id
       LEFT JOIN evaluations e ON e.answer_id = a.id
       WHERE iq.interview_id = ?
       ORDER BY iq.sequence_no ASC`
    )
    .all(interviewId) as Array<Record<string, unknown>>;

  res.json({
    interview: {
      ...interview,
      topics: JSON.parse(String(interview.topics_json || '[]')),
    },
    report: reportRow ? JSON.parse(String(reportRow.report_json || '{}')) : null,
    breakdown: details.map((d) => ({
      ...d,
      finalScore: d.human_override_score ?? d.overall_score,
      categoryScores: d.category_scores_json ? JSON.parse(String(d.category_scores_json)) : null,
      correctConcepts: d.correct_concepts_json ? JSON.parse(String(d.correct_concepts_json)) : [],
      missingConcepts: d.missing_concepts_json ? JSON.parse(String(d.missing_concepts_json)) : [],
      strengths: d.strengths_json ? JSON.parse(String(d.strengths_json)) : [],
      weaknesses: d.weaknesses_json ? JSON.parse(String(d.weaknesses_json)) : [],
      suggestions: d.suggestions_json ? JSON.parse(String(d.suggestions_json)) : [],
      supportingEvidence: d.supporting_evidence_json ? JSON.parse(String(d.supporting_evidence_json)) : [],
    })),
  });
});

// System Design Scenarios & Evaluation
const SYSTEM_DESIGN_TEMPLATES = [
  {
    key: 'url-shortener',
    title: 'Global URL Shortener',
    scaleTarget: '100M writes/month · 50k reads/sec · <15ms P95 redirect',
    prompt: 'Design a highly available URL shortening and analytics platform with custom aliases, expiration policies, and abuse throttling.',
  },
  {
    key: 'ecommerce',
    title: 'High-Concurrency E-Commerce Platform',
    scaleTarget: 'Flash-sale checkout bursts · Strong inventory consistency',
    prompt: 'Architect product catalog search, distributed cart, inventory reservation without overselling, and idempotent payment orchestration.',
  },
  {
    key: 'chat-app',
    title: 'Real-Time Messaging & Presence System',
    scaleTarget: '10M concurrent WebSocket connections · Ordered delivery',
    prompt: 'Design 1:1 and group messaging with WebSocket gateway fanout, offline sync, read receipts, and end-to-end encryption metadata.',
  },
  {
    key: 'food-delivery',
    title: 'Geospatial Food Delivery Dispatch',
    scaleTarget: 'Real-time courier GPS matching · ETA prediction',
    prompt: 'Build restaurant order workflow, quadtree/geohash courier dispatch, live tracking updates, and surge pricing pipelines.',
  },
  {
    key: 'banking-ledger',
    title: 'Double-Entry Banking Transaction Ledger',
    scaleTarget: 'Zero lost transfers · ACID serializability · Audit immutability',
    prompt: 'Design an immutable double-entry ledger supporting multi-currency transfers, idempotency keys, fraud checks, and reconciliation.',
  },
  {
    key: 'video-streaming',
    title: 'Adaptive Video Streaming Platform',
    scaleTarget: 'HLS/DASH transcoding · Global CDN edge delivery',
    prompt: 'Architect video upload ingestion, DAG transcoding workers, CDN caching, adaptive bitrate playback, and watch-history telemetry.',
  },
];

interviewsRouter.get('/system-design/templates', authenticate, (_req, res) => {
  res.json({ templates: SYSTEM_DESIGN_TEMPLATES });
});

interviewsRouter.get('/system-design/submissions', authenticate, (req, res) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT * FROM system_design_submissions WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`
    )
    .all(req.user!.id) as Array<Record<string, unknown>>;

  res.json({
    submissions: rows.map((r) => ({
      ...r,
      diagram: JSON.parse(String(r.diagram_json || '{}')),
      sections: JSON.parse(String(r.sections_json || '{}')),
      review: JSON.parse(String(r.review_json || '{}')),
    })),
  });
});

interviewsRouter.post('/system-design/evaluate', authenticate, async (req, res) => {
  const schema = z.object({
    scenarioKey: z.string().min(2),
    scenarioTitle: z.string().min(2),
    diagram: z.object({
      nodes: z.array(z.object({ id: z.string(), label: z.string(), kind: z.string(), x: z.number(), y: z.number() })),
      edges: z.array(z.object({ from: z.string(), to: z.string(), label: z.string().optional() })),
    }),
    sections: z.record(z.string(), z.string()),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid system design submission.' });
    return;
  }

  try {
    const d = parsed.data;
    const nodesSummary = `Nodes: ${d.diagram.nodes.map((n) => `${n.label} (${n.kind})`).join(', ')}. Connections: ${d.diagram.edges.map((e) => `${e.from} -> ${e.to} ${e.label || ''}`).join('; ')}`;

    const review = await runSystemDesignReviewAgent({
      scenarioTitle: d.scenarioTitle,
      nodesSummary,
      sections: d.sections,
      correlationId: req.correlationId,
    });

    const db = getDb();
    const now = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO system_design_submissions (user_id, scenario_key, scenario_title, diagram_json, sections_json, review_json, overall_score, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.user!.id,
        d.scenarioKey,
        d.scenarioTitle,
        JSON.stringify(d.diagram),
        JSON.stringify(d.sections),
        JSON.stringify(review),
        Math.max(0, Math.min(100, Math.round(review.overallScore))),
        now
      );

    // Update Interview DNA deterministically with PRACTICAL_TASK weight (0.80)
    recordAssessmentEvidence(db, {
      userId: req.user!.id,
      skillName: 'System Design',
      sourceType: 'PRACTICAL_TASK',
      rawScore: review.overallScore,
      confidence: 0.84,
      summary: `System Design workspace review: ${d.scenarioTitle} (${review.overallScore}/100)`,
      sourceRefId: `sysdesign:${info.lastInsertRowid}`,
    });

    res.status(201).json({
      id: Number(info.lastInsertRowid),
      review,
    });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Architecture review failed.',
      correlationId: req.correlationId,
    });
  }
});
