import { vi, describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('../db.js', () => ({ default: { query: vi.fn() } }));
import pool from '../db.js';
import app from '../index.js';

const POLICY = {
  id: 'aaaaaaaa-0000-0000-0000-000000000001',
  name: 'Test Policy',
  description: 'A test policy',
  status: 'draft',
  version: 1,
  created_at: '2026-05-11T00:00:00Z',
  updated_at: '2026-05-11T00:00:00Z',
};
const RULE = { id: 'bbbbbbbb-0000-0000-0000-000000000001', policy_id: POLICY.id, action: 'deny', priority: 0 };
const BINDING = { id: 'cccccccc-0000-0000-0000-000000000001', policy_id: POLICY.id, entity_type: 'model', entity_id: 'model-1' };

beforeEach(() => vi.clearAllMocks());

describe('GET /policies', () => {
  it('returns list of policies', async () => {
    pool.query.mockResolvedValueOnce({ rows: [POLICY] });
    const res = await request(app).get('/policies');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });

  it('filters by status', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await request(app).get('/policies?status=active');
    expect(pool.query.mock.calls[0][0]).toContain('status');
  });
});

describe('GET /policies/:id', () => {
  it('returns policy with rules and bindings', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [POLICY] })
      .mockResolvedValueOnce({ rows: [RULE] })
      .mockResolvedValueOnce({ rows: [BINDING] });
    const res = await request(app).get(`/policies/${POLICY.id}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(POLICY.id);
    expect(res.body.rules).toHaveLength(1);
    expect(res.body.bindings).toHaveLength(1);
  });

  it('returns 404 when not found', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).get('/policies/does-not-exist');
    expect(res.status).toBe(404);
  });
});

describe('POST /policies', () => {
  it('creates a policy', async () => {
    pool.query.mockResolvedValueOnce({ rows: [POLICY] });
    const res = await request(app).post('/policies').send({ name: 'Test Policy' });
    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Test Policy');
  });

  it('returns 400 when name is missing', async () => {
    const res = await request(app).post('/policies').send({ description: 'oops' });
    expect(res.status).toBe(400);
  });
});

describe('PUT /policies/:id', () => {
  it('updates policy name and description', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ ...POLICY, name: 'Updated' }] });
    const res = await request(app).put(`/policies/${POLICY.id}`).send({ name: 'Updated' });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Updated');
  });

  it('returns 404 when not found', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).put('/policies/does-not-exist').send({ name: 'x' });
    expect(res.status).toBe(404);
  });
});

describe('PATCH /policies/:id/status', () => {
  it('activates a policy and snapshots version', async () => {
    const activated = { ...POLICY, status: 'active', version: 2 };
    pool.query
      .mockResolvedValueOnce({ rows: [activated] })
      .mockResolvedValueOnce({ rows: [] });
    const res = await request(app).patch(`/policies/${POLICY.id}/status`).send({ status: 'active' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('active');
  });

  it('returns 400 for invalid status value', async () => {
    const res = await request(app).patch(`/policies/${POLICY.id}/status`).send({ status: 'invalid' });
    expect(res.status).toBe(400);
  });

  it('returns 404 when not found', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).patch('/policies/does-not-exist/status').send({ status: 'active' });
    expect(res.status).toBe(404);
  });
});

describe('DELETE /policies/:id', () => {
  it('deletes a policy', async () => {
    pool.query.mockResolvedValueOnce({ rowCount: 1 });
    const res = await request(app).delete(`/policies/${POLICY.id}`);
    expect(res.status).toBe(204);
  });

  it('returns 404 when not found', async () => {
    pool.query.mockResolvedValueOnce({ rowCount: 0 });
    const res = await request(app).delete('/policies/does-not-exist');
    expect(res.status).toBe(404);
  });
});

describe('POST /policies/:id/rules', () => {
  it('adds a rule', async () => {
    pool.query.mockResolvedValueOnce({ rows: [RULE] });
    const res = await request(app)
      .post(`/policies/${POLICY.id}/rules`)
      .send({ condition_json: { field: 'status' }, action: 'deny' });
    expect(res.status).toBe(201);
  });

  it('returns 400 when condition_json is missing', async () => {
    const res = await request(app).post(`/policies/${POLICY.id}/rules`).send({ action: 'deny' });
    expect(res.status).toBe(400);
  });

  it('returns 400 when action is missing', async () => {
    const res = await request(app).post(`/policies/${POLICY.id}/rules`).send({ condition_json: { field: 'x' } });
    expect(res.status).toBe(400);
  });
});

describe('DELETE /policies/:id/rules/:ruleId', () => {
  it('deletes a rule', async () => {
    pool.query.mockResolvedValueOnce({ rowCount: 1 });
    const res = await request(app).delete(`/policies/${POLICY.id}/rules/${RULE.id}`);
    expect(res.status).toBe(204);
  });

  it('returns 404 when not found', async () => {
    pool.query.mockResolvedValueOnce({ rowCount: 0 });
    const res = await request(app).delete(`/policies/${POLICY.id}/rules/bad-id`);
    expect(res.status).toBe(404);
  });
});

describe('GET /policies/:id/bindings', () => {
  it('returns bindings for a policy', async () => {
    pool.query.mockResolvedValueOnce({ rows: [BINDING] });
    const res = await request(app).get(`/policies/${POLICY.id}/bindings`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });
});

describe('POST /policies/:id/bindings', () => {
  it('creates a binding', async () => {
    pool.query.mockResolvedValueOnce({ rows: [BINDING] });
    const res = await request(app)
      .post(`/policies/${POLICY.id}/bindings`)
      .send({ entity_type: 'model', entity_id: 'model-1' });
    expect(res.status).toBe(201);
  });

  it('returns 400 when entity_type is missing', async () => {
    const res = await request(app)
      .post(`/policies/${POLICY.id}/bindings`)
      .send({ entity_id: 'model-1' });
    expect(res.status).toBe(400);
  });

  it('returns 400 when entity_id is missing', async () => {
    const res = await request(app)
      .post(`/policies/${POLICY.id}/bindings`)
      .send({ entity_type: 'model' });
    expect(res.status).toBe(400);
  });
});

describe('DELETE /policies/:id/bindings/:bindingId', () => {
  it('deletes a binding', async () => {
    pool.query.mockResolvedValueOnce({ rowCount: 1 });
    const res = await request(app).delete(`/policies/${POLICY.id}/bindings/${BINDING.id}`);
    expect(res.status).toBe(204);
  });

  it('returns 404 when not found', async () => {
    pool.query.mockResolvedValueOnce({ rowCount: 0 });
    const res = await request(app).delete(`/policies/${POLICY.id}/bindings/bad-id`);
    expect(res.status).toBe(404);
  });
});
