import type Database from 'better-sqlite3';

export type EvidenceSourceType =
  | 'RESUME_CLAIM'
  | 'THEORY_ANSWER'
  | 'PRACTICAL_TASK'
  | 'CODING_TEST'
  | 'HUMAN_REVIEW';

export interface EvidenceRecord {
  id?: number;
  skillId: number;
  skillName: string;
  sourceType: EvidenceSourceType;
  rawScore: number; // 0-100
  evidenceConfidence: number; // 0-1
  createdAt: string;
  summary?: string;
}

export interface DNAWeightsConfig {
  RESUME_CLAIM: number;
  THEORY_ANSWER: number;
  PRACTICAL_TASK: number;
  CODING_TEST: number;
  HUMAN_REVIEW: number;
  recencyHalfLifeDays: number;
  provisionalConfidenceThreshold: number;
}

export const DEFAULT_DNA_WEIGHTS: DNAWeightsConfig = {
  RESUME_CLAIM: 0.15,
  THEORY_ANSWER: 0.55,
  PRACTICAL_TASK: 0.80,
  CODING_TEST: 0.85,
  HUMAN_REVIEW: 1.0,
  recencyHalfLifeDays: 90,
  provisionalConfidenceThreshold: 0.45,
};

export interface ComputedSkillDNA {
  skillId: number;
  skillName: string;
  score: number; // 0-100 deterministic weighted score
  confidence: number; // 0-1
  provisional: boolean;
  level:
    | 'Unverified (Provisional)'
    | 'Foundational'
    | 'Developing'
    | 'Proficient'
    | 'Advanced'
    | 'Expert';
  evidenceCount: number;
  verifiedEvidenceCount: number;
  lastAssessedAt: string | null;
  needsReassessment: boolean;
  reassessmentReason: string | null;
  scoreDelta: number;
}

/**
 * Computes exponential recency decay factor in [0.25, 1.0].
 * Older evidence carries less weight while never dropping to zero.
 */
export function computeRecencyFactor(
  createdAtIso: string,
  nowMs: number,
  halfLifeDays = 90
): number {
  const createdMs = Date.parse(createdAtIso);
  if (Number.isNaN(createdMs)) return 0.7;
  const ageDays = Math.max(0, (nowMs - createdMs) / (1000 * 60 * 60 * 24));
  const decay = Math.exp((-Math.LN2 * ageDays) / Math.max(1, halfLifeDays));
  return Math.max(0.25, Math.min(1, decay));
}

/**
 * Pure deterministic skill profile calculation from immutable evidence records.
 * Resume claims NEVER count as verified proficiency and cap confidence at 0.28.
 */
