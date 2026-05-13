import { Router } from 'express';
import pool from '../../db.js';

const router = Router();
const wrap = fn => (req, res) => fn(req, res).catch(err => res.status(500).json({ error: err.message }));

// ── GET /risk/summary ──────────────────────────────────────────────────────
// Aggregate risk dashboard: distribution, top offenders, PII stats
router.get('/summary', wrap(async (_req, res) => {
  const [totals, distribution, topRisk, piiStats] = await Promise.all([
    pool.query(`
      SELECT
        COUNT(*)::int                                              AS total_workflows,
        COUNT(*) FILTER (WHERE active)::int                        AS active_workflows,
        COUNT(*) FILTER (WHERE risk_score IS NOT NULL)::int        AS scored_workflows,
        COUNT(*) FILTER (WHERE policies_applied)::int              AS policies_applied,
        ROUND(AVG(risk_score)::numeric, 2)                         AS avg_risk_score
      FROM workflow_governance.workflows
    `),
    pool.query(`
      SELECT risk_level, COUNT(*)::int AS count
      FROM workflow_governance.workflows
      WHERE risk_level IS NOT NULL
      GROUP BY risk_level
      ORDER BY
        CASE risk_level
          WHEN 'CRITICAL' THEN 1 WHEN 'HIGH' THEN 2
          WHEN 'MEDIUM' THEN 3   ELSE 4
        END
    `),
    pool.query(`
      SELECT id, name, risk_score, risk_level, top_factors
      FROM (
        SELECT id, name, risk_score, risk_level,
               risk_breakdown_json->'top_risk_factors' AS top_factors
        FROM workflow_governance.workflows
        WHERE risk_score IS NOT NULL
        ORDER BY risk_score DESC
        LIMIT 5
      ) t
    `),
    pool.query(`
      SELECT pii_type, COUNT(DISTINCT workflow_id)::int AS workflow_count,
             SUM(CASE WHEN NOT masked THEN 1 ELSE 0 END)::int AS unmasked_count
      FROM workflow_governance.workflow_pii_exposure
      GROUP BY pii_type
      ORDER BY workflow_count DESC
    `),
  ]);

  res.json({
    ...totals.rows[0],
    risk_distribution: distribution.rows,
    top_risk_workflows: topRisk.rows,
    pii_exposure_summary: piiStats.rows,
    generated_at: new Date().toISOString(),
  });
}));

// ── GET /risk/nodes ────────────────────────────────────────────────────────
// Aggregate view of high-risk node types across all workflows
router.get('/nodes', wrap(async (_req, res) => {
  const { rows } = await pool.query(`
    SELECT
      governance_type,
      COUNT(*)::int                          AS total_nodes,
      COUNT(DISTINCT workflow_id)::int        AS workflow_count,
      ARRAY_AGG(DISTINCT unnested_factor)
        FILTER (WHERE unnested_factor IS NOT NULL) AS common_risk_factors
    FROM workflow_governance.workflow_nodes
    CROSS JOIN UNNEST(risk_factors) AS unnested_factor
    GROUP BY governance_type
    ORDER BY total_nodes DESC
  `);
  res.json(rows);
}));

export default router;
