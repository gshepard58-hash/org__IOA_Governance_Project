import express from 'express';
import pool from './db.js';

const app = express();
const PORT = process.env.PORT || 3301;

app.use(express.json());

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', service: 'ai-inference-service', db: 'connected' });
  } catch {
    res.status(503).json({ status: 'degraded', service: 'ai-inference-service', db: 'disconnected' });
  }
});

app.listen(PORT, () => {
  console.log(`ai-inference-service listening on port ${PORT}`);
});