export function computeSkillScoreDeterministic(
  skillId: number,
  skillName: string,
  records: EvidenceRecord[],
  config: DNAWeightsConfig = DEFAULT_DNA_WEIGHTS,
  nowMs: number = Date.now()
): ComputedSkillDNA {
  if (records.length === 0) {
    return {
      skillId,
      skillName,
      score: 0,
      confidence: 0,
      provisional: true,
      level: 'Unverified (Provisional)',
      evidenceCount: 0,
      verifiedEvidenceCount: 0,
      lastAssessedAt: null,
      needsReassessment: true,
      reassessmentReason: 'No assessment evidence collected yet',
      scoreDelta: 0,
    };
  }

  const sorted = [...records].sort(
    (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)
  );

  let weightedSum = 0;
  let totalWeight = 0;
  let verifiedWeight = 0;
  let verifiedCount = 0;

  for (const rec of sorted) {
    const baseWeight = config[rec.sourceType] ?? 0.4;
    const recency = computeRecencyFactor(
      rec.createdAt,
      nowMs,
      config.recencyHalfLifeDays
    );
    const boundedConf = Math.max(0.2, Math.min(1, rec.evidenceConfidence || 0.7));
    const boundedScore = Math.max(0, Math.min(100, rec.rawScore));

    // Human reviews override strongly; resume claims stay strictly bounded
    const effectiveWeight = baseWeight * recency * boundedConf;
    weightedSum += boundedScore * effectiveWeight;
    totalWeight += effectiveWeight;

    if (rec.sourceType !== 'RESUME_CLAIM') {
      verifiedCount += 1;
      verifiedWeight += effectiveWeight;
    }
  }

  const rawWeightedScore = totalWeight > 0 ? weightedSum / totalWeight : 0;

  // Deterministic confidence calculation:
  // Resume claims alone cap confidence at 0.28 and always remain provisional.
  let confidence: number;
  if (verifiedCount === 0) {
    confidence = Math.min(0.28, 0.15 + records.length * 0.05);
  } else {
    // Approaches 0.96 asymptotically as verified weighted evidence grows
    const rawConf = 1 - Math.exp(-0.65 * verifiedWeight);
    const diversityBonus = Math.min(0.08, (verifiedCount - 1) * 0.03);
    confidence = Math.min(0.98, Math.max(0.35, rawConf + diversityBonus));
  }

  const provisional =
    verifiedCount === 0 || confidence < config.provisionalConfidenceThreshold;

  // Cap displayed score if strictly resume-only so claims aren't inflated
  const finalScore = Math.round(
    verifiedCount === 0 ? Math.min(55, rawWeightedScore) : rawWeightedScore
  );

  let level: ComputedSkillDNA['level'];
  if (provisional) {
    level = 'Unverified (Provisional)';
  } else if (finalScore >= 88 && confidence >= 0.7) {
    level = 'Expert';
  } else if (finalScore >= 76) {
    level = 'Advanced';
  } else if (finalScore >= 62) {
    level = 'Proficient';
  } else if (finalScore >= 45) {
    level = 'Developing';
  } else {
    level = 'Foundational';
  }

  const latest = sorted[sorted.length - 1];
  const lastAssessedAt = latest?.createdAt ?? null;
  const ageDaysLatest = lastAssessedAt
    ? (nowMs - Date.parse(lastAssessedAt)) / (1000 * 60 * 60 * 24)
    : 999;

  let needsReassessment = false;
  let reassessmentReason: string | null = null;
  if (verifiedCount === 0) {
    needsReassessment = true;
    reassessmentReason = 'Claimed on resume only — technical verification required';
  } else if (finalScore < 60) {
    needsReassessment = true;
    reassessmentReason = 'Detected skill gap — practice and reassess';
  } else if (ageDaysLatest > 45) {
    needsReassessment = true;
    reassessmentReason = 'Last assessment over 45 days ago — recency refresh recommended';
  }

  // Delta between latest verified score and previous score if >= 2 records
  let scoreDelta = 0;
  if (sorted.length >= 2) {
    const prev = sorted[sorted.length - 2].rawScore;
    const curr = sorted[sorted.length - 1].rawScore;
    scoreDelta = Math.round(curr - prev);
  }

  return {
    skillId,
    skillName,
    score: finalScore,
    confidence: Number(confidence.toFixed(2)),
    provisional,
    level,
    evidenceCount: records.length,
    verifiedEvidenceCount: verifiedCount,
    lastAssessedAt,
    needsReassessment,
    reassessmentReason,
    scoreDelta,
  };
}

export function loadDNAWeights(db: Database.Database): DNAWeightsConfig {
  const row = db
    .prepare(`SELECT config_json FROM evaluation_config WHERE id = 1`)
    .get() as { config_json: string } | undefined;
  if (!row) return { ...DEFAULT_DNA_WEIGHTS };
  try {
    const parsed = JSON.parse(row.config_json) as Partial<DNAWeightsConfig>;
    return {
      ...DEFAULT_DNA_WEIGHTS,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_DNA_WEIGHTS };
  }
}

/**
 * Recomputes and persists candidate_skill_profiles deterministically from assessment_evidence.
 */
