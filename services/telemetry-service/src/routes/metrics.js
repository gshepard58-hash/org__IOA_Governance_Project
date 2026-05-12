import { Router } from 'express';
import pool from '../../db.js';

const router = Router();
const wrap = fn => (req, res) => fn(req, res).catch(err => {
  console.error(err.message);
  res.status(500).json({ error: err.message });
});

// Ingest one metric or a batch array
router.post('/', wrap(async (req, res) => {
  const items = Array.isArray(req.body) ? req.body : [req.body];
  const required = items.filter(m => !m.service_name || !m.metric_name || m.value === undefined);
  if (required.length) return res.status(400).json({ error: 'Each metric requires service_name, metric_name, and value' });

  const rows = items.map(m => [
    m.time ?? new Date(),
    m.service_name,
    m.metric_name,
    m.value,
    m.labels_json ?? {},
  ]);

  // Batch insert
  const placeholders = rows.map((_, i) => `($${i * 5 + 1}, $${i * 5 + 2}, $${i * 5 + 3}, $${i * 5 + 4}, $${i * 5 + 5})`).join(', ');
  await pool.query(
    `INSERT INTO metrics (time, service_name, metric_name, value, labels_json) VALUES ${placeholders}`,
    rows.flat()
  );
  res.status(202).json({ ingested: rows.length });
}));

// Query metrics
router.get('/', wrap(async (req, res) => {
  const { service_name, metric_name, from, to, limit = 500 } = req.query;
  const conditions = [];
  const params = [];

  if (service_name) { conditions.push(`service_name = $${params.push(service_name)}`); }
  if (metric_name)  { conditions.push(`metric_name = $${params.push(metric_name)}`); }
  if (from)         { conditions.push(`time >= $${params.push(from)}`); }
  if (to)           { conditions.push(`time <= $${params.push(to)}`); }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  params.push(Math.min(Number(limit), 5000));

  const { rows } = await pool.query(
    `SELECT time, service_name, metric_name, value, labels_json
       FROM metrics ${where}
      ORDER BY time DESC
      LIMIT $${params.length}`,
    params
  );
  res.json(rows);
}));

// Aggregated summary: avg/min/max per service + metric over a window
router.get('/summary', wrap(async (req, res) => {
  const { from, to } = req.query;
  const conditions = [];
  const params = [];

  if (from) { conditions.push(`time >= $${params.push(from)}`); }
  if (to)   { conditions.push(`time <= $${params.push(to)}`); }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await pool.query(
    `SELECT
       service_name,
       metric_name,
       COUNT(*)              AS samples,
       ROUND(AVG(value)::numeric, 4) AS avg,
       ROUND(MIN(value)::numeric, 4) AS min,
       ROUND(MAX(value)::numeric, 4) AS max,
       MIN(time)             AS from,
       MAX(time)             AS to
     FROM metrics ${where}
     GROUP BY service_name, metric_name
     ORDER BY service_name, metric_name`,
    params
  );
  res.json(rows);
}));

export default router;
