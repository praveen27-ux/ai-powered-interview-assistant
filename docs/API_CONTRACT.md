# INTERVIEWX AI — REST API Contract

All endpoints return JSON, attach an `X-Correlation-ID` response header, validate payloads with Zod schemas, and enforce Bearer JWT authentication + RBAC on private routes.

## Application API (`/api/v1`)

### Authentication & Users
- `GET /api/v1/auth/status` — Checks first-run admin claim availability and active auth capabilities.
- `POST /api/v1/auth/register` — Registers a new `CANDIDATE` or `RECRUITER` user with scrypt hashing.
- `POST /api/v1/auth/login` — Authenticates email/password; returns access JWT + refresh token + user.
- `POST /api/v1/auth/demo` — Issues a session for clearly labeled demo accounts (`CANDIDATE` or `RECRUITER`).
- `POST /api/v1/auth/claim-admin` — First-run one-time Admin bootstrap route (locks permanently once claimed).
- `POST /api/v1/auth/refresh` — Rotates refresh token and issues a fresh access JWT.
- `POST /api/v1/auth/logout` — Revokes active refresh token and logs audit record.
- `POST /api/v1/auth/forgot-password` — Generates a secure password reset token record.
- `GET /api/v1/users/me` — Returns current authenticated user & profile.
- `PATCH /api/v1/users/me` — Updates candidate/recruiter profile details.

### Resumes, Interview DNA & Knowledge Graph
- `GET /api/v1/resumes` — Lists candidate's uploaded resumes and analysis reports.
- `POST /api/v1/resumes/upload` — Accepts PDF/DOCX/TXT/MD upload (or raw resume text), parses via AI, creates provisional `RESUME_CLAIM` evidence, recomputes DNA.
- `PATCH /api/v1/resumes/:id/corrections` — Persists user corrections to extracted skills/experience/projects.
- `GET /api/v1/dna` — Returns full deterministic Interview DNA profile, skill scores, confidence, provisional flags, evidence log, and gap list.
- `GET /api/v1/graph` — Returns interactive Skill Knowledge Graph nodes, edges, and candidate proficiency overlay.

### Autonomous Interviews, Evaluations & Reports
- `GET /api/v1/interviews` — Lists user's interviews (filterable by type/status).
- `POST /api/v1/interviews` — Starts an adaptive interview (Technical, HR, Coding, Project-based, SQL, System Design, Full-stack, AI/ML; English or Telugu).
- `GET /api/v1/interviews/:id` — Loads full interview state for resumption (questions, answers, evaluations, agent traces).
- `POST /api/v1/interviews/:id/answer` — Submits answer (text or voice transcript), runs RAG + Evaluator + DNA + Follow-up/Next-question agents.
- `POST /api/v1/interviews/:id/complete` — Completes interview and generates persisted structured `interview_reports` record.
- `POST /api/v1/evaluations/:id/challenge` — Flags an AI evaluation for authorized human review with candidate justification.
- `GET /api/v1/reports/:interviewId` — Returns complete evidence-backed interview report.

### Coding Assessment & System Design
- `GET /api/v1/coding/problems` — Lists coding problems (JavaScript, Python, SQL, Java).
- `POST /api/v1/coding/execute` — Executes code inside restricted sandbox against visible + hidden test cases, persists submission, updates Interview DNA with `CODING_TEST` weight.
- `POST /api/v1/coding/analyze` — Runs `CodingAssessmentAgent` for complexity, code quality, explanation, and unit test generation.
- `GET /api/v1/coding/submissions` — Returns candidate's coding submission history.
- `GET /api/v1/system-design/templates` — Returns the 6 system design scenarios.
- `GET /api/v1/system-design/submissions` — Lists saved system design diagrams and reviews.
- `POST /api/v1/system-design/evaluate` — Saves architecture diagram + design notes and generates rubric-based AI review + `PRACTICAL_TASK` DNA evidence.

### Learning Coach, Job Matching, Notifications & Privacy
- `GET /api/v1/learning` — Returns personalized roadmap, gap tasks, quizzes, and completion metrics.
- `POST /api/v1/learning/generate` — Runs `LearningCoachAgent` against live Interview DNA gaps.
- `PATCH /api/v1/learning/tasks/:id` — Marks learning task completed/incomplete.
- `GET /api/v1/jobs` — Lists active job roles and requirements.
- `POST /api/v1/jobs/match` — Analyzes uploaded/pasted JD or existing job role against candidate DNA (coverage % explicitly distinguished from hiring probability).
- `GET /api/v1/notifications` / `PATCH /api/v1/notifications/:id/read` — Notification management.
- `GET /api/v1/privacy` / `PATCH /api/v1/privacy` / `DELETE /api/v1/privacy/account` — Consent toggles, audio retention policy, data export, account deletion.

### Recruiter Portal (`RECRUITER` / `ADMIN`)
- `GET /api/v1/recruiter/dashboard` — Real pipeline KPIs and review queue.
- `POST /api/v1/recruiter/jobs` / `DELETE /api/v1/recruiter/jobs/:id` — Job role CRUD.
- `GET /api/v1/recruiter/candidates` — Lists consented candidates with DNA snapshots.
- `POST /api/v1/recruiter/invitations` / `GET /api/v1/recruiter/invitations` — Interview scheduling and candidate invitations.
- `GET /api/v1/recruiter/reviews` — Lists candidate evaluations (prioritizing challenged scores).
- `POST /api/v1/recruiter/reviews/:evaluationId/override` — Authorized human reviewer score correction (updates Interview DNA with `HUMAN_REVIEW` 1.0x weight + audit log).

### Admin Portal (`ADMIN`)
- `GET /api/v1/admin/overview` — Users, roles, service status, real platform latency/error metrics.
- `PATCH /api/v1/admin/users/:id/role` — Role management with audit log.
- `GET / POST / DELETE /api/v1/admin/questions` — Question bank CRUD.
- `GET / POST / DELETE /api/v1/admin/knowledge` — Knowledge base document ingestion, recursive chunking, and deletion.
- `GET / PATCH /api/v1/admin/models` — Model configuration (Gemini 4 Hydrogen / local Ollama Qwen RAM profiles) & prompt versions.
- `GET / PATCH /api/v1/admin/evaluation-config` — Deterministic DNA weights, confidence thresholds, benchmark metrics.
- `GET /api/v1/admin/analytics` — Real server latency histograms, error rates, retrieval stats, agent logs.
- `GET /api/v1/admin/audit-logs` — Searchable immutable audit logs.

## AI Service API (`/ai/v1`)
- `POST /ai/v1/rag/query` — Hybrid lexical + semantic + GraphRAG query endpoint returning ranked chunks, citations, and concept paths.
- `POST /ai/v1/voice/respond` — Multilingual (English / Telugu) conversational turn for voice interviews with structured evaluation.
