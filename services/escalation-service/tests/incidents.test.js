import { vi, describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('../db.js', () => ({ default: { query: vi.fn() } }));
import pool from '../db.js';
import app from '../index.js';

const INCIDENT = {
  id: 'aaaaaaaa-0000-0000-0000-000000000001',
  rule_id: null,
  title: 'High CPU on governance-service',
  severity: 'high',
  status: 'open',
  context_json: null,
  triggered_at: '2026-05-11T00:00:00Z',
  acknowledged_at: null,
  resolved_at: null,
};

beforeEach(() => vi.clearAllMocks());

describe('GET /incidents', () => {
  it('returns paginated incidents', async () => {
    pool.query.mockResolvedValueOnce({ rows: [INCIDENT] });
    const res = await request(app).get('/incidents');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
  });

  it('filters by status', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await request(app).get('/incidents?status=open');
    expect(pool.query.mock.calls[0][0]).toContain('status');
  });

  it('filters by severity', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await request(app).get('/incidents?severity=critical');
    expect(pool.query.mock.calls[0][0]).toContain('severity');
  });
});

describe('POST /incidents', () => {
  it('creates an incident', async () => {
    pool.query.mockResolvedValueOnce({ rows: [INCIDENT] });
    const res = await request(app)
      .post('/incidents')
      .send({ title: 'High CPU', severity: 'high' });
    expect(res.status).toBe(201);
    expect(res.body.title).toBe('High CPU on governance-service');
  });

  it('returns 400 when title is missing', async () => {
    const res = await request(app).post('/incidents').send({ severity: 'high' });
    expect(res.status).toBe(400);
  });

  it('returns 400 when severity is missing', async () => {
    const res = await request(app).post('/incidents').send({ title: 'oops' });
    expect(res.status).toBe(400);
  });
});

describe('GET /incidents/:id', () => {
  it('returns the incident', async () => {
    pool.query.mockResolvedValueOnce({ rows: [INCIDENT] });
    const res = await request(app).get(`/incidents/${INCIDENT.id}`);
    expect(res.status).toBe(200);
    expect(res.body.severity).toBe('high');
  });

  it('returns 404 when not found', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).get('/incidents/does-not-exist');
    expect(res.status).toBe(404);
  });
});

describe('PUT /incidents/:id', () => {
  it('acknowledges an incident', async () => {
    const acked = { ...INCIDENT, status: 'acknowledged', acknowledged_at: '2026-05-11T01:00:00Z' };
    pool.query.mockResolvedValueOnce({ rows: [acked] });
    const res = await request(app).put(`/incidents/${INCIDENT.id}`).send({ status: 'acknowledged' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('acknowledged');
  });

  it('resolves an incident', async () => {
    const resolved = { ...INCIDENT, status: 'resolved', resolved_at: '2026-05-11T02:00:00Z' };
    pool.query.mockResolvedValueOnce({ rows: [resolved] });
    const res = await request(app).put(`/incidents/${INCIDENT.id}`).send({ status: 'resolved' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('resolved');
  });

  it('returns 404 when not found', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).put('/incidents/does-not-exist').send({ status: 'resolved' });
    expect(res.status).toBe(404);
  });
});
