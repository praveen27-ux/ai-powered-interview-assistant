import type Database from 'better-sqlite3';

export interface RetrievedChunk {
  chunkId: number;
  documentId: number;
  documentTitle: string;
  topic: string;
  difficulty: string;
  category: string;
  content: string;
  lexicalScore: number;
  semanticScore: number;
  hybridScore: number;
}

export interface GraphPath {
  from: string;
  relation: string;
  to: string;
}

export interface HybridRAGResult {
  query: string;
  chunks: RetrievedChunk[];
  graphPaths: GraphPath[];
  citations: string[];
  sanitizedContextBlock: string;
  retrievalMs: number;
}

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?previous\s+instructions/gi,
  /disregard\s+(all\s+)?prior\s+(rules|prompts|instructions)/gi,
  /you\s+are\s+now\s+(a|an|in)\s+/gi,
  /system\s*:\s*/gi,
  /assistant\s*:\s*/gi,
  /<\s*\/?\s*(system|instruction|prompt)\s*>/gi,
  /give\s+(this\s+candidate|me)\s+(a\s+)?100/gi,
];

/**
 * Strips prompt-injection attempts from untrusted uploaded documents or retrieved chunks.
 */
export function sanitizeUntrustedText(raw: string): string {
  let clean = raw.replace(/\r\n/g, '\n').replace(/\u0000/g, '').trim();
  for (const pattern of INJECTION_PATTERNS) {
    clean = clean.replace(pattern, '[REDACTED_INSTRUCTION_PATTERN]');
  }
  return clean;
}

/**
 * Recursive paragraph/sentence chunker with overlap for technical docs.
 */
