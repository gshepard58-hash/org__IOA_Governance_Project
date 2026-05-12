import express from 'express';
import { fileURLToPath } from 'url';
import swaggerUi from 'swagger-ui-express';
import pool from './db.js';
import { swaggerSpec } from './swagger.js';
import modelsRouter from './src/routes/models.js';
import inferenceRouter from './src/routes/inference.js';

const app = express();
const PORT = process.env.PORT || 3301;

app.use(express.json());
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get('/docs.json', (_req, res) => res.json(swaggerSpec));
app.use('/models', modelsRouter);
app.use('/inference', inferenceRouter);

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', service: 'ai-inference-service', db: 'connected' });
  } catch {
    res.status(503).json({ status: 'degraded', service: 'ai-inference-service', db: 'disconnected' });
  }
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  app.listen(PORT, () => console.log(`ai-inference-service listening on port ${PORT}`));
}

export default app;
