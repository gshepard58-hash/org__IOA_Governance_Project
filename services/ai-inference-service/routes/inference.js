import { Router } from 'express';
import pool from '../db.js';

const router = Router();

router.post('/', async (req, res) => {
  const { model_id, input_hash, output_json, latency_ms, status = 'pending', error_message } = req.body;
  if (!model_id || !input_hash) return res.status(400).json({ error: 'model_id and input_hash are required' });
  try {
    const { rows } = await pool.query(
      `INSERT INTO inference_requests (model_id, input_hash, output_json, latency_ms, status, error_message)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [model_id, input_hash, output_json ? JSON.stringify(output_json) : null, latency_ms, status, error_message],
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const reqResult = await pool.query(
      'SELECT * FROM inference_requests WHERE id = $1',
      [req.params.id],
    );
    if (!reqResult.rows.length) return res.status(404).json({ error: 'Inference request not found' });

    const decResult = await pool.query(
      'SELECT * FROM decisions WHERE inference_request_id = $1 ORDER BY created_at',
      [req.params.id],
    );
    res.json({ ...reqResult.rows[0], decisions: decResult.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/decisions', async (req, res) => {
  const { policy_id, outcome, confidence, reasoning_json } = req.body;
  if (!outcome) return res.status(400).json({ error: 'outcome is required' });
  try {
    const { rows } = await pool.query(
      `INSERT INTO decisions (inference_request_id, policy_id, outcome, confidence, reasoning_json)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [req.params.id, policy_id, outcome, confidence, reasoning_json ? JSON.stringify(reasoning_json) : null],
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
