import { Router } from 'express';
import pool from '../../db.js';

const router = Router();
const wrap = fn => (req, res) => fn(req, res).catch(err => {
  console.error(err.message);
  res.status(500).json({ error: err.message });
});

// List policies
router.get('/', wrap(async (req, res) => {
  const { status } = req.query;
  const { rows } = status
    ? await pool.query('SELECT * FROM policies WHERE status = $1 ORDER BY created_at DESC', [status])
    : await pool.query('SELECT * FROM policies ORDER BY created_at DESC');
  res.json(rows);
}));

// Get one policy with rules and bindings
router.get('/:id', wrap(async (req, res) => {
  const { rows: [policy] } = await pool.query('SELECT * FROM policies WHERE id = $1', [req.params.id]);
  if (!policy) return res.status(404).json({ error: 'Policy not found' });

  const [{ rows: rules }, { rows: bindings }] = await Promise.all([
    pool.query('SELECT * FROM policy_rules WHERE policy_id = $1 ORDER BY priority', [req.params.id]),
    pool.query('SELECT * FROM policy_bindings WHERE policy_id = $1 ORDER BY created_at DESC', [req.params.id]),
  ]);
  res.json({ ...policy, rules, bindings });
}));

// Create policy
router.post('/', wrap(async (req, res) => {
  const { name, description, status = 'draft' } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });

  const { rows: [policy] } = await pool.query(
    'INSERT INTO policies (name, description, status) VALUES ($1, $2, $3) RETURNING *',
    [name, description ?? null, status]
  );
  res.status(201).json(policy);
}));

// Update policy metadata
router.put('/:id', wrap(async (req, res) => {
  const { name, description } = req.body;
  const { rows: [policy] } = await pool.query(
    `UPDATE policies
        SET name        = COALESCE($1, name),
            description = COALESCE($2, description),
            updated_at  = NOW()
      WHERE id = $3
  RETURNING *`,
    [name ?? null, description ?? null, req.params.id]
  );
  if (!policy) return res.status(404).json({ error: 'Policy not found' });
  res.json(policy);
}));

// Change status + snapshot version
router.patch('/:id/status', wrap(async (req, res) => {
  const VALID = ['draft', 'active', 'inactive', 'archived'];
  const { status } = req.body;
  if (!VALID.includes(status)) return res.status(400).json({ error: `status must be one of: ${VALID.join(', ')}` });

  const { rows: [policy] } = await pool.query(
    'UPDATE policies SET status = $1, version = version + 1, updated_at = NOW() WHERE id = $2 RETURNING *',
    [status, req.params.id]
  );
  if (!policy) return res.status(404).json({ error: 'Policy not found' });

  await pool.query(
    'INSERT INTO policy_versions (policy_id, version, snapshot_json) VALUES ($1, $2, $3)',
    [policy.id, policy.version, policy]
  );
  res.json(policy);
}));

// Delete policy
router.delete('/:id', wrap(async (req, res) => {
  const { rowCount } = await pool.query('DELETE FROM policies WHERE id = $1', [req.params.id]);
  if (!rowCount) return res.status(404).json({ error: 'Policy not found' });
  res.status(204).end();
}));

// --- Rules ---

router.post('/:id/rules', wrap(async (req, res) => {
  const { condition_json, action, priority = 0 } = req.body;
  if (!condition_json || !action) return res.status(400).json({ error: 'condition_json and action are required' });

  const { rows: [rule] } = await pool.query(
    'INSERT INTO policy_rules (policy_id, condition_json, action, priority) VALUES ($1, $2, $3, $4) RETURNING *',
    [req.params.id, condition_json, action, priority]
  );
  res.status(201).json(rule);
}));

router.delete('/:id/rules/:ruleId', wrap(async (req, res) => {
  const { rowCount } = await pool.query(
    'DELETE FROM policy_rules WHERE id = $1 AND policy_id = $2',
    [req.params.ruleId, req.params.id]
  );
  if (!rowCount) return res.status(404).json({ error: 'Rule not found' });
  res.status(204).end();
}));

// --- Bindings ---

router.get('/:id/bindings', wrap(async (req, res) => {
  const { rows } = await pool.query(
    'SELECT * FROM policy_bindings WHERE policy_id = $1 ORDER BY created_at DESC',
    [req.params.id]
  );
  res.json(rows);
}));

router.post('/:id/bindings', wrap(async (req, res) => {
  const { entity_type, entity_id, effective_from, effective_to } = req.body;
  if (!entity_type || !entity_id) return res.status(400).json({ error: 'entity_type and entity_id are required' });

  const { rows: [binding] } = await pool.query(
    `INSERT INTO policy_bindings (policy_id, entity_type, entity_id, effective_from, effective_to)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (policy_id, entity_type, entity_id)
       DO UPDATE SET effective_from = EXCLUDED.effective_from, effective_to = EXCLUDED.effective_to
     RETURNING *`,
    [req.params.id, entity_type, entity_id, effective_from ?? new Date(), effective_to ?? null]
  );
  res.status(201).json(binding);
}));

router.delete('/:id/bindings/:bindingId', wrap(async (req, res) => {
  const { rowCount } = await pool.query(
    'DELETE FROM policy_bindings WHERE id = $1 AND policy_id = $2',
    [req.params.bindingId, req.params.id]
  );
  if (!rowCount) return res.status(404).json({ error: 'Binding not found' });
  res.status(204).end();
}));

export default router;
