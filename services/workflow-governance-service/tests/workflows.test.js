import { vi, describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('../db.js', () => ({ default: { query: vi.fn() } }));
vi.mock('../src/lib/cache.js', () => ({
  default: { get: vi.fn().mockResolvedValue(null), set: vi.fn(), del: vi.fn(), TTL: { METADATA: 300, RISK: 3600, LIST: 300 } },
}));
vi.mock('../src/lib/n8n-client.js', () => ({
  default: { listWorkflows: vi.fn(), getWorkflow: vi.fn(), getExecutions: vi.fn() },
}));

import pool from '../db.js';
import n8nClient from '../src/lib/n8n-client.js';
import app from '../index.js';

const WORKFLOW = {
  id: 'wf-abc',
  name: 'Test Workflow',
  n8n_id: 'wf-abc',
  active: true,
  risk_score: 42.5,
  risk_level: 'MEDIUM',
  tags: [],
  discovered_at: '2026-05-13T00:00:00Z',
  scored_at: '2026-05-13T00:00:00Z',
  policies_applied: false,
  metadata_json: {},
  risk_breakdown_json: { risk_score: 42.5, risk_level: 'MEDIUM', dimensions: {}, top_risk_factors: [] },
};

beforeEach(() => vi.clearAllMocks());

describe('GET /workflows', () => {
  it('returns list of workflows', async () => {
    pool.query.mockResolvedValueOnce({ rows: [WORKFLOW] });
    const res = await request(app).get('/workflows');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].id).toBe('wf-abc');
  });

  it('filters by risk_level', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await request(app).get('/workflows?risk_level=HIGH');
    expect(pool.query.mock.calls[0][0]).toContain('risk_level');
  });

  it('filters by active status', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await request(app).get('/workflows?active=true');
    expect(pool.query.mock.calls[0][0]).toContain('active');
  });

  it('caps limit at 200', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await request(app).get('/workflows?limit=9999');
    const sql = pool.query.mock.calls[0][0];
    expect(sql).toContain('LIMIT');
  });
});

describe('GET /workflows/:id', () => {
  it('returns workflow with nodes and PII data', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [WORKFLOW] })
      .mockResolvedValueOnce({ rows: [] })   // nodes
      .mockResolvedValueOnce({ rows: [] })   // pii
      .mockResolvedValueOnce({ rows: [] });  // deps
    const res = await request(app).get('/workflows/wf-abc');
    expect(res.status).toBe(200);
    expect(res.body.id).toBe('wf-abc');
    expect(res.body).toHaveProperty('nodes');
    expect(res.body).toHaveProperty('pii_exposure');
  });

  it('returns 404 when not found', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).get('/workflows/does-not-exist');
    expect(res.status).toBe(404);
  });
});

describe('POST /workflows/discover', () => {
  it('discovers and stores workflows from n8n', async () => {
    const n8nWorkflow = { id: 'wf-abc', name: 'Test', active: true, nodes: [], connections: {}, settings: {} };
    n8nClient.listWorkflows.mockResolvedValueOnce([{ id: 'wf-abc', name: 'Test', active: true }]);
    n8nClient.getWorkflow.mockResolvedValueOnce(n8nWorkflow);
    pool.query
      .mockResolvedValueOnce({ rows: [WORKFLOW] })  // upsert
      .mockResolvedValueOnce({ rows: [] })            // delete nodes
      .mockResolvedValueOnce({ rows: [] });           // delete pii

    const res = await request(app).post('/workflows/discover');
    expect(res.status).toBe(202);
    expect(res.body).toHaveProperty('discovered');
    expect(res.body.discovered).toBe(1);
  });

  it('returns 500 on n8n API failure', async () => {
    n8nClient.listWorkflows.mockRejectedValueOnce(new Error('N8N_API_KEY not set'));
    const res = await request(app).post('/workflows/discover');
    expect(res.status).toBe(500);
  });
});

describe('POST /workflows/:id/score', () => {
  it('rescores an existing workflow', async () => {
    const n8nWorkflow = { id: 'wf-abc', name: 'Test', active: true, nodes: [], connections: {}, settings: {} };
    pool.query
      .mockResolvedValueOnce({ rows: [{ n8n_id: 'wf-abc' }] })  // find existing
      .mockResolvedValueOnce({ rows: [] });                        // update
    n8nClient.getWorkflow.mockResolvedValueOnce(n8nWorkflow);

    const res = await request(app).post('/workflows/wf-abc/score');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('risk_score');
    expect(res.body).toHaveProperty('risk_level');
  });

  it('returns 404 when workflow not found', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).post('/workflows/bad-id/score');
    expect(res.status).toBe(404);
  });

  it('returns 502 when n8n returns null', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ n8n_id: 'wf-abc' }] });
    n8nClient.getWorkflow.mockResolvedValueOnce(null);
    const res = await request(app).post('/workflows/wf-abc/score');
    expect(res.status).toBe(502);
  });
});

describe('POST /workflows/:id/policies/apply', () => {
  it('returns 404 for unknown workflow', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).post('/workflows/unknown/policies/apply');
    expect(res.status).toBe(404);
  });

  it('returns 409 when workflow has not been scored', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ ...WORKFLOW, risk_breakdown_json: null }] });
    const res = await request(app).post('/workflows/wf-abc/policies/apply');
    expect(res.status).toBe(409);
  });
});
