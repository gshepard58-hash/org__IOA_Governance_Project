import express from 'express';
import { fileURLToPath } from 'url';
import swaggerUi from 'swagger-ui-express';
import pool from './db.js';
import { swaggerSpec } from './swagger.js';
import rulesRouter from './src/routes/rules.js';
import incidentsRouter from './src/routes/incidents.js';

const app = express();
const PORT = process.env.PORT || 3303;

app.use(express.json());
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get('/docs.json', (_req, res) => res.json(swaggerSpec));
app.use('/rules', rulesRouter);
app.use('/incidents', incidentsRouter);

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', service: 'escalation-service', db: 'connected' });
  } catch {
    res.status(503).json({ status: 'degraded', service: 'escalation-service', db: 'disconnected' });
  }
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  app.listen(PORT, () => console.log(`escalation-service listening on port ${PORT}`));
}

export default app;
