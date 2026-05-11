import express from 'express';
import pool from './db.js';

const app = express();
const PORT = process.env.PORT || 3304;

app.use(express.json());

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', service: 'telemetry-service', db: 'connected' });
  } catch {
    res.status(503).json({ status: 'degraded', service: 'telemetry-service', db: 'disconnected' });
  }
});

app.listen(PORT, () => {
  console.log(`telemetry-service listening on port ${PORT}`);
});
