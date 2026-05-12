import { vi, describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('../db.js', () => ({ default: { query: vi.fn() } }));
import pool from '../db.js';
import app from '../index.js';

const EVENT = {
  id: 'aaaaaaaa-0000-0000-0000-000000000001',
  event_type: 'policy.evaluated',
  actor_id: 'user-1',
  actor_type: 'user',
  resource_type: 'policy',
  resource_id: 'policy-1',
  action: 'evaluate',
  outcome: 'allow',
  metadata_json: null,
  created_at: '2026-05-11T00:00:00Z',
};

const VALID_EVENT = {
  event_type: 'policy.evaluated',
  actor_id: 'user-1',
  actor_type: 'user',
  resource_type: 'policy',
  resource_id: 'policy-1',
  action: 'evaluate',
  outcome: 'allow',
};

beforeEach(() => vi.clearAllMocks());

describe('POST /events', () => {
  it('records an audit event', async () => {
    pool.query.mockResolvedValueOnce({ rows: [EVENT] });
    const res = await request(app).post('/events').send(VALID_EVENT);
    expect(res.status).toBe(201);
    expect(res.body.event_type).toBe('policy.evaluated');
  });

  it('returns 400 when required fields are missing', async () => {
    const res = await request(app).post('/events').send({ event_type: 'policy.evaluated' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/missing/i);
  });

  it('returns 500 on DB error', async () => {
    pool.query.mockRejectedValueOnce(new Error('db down'));
    const res = await request(app).post('/events').send(VALID_EVENT);
    expect(res.status).toBe(500);
  });
});

describe('GET /events', () => {
  it('returns list of audit events', async () => {
    pool.query.mockResolvedValueOnce({ rows: [EVENT] });
    const res = await request(app).get('/events');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });

  it('filters by actor_id', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await request(app).get('/events?actor_id=user-1');
    expect(pool.query.mock.calls[0][0]).toContain('actor_id');
  });

  it('filters by resource_type', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await request(app).get('/events?resource_type=policy');
    expect(pool.query.mock.calls[0][0]).toContain('resource_type');
  });

  it('filters by time range', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await request(app).get('/events?from=2026-05-01T00:00:00Z&to=2026-05-12T00:00:00Z');
    const sql = pool.query.mock.calls[0][0];
    expect(sql).toContain('created_at >=');
    expect(sql).toContain('created_at <=');
  });

  it('caps limit at 500', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await request(app).get('/events?limit=99999');
    const params = pool.query.mock.calls[0][1];
    expect(params[params.length - 2]).toBe(500);
  });
});

describe('GET /events/:id', () => {
  it('returns the event', async () => {
    pool.query.mockResolvedValueOnce({ rows: [EVENT] });
    const res = await request(app).get(`/events/${EVENT.id}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(EVENT.id);
  });

  it('returns 404 when not found', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).get('/events/does-not-exist');
    expect(res.status).toBe(404);
  });
});
