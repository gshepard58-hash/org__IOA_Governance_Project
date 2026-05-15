import express from 'express';
import { fileURLToPath } from 'url';
import pool from './db.js';
import analysisRouter  from './src/routes/analysis.js';
import workflowsRouter from './src/routes/workflows.js';
import riskRouter      from './src/routes/risk.js';
import tagsRouter      from './src/routes/tags.js';
import { recoverOrphanedJobs, startReaper } from './src/lib/reaper.js';

const app  = express();
const PORT = process.env.PORT || 3305;

app.use(express.json());

// analysisRouter must be mounted before workflowsRouter so that:
//   GET  /workflows/analysis/:job_id         → analysisRouter (not caught by /:id)
//   POST /workflows/analyze/callback/:job_id → analysisRouter (not caught by /:id)
// Express tries routers in registration order; first match wins.
app.use('/workflows', analysisRouter);
app.use('/workflows', workflowsRouter);
app.use('/risk',      riskRouter);
app.use('/tags',      tagsRouter);

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', service: 'workflow-governance-service', db: 'connected' });
  } catch {
    res.status(503).json({ status: 'degraded', service: 'workflow-governance-service', db: 'disconnected' });
  }
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  app.listen(PORT, async () => {
    console.log(`workflow-governance-service listening on port ${PORT}`);
    await recoverOrphanedJobs();
    startReaper();
  });
}

export default app;
