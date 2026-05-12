import express from 'express';
import { fileURLToPath } from 'url';
import swaggerUi from 'swagger-ui-express';
import pool from './db.js';
import { swaggerSpec } from './swagger.js';
import metricsRouter from './src/routes/metrics.js';

const app = express();
const PORT = process.env.PORT || 3304;

app.use(express.json());
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get('/docs.json', (_req, res) => res.json(swaggerSpec));
app.use('/metrics', metricsRouter);

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', service: 'telemetry-service', db: 'connected' });
  } catch {
    res.status(503).json({ status: 'degraded', service: 'telemetry-service', db: 'disconnected' });
  }
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  app.listen(PORT, () => console.log(`telemetry-service listening on port ${PORT}`));
}

export default app;
