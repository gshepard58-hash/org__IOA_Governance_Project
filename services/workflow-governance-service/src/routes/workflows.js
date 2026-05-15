import { Router } from 'express';
import pool from '../../db.js';
import cache from '../lib/cache.js';
import n8nClient from '../lib/n8n-client.js';
import extractor from '../lib/metadata-extractor.js';
import scorer from '../lib/risk-scorer.js';
import policyInference from '../lib/policy-inference.js';

const router = Router();
const wrap = fn => (req, res) => fn(req, res).catch(err => res.status(500).json({ error: err.message }));

// ── GET /workflows ─────────────────────────────────────────────────────────
// List all discovered workflows with optional filters
router.get('/', wrap(async (req, res) => {
  const { risk_level, active, project_id, limit = 50, offset = 0 } = req.query;
  const params = [];
  const where = [];

  if (risk_level)  { params.push(risk_level);        where.push(`risk_level  = $${params.length}`); }
  if (active !== undefined) { params.push(active === 'true'); where.push(`active = $${params.length}`); }
  if (project_id)  { params.push(project_id);        where.push(`project_id  = $${params.length}`); }

  const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  params.push(Math.min(Number(limit) || 50, 200));
  params.push(Number(offset) || 0);

  const { rows } = await pool.query(
    `SELECT id, name, n8n_id, active, risk_score, risk_level, tags,
            project_id, project_name, discovered_at, scored_at, policies_applied
       FROM workflow_governance.workflows
       ${whereClause}
       ORDER BY project_name NULLS LAST, risk_score DESC NULLS LAST
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  res.json(rows);
}));

// ── GET /workflows/n8n ────────────────────────────────────────────────────
// Lightweight list from n8n API enriched with project names. For the SPA picker.
router.get('/n8n', wrap(async (req, res) => {
  // Fetch workflows and projects in parallel; projects may not be supported
  const [workflows, projects] = await Promise.all([
    n8nClient.listWorkflows(),
    n8nClient.listProjects(),
  ]);

  // Build a projectId → name lookup
  const projectMap = Object.fromEntries(projects.map(p => [p.id, p.name]));

  const list = workflows.map(wf => ({
    id:          wf.id,
    name:        wf.name,
    active:      wf.active ?? true,
    tags:        (wf.tags || []).map(t => (typeof t === 'string' ? t : t?.name ?? '')).filter(Boolean),
    project_id:  wf.projectId   || wf.project_id   || null,
    project_name: wf.projectId  ? (projectMap[wf.projectId] ?? null)
                 : wf.project_id ? (projectMap[wf.project_id] ?? null)
                 : null,
    updatedAt:   wf.updatedAt,
  }));

  res.json(list);
}));

// ── POST /workflows/discover ───────────────────────────────────────────────
// Pull all workflows from n8n, classify, score, and upsert to DB
router.post('/discover', wrap(async (req, res) => {
  // Fetch workflows and projects in parallel
  const [workflows, projects] = await Promise.all([
    n8nClient.listWorkflows(),
    n8nClient.listProjects(),
  ]);
  const projectMap = Object.fromEntries(projects.map(p => [p.id, p.name]));
  const results = [];

  for (const wf of workflows) {
    try {
      // Fetch full definition
      const definition = await n8nClient.getWorkflow(wf.id);
      if (!definition) continue;

      // Extract governance metadata
      const metadata = extractor.extract(definition);

      // Score risk
      const riskScore = scorer.scoreWorkflow(metadata);

      const projectId   = wf.projectId || wf.project_id || null;
      const projectName = projectId ? (projectMap[projectId] ?? null) : null;

      // Upsert workflow record
      const { rows: [stored] } = await pool.query(
        `INSERT INTO workflow_governance.workflows
           (id, name, n8n_id, active, owner_id, tags, metadata_json,
            risk_score, risk_level, risk_breakdown_json,
            project_id, project_name, scored_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,NOW(),NOW())
         ON CONFLICT (n8n_id) DO UPDATE
           SET name                = EXCLUDED.name,
               active              = EXCLUDED.active,
               metadata_json       = EXCLUDED.metadata_json,
               risk_score          = EXCLUDED.risk_score,
               risk_level          = EXCLUDED.risk_level,
               risk_breakdown_json = EXCLUDED.risk_breakdown_json,
               project_id          = EXCLUDED.project_id,
               project_name        = EXCLUDED.project_name,
               scored_at           = NOW(),
               updated_at          = NOW()
         RETURNING *`,
        [
          wf.id, wf.name, wf.id, wf.active ?? true,
          wf.ownerId || null,
          wf.tags || [],
          JSON.stringify(metadata),
          riskScore.risk_score,
          riskScore.risk_level,
          JSON.stringify(riskScore),
          projectId,
          projectName,
        ]
      );

      // Upsert nodes (delete + reinsert for simplicity)
      await pool.query('DELETE FROM workflow_governance.workflow_nodes WHERE workflow_id = $1', [wf.id]);
      for (const node of metadata.nodes) {
        await pool.query(
          `INSERT INTO workflow_governance.workflow_nodes
             (id, workflow_id, node_id, node_name, n8n_type, governance_type,
              risk_factors, parameters_json, disabled)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [
            `${wf.id}:${node.node_id || node.node_name}`,
            wf.id, node.node_id, node.node_name, node.n8n_type,
            node.governance_type, node.risk_factors,
            JSON.stringify(node.parameters_json), node.disabled,
          ]
        );
      }

      // Upsert PII exposure
      await pool.query('DELETE FROM workflow_governance.workflow_pii_exposure WHERE workflow_id = $1', [wf.id]);
      for (const risk of metadata.piiExposure.risks) {
        await pool.query(
          `INSERT INTO workflow_governance.workflow_pii_exposure
             (workflow_id, pii_type, node_name, field_location, masked, encrypted)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [wf.id, risk.pii_type, risk.node_name, risk.field_location, risk.masked, risk.encrypted]
        );
      }

      // Cache invalidation
      await cache.del(`workflow:${wf.id}`);
      await cache.del('workflow:list');

      results.push({ id: wf.id, name: wf.name, risk_score: riskScore.risk_score, risk_level: riskScore.risk_level });
    } catch (err) {
      console.error(`[discover] Failed to process workflow ${wf.id}: ${err.message}`);
      results.push({ id: wf.id, name: wf.name, error: err.message });
    }
  }

  res.status(202).json({ discovered: results.length, workflows: results });
}));

// ── POST /workflows/import ────────────────────────────────────────────────
// Fetch a single workflow from n8n by ID, score it, and upsert to governance DB.
// Tags are normalized to string names so they store correctly in TEXT[] column.
router.post('/import', wrap(async (req, res) => {
  const { n8n_id } = req.body;
  if (!n8n_id) return res.status(400).json({ error: 'n8n_id is required' });

  const [definition, projects] = await Promise.all([
    n8nClient.getWorkflow(n8n_id),
    n8nClient.listProjects(),
  ]);
  if (!definition) return res.status(404).json({ error: `Workflow ${n8n_id} not found in n8n` });

  // Normalize tags: n8n returns [{id,name,...}] — extract names for TEXT[] column
  const tagNames = (definition.tags || [])
    .map(t => (typeof t === 'string' ? t : t?.name ?? ''))
    .filter(Boolean);

  const projectMap  = Object.fromEntries(projects.map(p => [p.id, p.name]));
  const projectId   = definition.projectId || definition.project_id || null;
  const projectName = projectId ? (projectMap[projectId] ?? null) : null;

  const metadata  = extractor.extract(definition);
  const riskScore = scorer.scoreWorkflow(metadata, tagNames);

  const { rows: [stored] } = await pool.query(
    `INSERT INTO workflow_governance.workflows
       (id, name, n8n_id, active, tags, metadata_json,
        risk_score, risk_level, risk_breakdown_json,
        project_id, project_name, scored_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW(),NOW())
     ON CONFLICT (n8n_id) DO UPDATE
       SET name                = EXCLUDED.name,
           active              = EXCLUDED.active,
           tags                = EXCLUDED.tags,
           metadata_json       = EXCLUDED.metadata_json,
           risk_score          = EXCLUDED.risk_score,
           risk_level          = EXCLUDED.risk_level,
           risk_breakdown_json = EXCLUDED.risk_breakdown_json,
           project_id          = EXCLUDED.project_id,
           project_name        = EXCLUDED.project_name,
           scored_at           = NOW(),
           updated_at          = NOW()
     RETURNING *`,
    [
      definition.id, definition.name, definition.id,
      definition.active ?? true,
      tagNames,
      JSON.stringify(metadata),
      riskScore.risk_score, riskScore.risk_level,
      JSON.stringify(riskScore),
      projectId,
      projectName,
    ]
  );

  // Upsert nodes
  await pool.query('DELETE FROM workflow_governance.workflow_nodes WHERE workflow_id = $1', [definition.id]);
  for (const node of metadata.nodes) {
    await pool.query(
      `INSERT INTO workflow_governance.workflow_nodes
         (id, workflow_id, node_id, node_name, n8n_type, governance_type,
          risk_factors, parameters_json, disabled)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (id) DO NOTHING`,
      [
        `${definition.id}:${node.node_id || node.node_name}`,
        definition.id, node.node_id, node.node_name, node.n8n_type,
        node.governance_type, node.risk_factors,
        JSON.stringify(node.parameters_json), node.disabled,
      ]
    );
  }

  // Upsert PII exposure
  await pool.query('DELETE FROM workflow_governance.workflow_pii_exposure WHERE workflow_id = $1', [definition.id]);
  for (const risk of metadata.piiExposure.risks) {
    await pool.query(
      `INSERT INTO workflow_governance.workflow_pii_exposure
         (workflow_id, pii_type, node_name, field_location, masked, encrypted)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [definition.id, risk.pii_type, risk.node_name, risk.field_location, risk.masked, risk.encrypted]
    );
  }

  await cache.del(`workflow:${definition.id}`);
  await cache.del('workflow:list');

  res.status(201).json({
    id:               stored.id,
    name:             stored.name,
    risk_score:       stored.risk_score,
    risk_level:       stored.risk_level,
    tags:             tagNames,
    project_id:       stored.project_id,
    project_name:     stored.project_name,
    top_risk_factors: riskScore.top_risk_factors,
    tag_dimension:    riskScore.dimensions?.governance_tags,
  });
}));

