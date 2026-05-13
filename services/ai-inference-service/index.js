import express from 'express';
import { existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import pool from './db.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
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

if (existsSync(resolve(__dirname, 'src/routes/index.js'))) {
  const { default: routes } = await import('./src/routes/index.js');
  app.use('/', routes);
}

app.listen(PORT, () => {
  console.log(`ai-inference-service listening on port ${PORT}`);
});