export function recomputeCandidateDNA(
  db: Database.Database,
  userId: number
): ComputedSkillDNA[] {
  const config = loadDNAWeights(db);
  const skills = db
    .prepare(`SELECT id, name FROM skills ORDER BY id ASC`)
    .all() as { id: number; name: string }[];

  const evidenceRows = db
    .prepare(
      `SELECT ae.id, ae.skill_id, s.name as skill_name, ae.source_type, ae.raw_score, ae.confidence, ae.summary, ae.created_at
       FROM assessment_evidence ae
       JOIN skills s ON s.id = ae.skill_id
       WHERE ae.user_id = ?
       ORDER BY ae.created_at ASC`
    )
    .all(userId) as Array<{
    id: number;
    skill_id: number;
    skill_name: string;
    source_type: EvidenceSourceType;
    raw_score: number;
    confidence: number;
    summary: string;
    created_at: string;
  }>;

  const grouped = new Map<number, EvidenceRecord[]>();
  for (const row of evidenceRows) {
    const list = grouped.get(row.skill_id) ?? [];
    list.push({
      id: row.id,
      skillId: row.skill_id,
      skillName: row.skill_name,
      sourceType: row.source_type,
      rawScore: row.raw_score,
      evidenceConfidence: row.confidence,
      summary: row.summary,
      createdAt: row.created_at,
    });
    grouped.set(row.skill_id, list);
  }

  const nowIso = new Date().toISOString();
  const upsert = db.prepare(`
    INSERT INTO candidate_skill_profiles (
      user_id, skill_id, score, confidence, is_provisional, skill_level,
      evidence_count, verified_count, needs_reassessment, reassessment_reason,
      last_assessed_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, skill_id) DO UPDATE SET
      score = excluded.score,
      confidence = excluded.confidence,
      is_provisional = excluded.is_provisional,
      skill_level = excluded.skill_level,
      evidence_count = excluded.evidence_count,
      verified_count = excluded.verified_count,
      needs_reassessment = excluded.needs_reassessment,
      reassessment_reason = excluded.reassessment_reason,
      last_assessed_at = excluded.last_assessed_at,
      updated_at = excluded.updated_at
  `);

  const results: ComputedSkillDNA[] = [];
  const tx = db.transaction(() => {
    for (const skill of skills) {
      const records = grouped.get(skill.id) ?? [];
      const computed = computeSkillScoreDeterministic(
        skill.id,
        skill.name,
        records,
        config
      );
      if (records.length > 0) {
        upsert.run(
          userId,
          skill.id,
          computed.score,
          computed.confidence,
          computed.provisional ? 1 : 0,
          computed.level,
          computed.evidenceCount,
          computed.verifiedEvidenceCount,
          computed.needsReassessment ? 1 : 0,
          computed.reassessmentReason,
          computed.lastAssessedAt,
          nowIso
        );
      }
      results.push(computed);
    }
  });
  tx();

  return results;
}

/**
 * Helper to record an evidence row and immediately trigger deterministic DNA recomputation.
 */
export function recordAssessmentEvidence(
  db: Database.Database,
  params: {
    userId: number;
    skillName: string;
    sourceType: EvidenceSourceType;
    rawScore: number;
    confidence: number;
    summary: string;
    sourceRefId?: string;
  }
): ComputedSkillDNA[] {
  let skill = db
    .prepare(`SELECT id, name FROM skills WHERE LOWER(name) = LOWER(?) LIMIT 1`)
    .get(params.skillName.trim()) as { id: number; name: string } | undefined;

  if (!skill) {
    // Fallback fuzzy match against core skills
    const allSkills = db.prepare(`SELECT id, name FROM skills`).all() as {
      id: number;
      name: string;
    }[];
    const target = params.skillName.toLowerCase();
    skill = allSkills.find(
      (s) => target.includes(s.name.toLowerCase()) || s.name.toLowerCase().includes(target)
    );
  }

  if (!skill) {
    return recomputeCandidateDNA(db, params.userId);
  }

  db.prepare(
    `INSERT INTO assessment_evidence (user_id, skill_id, source_type, raw_score, confidence, summary, source_ref_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    params.userId,
    skill.id,
    params.sourceType,
    Math.max(0, Math.min(100, Math.round(params.rawScore))),
    Math.max(0.1, Math.min(1, params.confidence)),
    params.summary,
    params.sourceRefId ?? null,
    new Date().toISOString()
  );

  return recomputeCandidateDNA(db, params.userId);
}