// ── GET /workflows/:id ─────────────────────────────────────────────────────
router.get('/:id', wrap(async (req, res) => {
  const { id } = req.params;

  const cached = await cache.get(`workflow:${id}`);
  if (cached) return res.json(cached);

  const { rows: [wf] } = await pool.query(
    'SELECT * FROM workflow_governance.workflows WHERE id = $1 OR n8n_id = $1',
    [id]
  );
  if (!wf) return res.status(404).json({ error: 'Workflow not found' });

  const [{ rows: nodes }, { rows: pii }, { rows: deps }] = await Promise.all([
    pool.query('SELECT * FROM workflow_governance.workflow_nodes WHERE workflow_id = $1 ORDER BY node_name', [wf.id]),
    pool.query('SELECT * FROM workflow_governance.workflow_pii_exposure WHERE workflow_id = $1', [wf.id]),
    pool.query('SELECT * FROM workflow_governance.workflow_dependencies WHERE workflow_id = $1', [wf.id]),
  ]);

  const result = { ...wf, nodes, pii_exposure: pii, dependencies: deps };
  await cache.set(`workflow:${id}`, result, cache.TTL.RISK);
  res.json(result);
}));

// ── POST /workflows/:id/score ──────────────────────────────────────────────
// Re-score a single workflow by pulling fresh definition from n8n
router.post('/:id/score', wrap(async (req, res) => {
  const { id } = req.params;

  const { rows: [existing] } = await pool.query(
    'SELECT n8n_id FROM workflow_governance.workflows WHERE id = $1 OR n8n_id = $1',
    [id]
  );
  if (!existing) return res.status(404).json({ error: 'Workflow not found' });

  const definition = await n8nClient.getWorkflow(existing.n8n_id);
  if (!definition) return res.status(502).json({ error: 'Could not fetch workflow from n8n' });

  const metadata = extractor.extract(definition);
  const riskScore = scorer.scoreWorkflow(metadata);

  await pool.query(
    `UPDATE workflow_governance.workflows
        SET metadata_json = $1, risk_score = $2, risk_level = $3,
            risk_breakdown_json = $4, scored_at = NOW(), updated_at = NOW()
      WHERE id = $5 OR n8n_id = $5`,
    [JSON.stringify(metadata), riskScore.risk_score, riskScore.risk_level, JSON.stringify(riskScore), id]
  );

  await cache.del(`workflow:${id}`);
  res.json(riskScore);
}));

// ── POST /workflows/:id/policies/apply ────────────────────────────────────
// Infer policies from risk score and push them to governance-service
router.post('/:id/policies/apply', wrap(async (req, res) => {
  const { id } = req.params;

  const { rows: [wf] } = await pool.query(
    'SELECT * FROM workflow_governance.workflows WHERE id = $1 OR n8n_id = $1',
    [id]
  );
  if (!wf) return res.status(404).json({ error: 'Workflow not found' });
  if (!wf.risk_breakdown_json) return res.status(409).json({ error: 'Workflow has not been scored yet — run /score first' });

  const policies = await policyInference.inferPolicies(wf.id, wf.risk_breakdown_json);

  await pool.query(
    'UPDATE workflow_governance.workflows SET policies_applied = true, updated_at = NOW() WHERE id = $1',
    [wf.id]
  );
  await cache.del(`workflow:${id}`);

  res.json({ applied: policies.length, policies });
}));

export default router;
