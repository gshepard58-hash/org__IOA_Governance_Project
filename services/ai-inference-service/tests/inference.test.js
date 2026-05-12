import { vi, describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('../db.js', () => ({ default: { query: vi.fn() } }));
import pool from '../db.js';
import app from '../index.js';

const REQ = {
  id: 'aaaaaaaa-0000-0000-0000-000000000001',
  model_id: 'bbbbbbbb-0000-0000-0000-000000000001',
  input_hash: 'abc123',
  status: 'pending',
  created_at: '2026-05-11T00:00:00Z',
};
const DECISION = {
  id: 'cccccccc-0000-0000-0000-000000000001',
  inference_request_id: REQ.id,
  outcome: 'allow',
  confidence: 0.95,
  created_at: '2026-05-11T00:00:00Z',
};

beforeEach(() => vi.clearAllMocks());

describe('GET /inference', () => {
  it('returns paginated inference list', async () => {
    pool.query.mockResolvedValueOnce({ rows: [REQ] });
    const res = await request(app).get('/inference');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.limit).toBe(20);
  });

  it('filters by model_id', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await request(app).get(`/inference?model_id=${REQ.model_id}`);
    expect(pool.query.mock.calls[0][0]).toContain('model_id');
  });

  it('filters by status', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await request(app).get('/inference?status=pending');
    expect(pool.query.mock.calls[0][0]).toContain('status');
  });
});

describe('POST /inference', () => {
  it('creates an inference request', async () => {
    pool.query.mockResolvedValueOnce({ rows: [REQ] });
    const res = await request(app)
      .post('/inference')
      .send({ model_id: REQ.model_id, input_hash: 'abc123' });
    expect(res.status).toBe(201);
    expect(res.body.input_hash).toBe('abc123');
  });

  it('returns 400 when model_id is missing', async () => {
    const res = await request(app).post('/inference').send({ input_hash: 'abc123' });
    expect(res.status).toBe(400);
  });

  it('returns 400 when input_hash is missing', async () => {
    const res = await request(app).post('/inference').send({ model_id: REQ.model_id });
    expect(res.status).toBe(400);
  });

  it('returns 400 when model_id does not exist', async () => {
    pool.query.mockRejectedValueOnce({ code: '23503', message: 'fk violation' });
    const res = await request(app)
      .post('/inference')
      .send({ model_id: REQ.model_id, input_hash: 'abc123' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/model_id/i);
  });
});

describe('GET /inference/:id', () => {
  it('returns request with decisions', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [REQ] })
      .mockResolvedValueOnce({ rows: [DECISION] });
    const res = await request(app).get(`/inference/${REQ.id}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(REQ.id);
    expect(res.body.decisions).toHaveLength(1);
    expect(res.body.decisions[0].outcome).toBe('allow');
  });

  it('returns 404 when not found', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).get('/inference/does-not-exist');
    expect(res.status).toBe(404);
  });
});

describe('PUT /inference/:id', () => {
  it('transitions status to completed', async () => {
    const updated = { ...REQ, status: 'completed', latency_ms: 42 };
    pool.query.mockResolvedValueOnce({ rows: [updated] });
    const res = await request(app)
      .put(`/inference/${REQ.id}`)
      .send({ status: 'completed', latency_ms: 42 });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('completed');
    expect(res.body.latency_ms).toBe(42);
  });

  it('transitions status to failed with error_message', async () => {
    const updated = { ...REQ, status: 'failed', error_message: 'timeout' };
    pool.query.mockResolvedValueOnce({ rows: [updated] });
    const res = await request(app)
      .put(`/inference/${REQ.id}`)
      .send({ status: 'failed', error_message: 'timeout' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('failed');
  });

  it('returns 404 when not found', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).put('/inference/does-not-exist').send({ status: 'failed' });
    expect(res.status).toBe(404);
  });
});

describe('POST /inference/:id/decisions', () => {
  it('records a decision', async () => {
    pool.query.mockResolvedValueOnce({ rows: [DECISION] });
    const res = await request(app)
      .post(`/inference/${REQ.id}/decisions`)
      .send({ outcome: 'allow', confidence: 0.95 });
    expect(res.status).toBe(201);
    expect(res.body.outcome).toBe('allow');
  });

  it('returns 400 when outcome is missing', async () => {
    const res = await request(app)
      .post(`/inference/${REQ.id}/decisions`)
      .send({ confidence: 0.9 });
    expect(res.status).toBe(400);
  });
});
