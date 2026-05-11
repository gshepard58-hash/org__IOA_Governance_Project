import { vi, describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('../db.js', () => ({ default: { query: vi.fn() } }));
import pool from '../db.js';
import app from '../index.js';

const EVENT = {
  id: 'aaaaaaaa-0000-0000-0000-000000000001',
  event_type: 'policy.applied',
  actor_id: 'user-1',
  actor_type: 'user',
  resource_type: 'model',
  resource_id: 'gpt-4',
  action: 'inference',
  outcome: 'success',
  metadata_json: null,
  created_at: '2026-05-11T00:00:00Z',
};
const VALID_PAYLOAD = {
  event_type: 'policy.applied',
  actor_id: 'user-1',
  actor_type: 'user',
  resource_type: 'model',
  resource_id: 'gpt-4',
  action: 'inference',
  outcome: 'success',
};

beforeEach(() => vi.clearAllMocks());

describe('GET /events', () => {
  it('returns paginated events', async () => {
    pool.query.mockResolvedValueOnce({ rows: [EVENT] });
    const res = await request(app).get('/events');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.limit).toBe(50);
  });

  it('applies event_type filter', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await request(app).get('/events?event_type=policy.applied');
    const sql = pool.query.mock.calls[0][0];
    expect(sql).toContain('event_type');
  });

  it('applies time range filters', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await request(app).get('/events?from=2026-05-01T00:00:00Z&to=2026-05-31T23:59:59Z');
    const sql = pool.query.mock.calls[0][0];
    expect(sql).toContain('created_at >=');
    expect(sql).toContain('created_at <=');
  });

  it('returns 500 on DB error', async () => {
    pool.query.mockRejectedValueOnce(new Error('db down'));
    const res = await request(app).get('/events');
    expect(res.status).toBe(500);
  });
});

describe('POST /events', () => {
  it('appends an audit event and returns 201', async () => {
    pool.query.mockResolvedValueOnce({ rows: [EVENT] });
    const res = await request(app).post('/events').send(VALID_PAYLOAD);
    expect(res.status).toBe(201);
    expect(res.body.event_type).toBe('policy.applied');
  });

  it('returns 400 when required fields are missing', async () => {
    const res = await request(app).post('/events').send({ event_type: 'policy.applied' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/missing/i);
  });

  it('returns 400 when outcome is missing', async () => {
    const { outcome, ...payload } = VALID_PAYLOAD;
    const res = await request(app).post('/events').send(payload);
    expect(res.status).toBe(400);
  });

  it('returns 500 on DB error', async () => {
    pool.query.mockRejectedValueOnce(new Error('db down'));
    const res = await request(app).post('/events').send(VALID_PAYLOAD);
    expect(res.status).toBe(500);
  });
});
