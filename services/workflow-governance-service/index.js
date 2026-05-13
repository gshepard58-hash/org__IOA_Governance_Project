import express from 'express';
import { fileURLToPath } from 'url';
import pool from './db.js';
import workflowsRouter from './src/routes/workflows.js';
import riskRouter from './src/routes/risk.js';

const app = express();
const PORT = process.env.PORT || 3305;

app.use(express.json());

app.use('/workflows', workflowsRouter);
app.use('/risk', riskRouter);

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', service: 'workflow-governance-service', db: 'connected' });
  } catch {
    res.status(503).json({ status: 'degraded', service: 'workflow-governance-service', db: 'disconnected' });
  }
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  app.listen(PORT, () => console.log(`workflow-governance-service listening on port ${PORT}`));
}

export default app;
