import express from 'express';
import pool from './db.js';

const app = express();
const PORT = process.env.PORT || 3300;

app.use(express.json());

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', service: 'governance-service', db: 'connected' });
  } catch {
    res.status(503).json({ status: 'degraded', service: 'governance-service', db: 'disconnected' });
  }
});

app.listen(PORT, () => {
  console.log(`governance-service listening on port ${PORT}`);
});
