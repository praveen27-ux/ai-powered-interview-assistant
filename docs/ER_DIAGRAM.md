# INTERVIEWX AI — Normalized Database ER Diagram

All 30+ relational entities use primary keys, foreign key constraints (`ON DELETE CASCADE` / `RESTRICT`), indexes, and ISO-8601 timestamps.

```mermaid
erDiagram
    users ||--o{ user_roles : has
    roles ||--o{ user_roles : assigned_to
    users ||--o| candidate_profiles : owns
    users ||--o| recruiter_profiles : owns
    users ||--o{ refresh_tokens : holds
    users ||--o{ notifications : receives
    users ||--o{ audit_logs : performs

    candidate_profiles ||--o{ resumes : uploads
    resumes ||--o{ extracted_skills : yields
    skills ||--o{ skill_edges : connects_from
    skills ||--o{ skill_edges : connects_to
    candidate_profiles ||--o{ candidate_skill_profiles : maintains
    skills ||--o{ candidate_skill_profiles : tracks
    candidate_profiles ||--o{ assessment_evidence : accumulates
    skills ||--o{ assessment_evidence : measures

    job_roles ||--o{ job_requirements : requires
    skills ||--o{ job_requirements : maps_to
    job_roles ||--o{ job_applications : receives
    job_roles ||--o{ recruiter_invitations : sends

    users ||--o{ interviews : participates_in
    interviews ||--o{ interview_questions : contains
    questions ||--o{ question_skill_mapping : covers
    interview_questions ||--o| answers : answered_by
    answers ||--o| evaluations : scored_by
    interviews ||--o| interview_reports : summarized_by

    coding_problems ||--o{ coding_submissions : attempted_in
    coding_submissions ||--o{ coding_test_results : verified_by
    users ||--o{ system_design_submissions : authors

    users ||--o{ learning_recommendations : receives
    learning_recommendations ||--o{ learning_tasks : decomposes_into

    knowledge_documents ||--o{ knowledge_chunks : chunked_into
```

## Core Tables

| Table | Purpose |
| :--- | :--- |
| `users`, `roles`, `user_roles`, `refresh_tokens` | Authentication, salted scrypt hashes, RBAC, rotating refresh tokens |
| `candidate_profiles`, `recruiter_profiles` | Role-specific profiles, consent flags, audio retention preferences |
| `resumes`, `extracted_skills` | Uploaded resume text, structured JSON extraction, user corrections |
| `skills`, `skill_edges` | 15-skill taxonomy & GraphRAG prerequisite/concept DAG |
| `candidate_skill_profiles`, `assessment_evidence` | Deterministic Interview DNA scores, confidence, provisional status |
| `job_roles`, `job_requirements`, `job_applications`, `recruiter_invitations` | Jobs, required skills, matching, recruiter invitations |
| `interviews`, `questions`, `question_skill_mapping`, `interview_questions`, `answers`, `evaluations`, `interview_reports` | Adaptive interview state, answers, structured evaluations, challenges, overrides, reports |
| `coding_problems`, `coding_submissions`, `coding_test_results` | Coding catalog, sandbox execution results, complexity & quality reviews |
| `system_design_submissions` | Interactive architecture diagram JSON + rubric evaluation reports |
| `learning_recommendations`, `learning_tasks` | DNA-driven study roadmaps and trackable daily tasks |
| `knowledge_documents`, `knowledge_chunks` | RAG corpus with recursive chunks and lexical/semantic tokens |
| `notifications`, `audit_logs`, `prompt_versions`, `model_versions`, `evaluation_config`, `platform_metrics` | Platform governance, model configs, audit trail, real latency metrics |
