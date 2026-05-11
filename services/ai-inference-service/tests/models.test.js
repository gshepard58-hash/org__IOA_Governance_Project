import { vi, describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('../db.js', () => ({ default: { query: vi.fn() } }));
import pool from '../db.js';
import app from '../index.js';

const MODEL = {
  id: 'aaaaaaaa-0000-0000-0000-000000000001',
  name: 'gpt-4',
  version: '1.0',
  endpoint: 'https://api.example.com',
  status: 'active',
  metadata_json: null,
  created_at: '2026-05-11T00:00:00Z',
  updated_at: '2026-05-11T00:00:00Z',
};

beforeEach(() => vi.clearAllMocks());

describe('GET /models', () => {
  it('returns paginated model list', async () => {
    pool.query.mockResolvedValueOnce({ rows: [MODEL] });
    const res = await request(app).get('/models');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
  });

  it('filters by status', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await request(app).get('/models?status=active');
    expect(pool.query.mock.calls[0][0]).toContain('WHERE status');
  });
});

describe('POST /models', () => {
  it('registers a model', async () => {
    pool.query.mockResolvedValueOnce({ rows: [MODEL] });
    const res = await request(app).post('/models').send({ name: 'gpt-4', version: '1.0' });
    expect(res.status).toBe(201);
    expect(res.body.name).toBe('gpt-4');
  });

  it('returns 400 when name is missing', async () => {
    const res = await request(app).post('/models').send({ version: '1.0' });
    expect(res.status).toBe(400);
  });

  it('returns 400 when version is missing', async () => {
    const res = await request(app).post('/models').send({ name: 'gpt-4' });
    expect(res.status).toBe(400);
  });

  it('returns 409 on duplicate name+version', async () => {
    pool.query.mockRejectedValueOnce({ code: '23505', message: 'dup' });
    const res = await request(app).post('/models').send({ name: 'gpt-4', version: '1.0' });
    expect(res.status).toBe(409);
  });
});

describe('GET /models/:id', () => {
  it('returns the model', async () => {
    pool.query.mockResolvedValueOnce({ rows: [MODEL] });
    const res = await request(app).get(`/models/${MODEL.id}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(MODEL.id);
  });

  it('returns 404 when not found', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).get('/models/does-not-exist');
    expect(res.status).toBe(404);
  });
});

describe('PUT /models/:id', () => {
  it('updates the model', async () => {
    pool.query.mockResolvedValueOnce({ rows: [{ ...MODEL, status: 'deprecated' }] });
    const res = await request(app).put(`/models/${MODEL.id}`).send({ status: 'deprecated' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('deprecated');
  });

  it('returns 404 when not found', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).put('/models/does-not-exist').send({ status: 'active' });
    expect(res.status).toBe(404);
  });
});
