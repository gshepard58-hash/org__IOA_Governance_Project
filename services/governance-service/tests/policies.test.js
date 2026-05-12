import { vi, describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('../db.js', () => ({ default: { query: vi.fn() } }));
import pool from '../db.js';
import app from '../index.js';

const POLICY = {
  id: 'aaaaaaaa-0000-0000-0000-000000000001',
  name: 'Test Policy',
  description: 'desc',
  status: 'draft',
  version: 1,
  created_at: '2026-05-11T00:00:00Z',
  updated_at: '2026-05-11T00:00:00Z',
};
const RULE = { id: 'bbbbbbbb-0000-0000-0000-000000000001', policy_id: POLICY.id, condition_json: { key: 'val' }, action: 'allow', priority: 0 };
const BINDING = { id: 'cccccccc-0000-0000-0000-000000000001', policy_id: POLICY.id, entity_type: 'model', entity_id: 'gpt-4', effective_from: '2026-05-11T00:00:00Z' };

beforeEach(() => vi.clearAllMocks());

describe('GET /policies', () => {
  it('returns paginated list', async () => {
    pool.query.mockResolvedValueOnce({ rows: [POLICY] });
    const res = await request(app).get('/policies');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.limit).toBe(20);
  });

  it('passes status filter to query', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await request(app).get('/policies?status=active');
    const call = pool.query.mock.calls[0];
    expect(call[0]).toContain('WHERE status');
    expect(call[1]).toContain('active');
  });

  it('returns 500 on DB error', async () => {
    pool.query.mockRejectedValueOnce(new Error('db down'));
    const res = await request(app).get('/policies');
    expect(res.status).toBe(500);
  });
});

describe('POST /policies', () => {
  it('creates a policy and returns 201', async () => {
    pool.query.mockResolvedValueOnce({ rows: [POLICY] });
    const res = await request(app).post('/policies').send({ name: 'Test Policy' });
    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Test Policy');
  });

  it('returns 400 when name is missing', async () => {
    const res = await request(app).post('/policies').send({ description: 'no name' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/name/i);
  });

  it('returns 409 on duplicate name', async () => {
    pool.query.mockRejectedValueOnce({ code: '23505', message: 'dup' });
    const res = await request(app).post('/policies').send({ name: 'Dup' });
    expect(res.status).toBe(409);
  });
});

describe('GET /policies/:id', () => {
  it('returns the policy', async () => {
    pool.query.mockResolvedValueOnce({ rows: [POLICY] });
    const res = await request(app).get(`/policies/${POLICY.id}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(POLICY.id);
  });

  it('returns 404 when not found', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).get('/policies/does-not-exist');
    expect(res.status).toBe(404);
  });
});

describe('PUT /policies/:id', () => {
  it('updates the policy', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ ...POLICY, status: 'active' }] });
    const res = await request(app).put(`/policies/${POLICY.id}`).send({ status: 'active' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('active');
  });

  it('returns 404 when not found', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).put('/policies/does-not-exist').send({ status: 'active' });
    expect(res.status).toBe(404);
  });
});

describe('DELETE /policies/:id', () => {
  it('deletes and returns 204', async () => {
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

describe('GET /policies/:id/rules', () => {
  it('returns rules sorted by priority', async () => {
    pool.query.mockResolvedValueOnce({ rows: [RULE] });
    const res = await request(app).get(`/policies/${POLICY.id}/rules`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
  });
});

describe('POST /policies/:id/rules', () => {
  it('creates a rule', async () => {
    pool.query.mockResolvedValueOnce({ rows: [RULE] });
    const res = await request(app)
      .post(`/policies/${POLICY.id}/rules`)
      .send({ condition_json: { key: 'val' }, action: 'allow' });
    expect(res.status).toBe(201);
  });

  it('returns 400 when action is missing', async () => {
    const res = await request(app)
      .post(`/policies/${POLICY.id}/rules`)
      .send({ condition_json: { key: 'val' } });
    expect(res.status).toBe(400);
  });

  it('returns 400 when condition_json is missing', async () => {
    const res = await request(app)
      .post(`/policies/${POLICY.id}/rules`)
      .send({ action: 'deny' });
    expect(res.status).toBe(400);
  });
});

describe('DELETE /policies/:id/rules/:ruleId', () => {
  it('deletes and returns 204', async () => {
    pool.query.mockResolvedValueOnce({ rowCount: 1 });
    const res = await request(app).delete(`/policies/${POLICY.id}/rules/${RULE.id}`);
    expect(res.status).toBe(204);
  });

  it('returns 404 when not found', async () => {
    pool.query.mockResolvedValueOnce({ rowCount: 0 });
    const res = await request(app).delete(`/policies/${POLICY.id}/rules/does-not-exist`);
    expect(res.status).toBe(404);
  });
});

describe('GET /policies/:id/bindings', () => {
  it('returns bindings', async () => {
    pool.query.mockResolvedValueOnce({ rows: [BINDING] });
    const res = await request(app).get(`/policies/${POLICY.id}/bindings`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
  });
});

describe('POST /policies/:id/bindings', () => {
  it('creates a binding', async () => {
    pool.query.mockResolvedValueOnce({ rows: [BINDING] });
    const res = await request(app)
      .post(`/policies/${POLICY.id}/bindings`)
      .send({ entity_type: 'model', entity_id: 'gpt-4' });
    expect(res.status).toBe(201);
  });

  it('returns 400 when entity_id is missing', async () => {
    const res = await request(app)
      .post(`/policies/${POLICY.id}/bindings`)
      .send({ entity_type: 'model' });
    expect(res.status).toBe(400);
  });

  it('returns 409 on duplicate binding', async () => {
    pool.query.mockRejectedValueOnce({ code: '23505', message: 'dup' });
    const res = await request(app)
      .post(`/policies/${POLICY.id}/bindings`)
      .send({ entity_type: 'model', entity_id: 'gpt-4' });
    expect(res.status).toBe(409);
  });
});
