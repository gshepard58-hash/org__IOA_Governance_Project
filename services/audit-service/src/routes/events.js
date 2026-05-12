import { Router } from 'express';
import pool from '../../db.js';

const router = Router();
const wrap = fn => (req, res) => fn(req, res).catch(err => {
  console.error(err.message);
  res.status(500).json({ error: err.message });
});

// Record an audit event
router.post('/', wrap(async (req, res) => {
  const { event_type, actor_id, actor_type, resource_type, resource_id, action, outcome, metadata_json } = req.body;
  const required = { event_type, actor_id, actor_type, resource_type, resource_id, action, outcome };
  const missing = Object.entries(required).filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) return res.status(400).json({ error: `Missing required fields: ${missing.join(', ')}` });

  const { rows: [event] } = await pool.query(
    `INSERT INTO audit_events
       (event_type, actor_id, actor_type, resource_type, resource_id, action, outcome, metadata_json)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [event_type, actor_id, actor_type, resource_type, resource_id, action, outcome, metadata_json ?? null]
  );
  res.status(201).json(event);
}));

// Query audit events
router.get('/', wrap(async (req, res) => {
  const { actor_id, actor_type, resource_type, resource_id, event_type, outcome, from, to, limit = 100, offset = 0 } = req.query;
  const conditions = [];
  const params = [];

  if (actor_id)      { conditions.push(`actor_id = $${params.push(actor_id)}`); }
  if (actor_type)    { conditions.push(`actor_type = $${params.push(actor_type)}`); }
  if (resource_type) { conditions.push(`resource_type = $${params.push(resource_type)}`); }
  if (resource_id)   { conditions.push(`resource_id = $${params.push(resource_id)}`); }
  if (event_type)    { conditions.push(`event_type = $${params.push(event_type)}`); }
  if (outcome)       { conditions.push(`outcome = $${params.push(outcome)}`); }
  if (from)          { conditions.push(`created_at >= $${params.push(from)}`); }
  if (to)            { conditions.push(`created_at <= $${params.push(to)}`); }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  params.push(Math.min(Number(limit), 500), Number(offset));

  const { rows } = await pool.query(
    `SELECT * FROM audit_events ${where} ORDER BY created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  res.json(rows);
}));

// Get single event
router.get('/:id', wrap(async (req, res) => {
  const { rows: [event] } = await pool.query(
    'SELECT * FROM audit_events WHERE id = $1', [req.params.id]
  );
  if (!event) return res.status(404).json({ error: 'Event not found' });
  res.json(event);
}));

export default router;
