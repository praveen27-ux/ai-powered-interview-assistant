# INTERVIEWX AI

**Your AI-Powered Career Intelligence Platform** — Autonomous AI Interview, Technical Assessment, and Talent Intelligence Platform powered by the deterministic **Interview DNA Engine**.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Run Automated Tests
```bash
npm test
```

### Build for Production
```bash
npm run build
npm start
```

## Architecture & Documentation
- [System Architecture](docs/ARCHITECTURE.md)
- [Normalized ER Diagram (30+ Entities)](docs/ER_DIAGRAM.md)
- [REST API Contract (/api/v1 & /ai/v1)](docs/API_CONTRACT.md)
- [Development Progress](DEVELOPMENT_PROGRESS.md)
- [Multi-Service Docker Compose Blueprint](docker-compose.yml)

## Core Capabilities
1. **Deterministic Interview DNA Engine (`server/dnaEngine.ts`)**: Computes recency-weighted proficiency and confidence from immutable evidence records (`RESUME_CLAIM 0.15x`, `THEORY_ANSWER 0.55x`, `PRACTICAL_TASK 0.80x`, `CODING_TEST 0.85x`, `HUMAN_REVIEW 1.00x`). Resume claims remain strictly provisional until verified.
2. **Adaptive Autonomous Interviews**: Supports Technical, HR (STAR), Coding, Project-based, SQL, System Design, Full-stack, and AI/ML interviews in English and Telugu with real-time difficulty adaptation, session resumption, and candidate evaluation challenges.
3. **Hybrid RAG + GraphRAG (`server/ragEngine.ts`)**: Combines lexical overlap, cosine semantic similarity, recursive chunking, prompt-injection sanitization, and 2-hop concept graph traversal (`Java -> Collections -> HashMap -> Hashing`).
4. **Restricted Code Execution Sandbox (`server/codeRunner.ts`)**: Runs JavaScript (`node:vm`), Python (`python3 -I` isolated process with import blocklist), and SQL (ephemeral in-memory SQLite) against visible and hidden test cases.
5. **Interactive System Design Workspace**: Visual node-and-edge SVG architecture canvas across 6 distributed systems scenarios with 9-dimension architectural rubric review.
6. **Multi-Role Governance**: Dedicated Candidate, Recruiter (consented candidate discovery & human score calibration), and Admin (RBAC, question bank, knowledge base, model profiles, DNA weight config, live API telemetry, immutable audit logs) portals.

## Security & Privacy
- Passwords hashed with per-user salted `scrypt` verified via timing-safe comparison.
- JWT access tokens + rotating hashed refresh tokens kept in client memory (never `localStorage`).
- First-run Admin bootstrap claim flow (or `ADMIN_BOOTSTRAP_PASSWORD` environment secret in Settings > Secrets).
- Candidate visibility consent, voice capture consent, data export, and account deletion controls.
- Zero scoring from facial expressions, accent, or vocal emotion.
