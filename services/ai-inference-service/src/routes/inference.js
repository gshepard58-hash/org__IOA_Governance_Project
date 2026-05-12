import { Router } from 'express';
import { createHash } from 'crypto';
import pool from '../../db.js';

const router = Router();
const wrap = fn => (req, res) => fn(req, res).catch(err => {
  console.error(err.message);
  res.status(500).json({ error: err.message });
});

// List inference requests — static routes MUST come before /:id
router.get('/', wrap(async (req, res) => {
  const { model_id, status, limit = 50, offset = 0 } = req.query;
  const conditions = [];
  const params = [];

  if (model_id) { conditions.push(`model_id = $${params.push(model_id)}`); }
  if (status)   { conditions.push(`status = $${params.push(status)}`); }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  params.push(Number(limit), Number(offset));

  const { rows } = await pool.query(
    `SELECT * FROM inference_requests ${where} ORDER BY created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  res.json(rows);
}));

// List decisions across all requests — must be before /:id
router.get('/decisions', wrap(async (req, res) => {
  const { policy_id, outcome, limit = 50, offset = 0 } = req.query;
  const conditions = [];
  const params = [];

  if (policy_id) { conditions.push(`policy_id = $${params.push(policy_id)}`); }
  if (outcome)   { conditions.push(`outcome = $${params.push(outcome)}`); }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  params.push(Number(limit), Number(offset));

  const { rows } = await pool.query(
    `SELECT * FROM decisions ${where} ORDER BY created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  res.json(rows);
}));

// Submit inference request
router.post('/', wrap(async (req, res) => {
  const { model_id, input } = req.body;
  if (!model_id || !input) return res.status(400).json({ error: 'model_id and input are required' });

  const { rows: [model] } = await pool.query(
    "SELECT * FROM models WHERE id = $1 AND status = 'active'",
    [model_id]
  );
  if (!model) return res.status(404).json({ error: 'Active model not found' });

  const input_hash = createHash('sha256').update(JSON.stringify(input)).digest('hex');

  const { rows: [request] } = await pool.query(
    "INSERT INTO inference_requests (model_id, input_hash, status) VALUES ($1, $2, 'pending') RETURNING *",
    [model_id, input_hash]
  );
  res.status(202).json(request);
}));

// Update inference request (e.g. mark failed, attach output/latency)
router.put('/:id', wrap(async (req, res) => {
  const { status, output_json, latency_ms, error_message } = req.body;
  const { rows: [request] } = await pool.query(
    `UPDATE inference_requests
        SET status        = COALESCE($1, status),
            output_json   = COALESCE($2, output_json),
            latency_ms    = COALESCE($3, latency_ms),
            error_message = COALESCE($4, error_message)
      WHERE id = $5
  RETURNING *`,
    [status ?? null, output_json ?? null, latency_ms ?? null, error_message ?? null, req.params.id],
  );
  if (!request) return res.status(404).json({ error: 'Inference request not found' });
  res.json(request);
}));

// Get one inference request + its decisions
router.get('/:id', wrap(async (req, res) => {
  const { rows: [request] } = await pool.query(
    'SELECT * FROM inference_requests WHERE id = $1', [req.params.id]
  );
  if (!request) return res.status(404).json({ error: 'Inference request not found' });

  const { rows: decisions } = await pool.query(
    'SELECT * FROM decisions WHERE inference_request_id = $1 ORDER BY created_at DESC',
    [req.params.id]
  );
  res.json({ ...request, decisions });
}));

// Record a decision against a request
router.post('/:id/decisions', wrap(async (req, res) => {
  const { policy_id, outcome, confidence, reasoning_json } = req.body;
  if (!outcome) return res.status(400).json({ error: 'outcome is required' });

  const { rows: [decision] } = await pool.query(
    'INSERT INTO decisions (inference_request_id, policy_id, outcome, confidence, reasoning_json) VALUES ($1, $2, $3, $4, $5) RETURNING *',
    [req.params.id, policy_id ?? null, outcome, confidence ?? null, reasoning_json ?? null]
  );

  await pool.query(
    "UPDATE inference_requests SET status = 'completed' WHERE id = $1",
    [req.params.id]
  );
  res.status(201).json(decision);
}));

export default router;
