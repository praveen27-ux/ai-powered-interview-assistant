import 'dotenv/config';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { getDb } from './server/db.js';
import { correlationMiddleware, rateLimit } from './server/security.js';
import { authRouter } from './server/routes/auth.js';
import { candidateRouter } from './server/routes/candidate.js';
import { interviewsRouter } from './server/routes/interviews.js';
import { codingRouter } from './server/routes/coding.js';
import { recruiterRouter } from './server/routes/recruiter.js';
import { adminRouter, aiRagRouter } from './server/routes/admin.js';

export function createApp() {
  // Initialize SQLite schema and reference data eagerly
  const db = getDb();

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '4mb' }));
  app.use(correlationMiddleware);

  // Real platform latency & status metrics tracker for /api/* and /ai/*
  app.use((req, res, next) => {
    if (!req.path.startsWith('/api/') && !req.path.startsWith('/ai/')) {
      next();
      return;
    }
    const started = Date.now();
    res.on('finish', () => {
      try {
        const latency = Math.max(1, Date.now() - started);
        const normalizedPath = req.path.replace(/\/\d+/g, '/:id');
        db.prepare(
          `INSERT INTO platform_metrics (method, path, status_code, latency_ms, created_at)
           VALUES (?, ?, ?, ?, ?)`
        ).run(req.method, normalizedPath, res.statusCode, latency, new Date().toISOString());
      } catch {
        // Ignore metric write errors during shutdown
      }
    });
    next();
  });

  app.use('/api', rateLimit(240, 60_000));
  app.use('/ai', rateLimit(120, 60_000));

  // Health probe
  app.get('/api/v1/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'INTERVIEWX AI Gateway',
      timestamp: new Date().toISOString(),
    });
  });

  // Read-only public aggregate statistics (strictly non-PII live database counts)
  app.get('/api/v1/public/stats', (_req, res) => {
    try {
      const skillsCount = (db.prepare('SELECT COUNT(*) as c FROM skills').get() as { c: number }).c;
      const questionsCount = (db.prepare('SELECT COUNT(*) as c FROM questions').get() as { c: number }).c;
      const knowledgeChunksCount = (db.prepare('SELECT COUNT(*) as c FROM knowledge_chunks').get() as { c: number }).c;
      const codingProblemsCount = (db.prepare('SELECT COUNT(*) as c FROM coding_problems').get() as { c: number }).c;
      const completedInterviewsCount = (
        db.prepare("SELECT COUNT(*) as c FROM interviews WHERE status = 'COMPLETED'").get() as { c: number }
      ).c;
      const activeJobsCount = (db.prepare('SELECT COUNT(*) as c FROM job_roles').get() as { c: number }).c;
      const evaluationsCount = (db.prepare('SELECT COUNT(*) as c FROM evaluations').get() as { c: number }).c;

      res.json({
        skillsCount,
        questionsCount,
        knowledgeChunksCount,
        codingProblemsCount,
        completedInterviewsCount,
        activeJobsCount,
        evaluationsCount,
      });
    } catch {
      res.status(500).json({ error: 'Unable to query platform statistics.' });
    }
  });

  // Mount /api/v1 and /ai/v1 routers
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/users', authRouter);
  app.use('/api/v1', candidateRouter);
  app.use('/api/v1', interviewsRouter);
  app.use('/api/v1/coding', codingRouter);
  app.use('/api/v1/recruiter', recruiterRouter);
  app.use('/api/v1/admin', adminRouter);
  app.use('/ai/v1', aiRagRouter);

  // Clean JSON 404 for unknown API paths
  app.use(['/api', '/ai'], (req, res) => {
    res.status(404).json({
      error: `API endpoint not found: ${req.method} ${req.originalUrl}`,
      correlationId: req.correlationId,
    });
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`[INTERVIEWX AI] Server listening on http://0.0.0.0:${port}`);
  });
}

// Only bind port when run directly (not imported by Vitest)
if (process.env.VITEST !== 'true') {
  startServer().catch((err) => {
    console.error('[INTERVIEWX AI] Fatal startup error:', err);
    process.exit(1);
  });
}
