# INTERVIEWX AI — System Architecture

## 1. Executive Architectural Overview

INTERVIEWX AI is an autonomous technical interview, coding assessment, and continuous talent intelligence platform engineered around deterministic skill telemetry (the **Interview DNA Engine**), multi-agent reasoning, hybrid RAG + GraphRAG retrieval, and restricted code execution.

```
┌────────────────────────────────────────────────────────────────────────────┐
│                      React 19 + TypeScript + Vite SPA                      │
│  34 Screens · Candidate / Recruiter / Admin Workspaces · Monaco · Recharts │
└───────────────────────────────────┬────────────────────────────────────────┘
                                    │ HTTPS / Bearer JWT (In-Memory)
                                    ▼
┌────────────────────────────────────────────────────────────────────────────┐
│              Unified Application Gateway & API Layer (/api/v1)             │
│  Auth & RBAC · Resumes · Interviews · Coding · Recruiter · Admin · Audits  │
└──────────────┬─────────────────────────────────────────┬───────────────────┘
               │                                         │
               ▼                                         ▼
┌──────────────────────────────────┐   ┌─────────────────────────────────────┐
│    Deterministic Core Engines    │   │   AI Orchestration Layer (/ai/v1)   │
│  • Interview DNA Scoring Engine  │   │  • 12-Agent Directed Pipeline       │
│  • Restricted Sandbox Code Runner│   │  • Hybrid RAG + GraphRAG Retrieval  │
│  • Hybrid BM25 + Cosine Vector   │   │  • Structured Evaluation Schemas    │
│  • GraphRAG Concept Traversal    │   │  • Prompt-Injection Fencing         │
└──────────────┬───────────────────┘   └─────────────────┬───────────────────┘
               │                                         │
               ▼                                         ▼
┌──────────────────────────────────┐   ┌─────────────────────────────────────┐
│   Relational Store (Source of    │   │   LLM Inference Provider            │
│   Truth: SQLite / PostgreSQL)    │   │   Server-Side Gemini 4 Hydrogen     │
│   30+ Normalized Entities + FKs  │   │   (Optional Local Ollama Qwen)      │
└──────────────────────────────────┘   └─────────────────────────────────────┘
```

## 2. Separation of Deterministic Logic vs. LLM Reasoning

A core architectural invariant of INTERVIEWX AI is that **LLMs never directly mutate permanent candidate skill scores**:

1. **LLM Agents** perform natural language understanding, resume parsing, adaptive question authoring, RAG-grounded rubric scoring, and narrative feedback generation.
2. **Deterministic Interview DNA Engine (`server/dnaEngine.ts`)** computes weighted, recency-decayed proficiency scores and confidence intervals strictly from immutable `assessment_evidence` records:
   - `RESUME_CLAIM`: weight `0.15`, confidence capped at `0.28` (`provisional = true`)
   - `THEORY_ANSWER`: weight `0.55`
   - `PRACTICAL_TASK`: weight `0.80`
   - `CODING_TEST`: weight `0.85` (driven by real sandbox execution pass rate, never LLM guessing)
   - `HUMAN_REVIEW`: weight `1.00` (authorized recruiter/reviewer override)

## 3. Multi-Agent Orchestration Graph

Every interview turn, resume parse, or learning roadmap executes through named agents with explicit max-iteration caps, timeout guards, and persistent trace logging:

1. `ResumeIntelligenceAgent` — extracts structured education, experience, projects, skills, and project-grounded interview questions.
2. `InterviewPlannerAgent` — loads candidate profile + Interview DNA gaps to build an adaptive interview plan.
3. `TechnicalInterviewerAgent` — generates role-specific non-repetitive technical questions.
4. `HRInterviewerAgent` — conducts STAR-framework behavioral questioning (evaluating answer content only, never subjective personality/accent/emotion).
5. `FollowUpQuestionAgent` — probes incomplete answers or scales difficulty up/down based on prior evaluation.
6. `RAGRetrievalAgent` — executes hybrid lexical + vector + GraphRAG concept retrieval with prompt-injection sanitization.
7. `EvaluatorAgent` — returns structured schema-validated rubric scores, concept gaps, and source citations.
8. `CodingAssessmentAgent` — analyzes real sandbox execution traces for time/space complexity, code quality, and unit test generation.
9. `InterviewDNAAgent` — persists evidence rows and triggers deterministic DNA recomputation.
10. `LearningCoachAgent` — maps verified DNA skill gaps into actionable daily practice tasks and quizzes.
11. `ReportGenerationAgent` — synthesizes comprehensive, evidence-backed downloadable reports.
12. `QualityControlAgent` — validates schema completeness, citation grounding, and fairness guardrails before response emission.

## 4. Security & Privacy Architecture

- **Password Storage**: Salted `scrypt` hashes verified via `crypto.timingSafeEqual`.
- **Session Management**: Short-lived JWT access tokens + rotating hashed refresh tokens held strictly in React client memory (never `localStorage`).
- **RBAC & Data Ownership**: Server-side role checks (`CANDIDATE`, `RECRUITER`, `ADMIN`) plus candidate consent gating before recruiters can view candidate profiles/reports.
- **Prompt Injection Defense**: All uploaded resumes and retrieved RAG chunks are sanitized and enclosed in `<untrusted_reference_data>` delimiters.
- **Restricted Code Execution**: Isolated `node:vm` contexts (JS), ephemeral in-memory SQLite sandboxes (SQL), and restricted isolated Python subprocesses with import blocklists and strict timeouts.
- **Auditability**: All auth events, score overrides, consent updates, and admin mutations write immutable `audit_logs` records with request correlation IDs.

## 5. Polyglot Enterprise Deployment Topology

While the live web runtime consolidates the API gateway, AI orchestrator, RAG/GraphRAG engine, and relational database into a zero-dependency Node/TypeScript service on port 3000, `docker-compose.yml` provides the multi-container topology for PostgreSQL, ChromaDB, Neo4j, Redis, MinIO, and local Ollama Qwen models.