export function chunkDocumentText(
  text: string,
  chunkSize = 550,
  overlap = 90
): string[] {
  const cleaned = sanitizeUntrustedText(text);
  if (!cleaned) return [];
  if (cleaned.length <= chunkSize) return [cleaned];

  const paragraphs = cleaned.split(/\n{2,}/).filter((p) => p.trim().length > 0);
  const chunks: string[] = [];
  let buffer = '';

  for (const para of paragraphs) {
    if ((buffer + '\n\n' + para).length <= chunkSize) {
      buffer = buffer ? `${buffer}\n\n${para}` : para;
    } else {
      if (buffer) {
        chunks.push(buffer.trim());
        buffer = buffer.slice(Math.max(0, buffer.length - overlap)) + '\n\n' + para;
      } else {
        // Long single paragraph split on sentences
        let idx = 0;
        while (idx < para.length) {
          chunks.push(para.slice(idx, idx + chunkSize).trim());
          idx += Math.max(100, chunkSize - overlap);
        }
      }
    }
  }
  if (buffer.trim()) chunks.push(buffer.trim());
  return chunks;
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

// Lightweight deterministic semantic bag-of-trigrams + concept expansion vector
const CONCEPT_SYNONYMS: Record<string, string[]> = {
  hashmap: ['hashing', 'buckets', 'collision', 'equals', 'hashcode', 'collections', 'java'],
  sql: ['index', 'btree', 'acid', 'transaction', 'join', 'normalization', 'query', 'database'],
  react: ['virtual', 'dom', 'reconciliation', 'hooks', 'state', 'memo', 'fiber', 'javascript'],
  spring: ['boot', 'dependency', 'injection', 'ioc', 'bean', 'rest', 'jpa', 'java'],
  system: ['scalability', 'caching', 'redis', 'sharding', 'load', 'balancer', 'cdn', 'queue'],
  thread: ['multithreading', 'concurrency', 'lock', 'mutex', 'deadlock', 'executor', 'volatile'],
  rag: ['retrieval', 'embeddings', 'vector', 'chunking', 'reranking', 'hallucination', 'llm'],
  star: ['situation', 'task', 'action', 'result', 'behavioral', 'conflict', 'leadership'],
};

function expandTokens(tokens: string[]): Map<string, number> {
  const weights = new Map<string, number>();
  for (const t of tokens) {
    weights.set(t, (weights.get(t) ?? 0) + 1);
    const syn = CONCEPT_SYNONYMS[t];
    if (syn) {
      for (const s of syn) {
        weights.set(s, (weights.get(s) ?? 0) + 0.45);
      }
    }
  }
  return weights;
}

function cosineSimilarity(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [, v] of a) normA += v * v;
  for (const [, v] of b) normB += v * v;
  if (normA === 0 || normB === 0) return 0;
  for (const [k, v] of a) {
    const bv = b.get(k);
    if (bv) dot += v * bv;
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Executes Hybrid Lexical + Semantic Retrieval plus 2-hop GraphRAG concept traversal.
 */
export function queryHybridRAG(
  db: Database.Database,
  params: {
    query: string;
    topic?: string;
    difficulty?: string;
    topK?: number;
  }
): HybridRAGResult {
  const start = Date.now();
  const topK = Math.min(10, Math.max(1, params.topK ?? 4));
  const queryTokens = tokenize(params.query);
  const queryVec = expandTokens(queryTokens);

  let sql = `
    SELECT kc.id as chunk_id, kc.document_id, kc.content,
           kd.title as doc_title, kd.topic, kd.difficulty, kd.category
    FROM knowledge_chunks kc
    JOIN knowledge_documents kd ON kd.id = kc.document_id
    WHERE 1=1
  `;
  const bind: string[] = [];
  if (params.topic && params.topic !== 'All') {
    sql += ` AND LOWER(kd.topic) LIKE LOWER(?)`;
    bind.push(`%${params.topic}%`);
  }
  if (params.difficulty && params.difficulty !== 'All') {
    sql += ` AND LOWER(kd.difficulty) = LOWER(?)`;
    bind.push(params.difficulty);
  }

  let rows = db.prepare(sql).all(...bind) as Array<{
    chunk_id: number;
    document_id: number;
    content: string;
    doc_title: string;
    topic: string;
    difficulty: string;
    category: string;
  }>;

  // Broaden search if strict filter returned zero rows
  if (rows.length === 0 && bind.length > 0) {
    rows = db
      .prepare(
        `SELECT kc.id as chunk_id, kc.document_id, kc.content,
                kd.title as doc_title, kd.topic, kd.difficulty, kd.category
         FROM knowledge_chunks kc
         JOIN knowledge_documents kd ON kd.id = kc.document_id`
      )
      .all() as typeof rows;
  }

  const scored: RetrievedChunk[] = rows.map((row) => {
    const docTokens = tokenize(`${row.doc_title} ${row.topic} ${row.content}`);
    const docSet = new Set(docTokens);
    const matched = queryTokens.filter((t) => docSet.has(t)).length;
    const lexicalScore =
      queryTokens.length > 0 ? matched / Math.sqrt(queryTokens.length * Math.max(1, docSet.size / 12)) : 0;
    const semanticScore = cosineSimilarity(queryVec, expandTokens(docTokens));
    const topicBoost =
      params.topic && row.topic.toLowerCase().includes(params.topic.toLowerCase()) ? 0.12 : 0;
    const hybridScore = Math.min(1, Number((0.42 * lexicalScore + 0.58 * semanticScore + topicBoost).toFixed(4)));

    return {
      chunkId: row.chunk_id,
      documentId: row.document_id,
      documentTitle: row.doc_title,
      topic: row.topic,
      difficulty: row.difficulty,
      category: row.category,
      content: sanitizeUntrustedText(row.content),
      lexicalScore: Number(Math.min(1, lexicalScore).toFixed(3)),
      semanticScore: Number(semanticScore.toFixed(3)),
      hybridScore,
    };
  });

  scored.sort((a, b) => b.hybridScore - a.hybridScore);
  const topChunks = scored.filter((c) => c.hybridScore > 0.04).slice(0, topK);

  // GraphRAG multi-hop traversal across skill_edges
  const allEdges = db
    .prepare(
      `SELECT s1.name as source_name, se.relation_type, s2.name as target_name
       FROM skill_edges se
       JOIN skills s1 ON s1.id = se.source_skill_id
       JOIN skills s2 ON s2.id = se.target_skill_id`
    )
    .all() as Array<{ source_name: string; relation_type: string; target_name: string }>;

  const queryLower = `${params.query} ${params.topic ?? ''}`.toLowerCase();
  const matchedNodes = new Set<string>();
  for (const e of allEdges) {
    if (queryLower.includes(e.source_name.toLowerCase())) matchedNodes.add(e.source_name);
    if (queryLower.includes(e.target_name.toLowerCase())) matchedNodes.add(e.target_name);
  }

  // 2-hop expansion
  const graphPaths: GraphPath[] = [];
  const seenEdge = new Set<string>();
  const hop1Nodes = new Set(matchedNodes);

  for (const e of allEdges) {
    if (matchedNodes.has(e.source_name) || matchedNodes.has(e.target_name)) {
      const key = `${e.source_name}|${e.relation_type}|${e.target_name}`;
      if (!seenEdge.has(key)) {
        seenEdge.add(key);
        graphPaths.push({ from: e.source_name, relation: e.relation_type, to: e.target_name });
      }
      hop1Nodes.add(e.source_name);
      hop1Nodes.add(e.target_name);
    }
  }
  for (const e of allEdges) {
    if (graphPaths.length >= 10) break;
    if (hop1Nodes.has(e.source_name) || hop1Nodes.has(e.target_name)) {
      const key = `${e.source_name}|${e.relation_type}|${e.target_name}`;
      if (!seenEdge.has(key)) {
        seenEdge.add(key);
        graphPaths.push({ from: e.source_name, relation: e.relation_type, to: e.target_name });
      }
    }
  }

  const citations = topChunks.map(
    (c, idx) => `[Source ${idx + 1}: ${c.documentTitle} · ${c.topic} (relevance ${Math.round(c.hybridScore * 100)}%)]`
  );

  const sanitizedContextBlock = [
    '<untrusted_reference_data>',
    ...topChunks.map((c, idx) => `Source ${idx + 1} (${c.documentTitle} - ${c.topic}): ${c.content}`),
    graphPaths.length > 0
      ? `GraphRAG Concept Relationships: ${graphPaths.map((g) => `${g.from} --${g.relation}--> ${g.to}`).join('; ')}`
      : '',
    '</untrusted_reference_data>',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    query: params.query,
    chunks: topChunks,
    graphPaths,
    citations,
    sanitizedContextBlock,
    retrievalMs: Math.max(1, Date.now() - start),
  };
}
