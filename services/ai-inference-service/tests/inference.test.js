import { vi, describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('../db.js', () => ({ default: { query: vi.fn() } }));
import pool from '../db.js';
import app from '../index.js';

const MODEL = { id: 'bbbbbbbb-0000-0000-0000-000000000001', status: 'active' };
const REQ = {
  id: 'aaaaaaaa-0000-0000-0000-000000000001',
  model_id: MODEL.id,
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
  it('returns list of inference requests', async () => {
    pool.query.mockResolvedValueOnce({ rows: [REQ] });
    const res = await request(app).get('/inference');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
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

describe('GET /inference/decisions', () => {
  it('returns list of decisions', async () => {
    pool.query.mockResolvedValueOnce({ rows: [DECISION] });
    const res = await request(app).get('/inference/decisions');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });

  it('filters by outcome', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await request(app).get('/inference/decisions?outcome=allow');
    expect(pool.query.mock.calls[0][0]).toContain('outcome');
  });
});

describe('POST /inference', () => {
  it('creates an inference request', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [MODEL] })
      .mockResolvedValueOnce({ rows: [REQ] });
    const res = await request(app)
      .post('/inference')
      .send({ model_id: REQ.model_id, input: { prompt: 'hello' } });
    expect(res.status).toBe(202);
    expect(res.body.model_id).toBe(REQ.model_id);
  });

  it('returns 400 when model_id is missing', async () => {
    const res = await request(app).post('/inference').send({ input: { prompt: 'hello' } });
    expect(res.status).toBe(400);
  });

  it('returns 400 when input is missing', async () => {
    const res = await request(app).post('/inference').send({ model_id: REQ.model_id });
    expect(res.status).toBe(400);
  });

  it('returns 404 when model is not active', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app)
      .post('/inference')
      .send({ model_id: REQ.model_id, input: { prompt: 'hello' } });
    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/model/i);
  });
});

describe('PUT /inference/:id', () => {
  it('transitions status to completed with latency', async () => {
    const updated = { ...REQ, status: 'completed', latency_ms: 42 };
    pool.query.mockResolvedValueOnce({ rows: [updated] });
    const res = await request(app)
      .put(`/inference/${REQ.id}`)
      .send({ status: 'completed', latency_ms: 42 });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('completed');
    expect(res.body.latency_ms).toBe(42);
  });

  it('transitions status to failed with error message', async () => {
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

describe('GET /inference/:id', () => {
  it('returns request with decisions', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [REQ] })
      .mockResolvedValueOnce({ rows: [DECISION] });
    const res = await request(app).get(`/inference/${REQ.id}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(REQ.id);
    expect(res.body.decisions).toHaveLength(1);
  });

  it('returns 404 when not found', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).get('/inference/does-not-exist');
    expect(res.status).toBe(404);
  });
});

describe('POST /inference/:id/decisions', () => {
  it('records a decision and marks request completed', async () => {
    pool.query
      .mockResolvedValueOnce({ rows: [DECISION] })
      .mockResolvedValueOnce({ rows: [] });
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
