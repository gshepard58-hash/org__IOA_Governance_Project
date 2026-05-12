import { vi, describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('../db.js', () => ({ default: { query: vi.fn() } }));
import pool from '../db.js';
import app from '../index.js';

const POINT = {
  time: '2026-05-11T00:00:00Z',
  service_name: 'governance-service',
  metric_name: 'request_count',
  value: 42,
  labels_json: {},
};

beforeEach(() => vi.clearAllMocks());

describe('POST /metrics', () => {
  it('ingests a single metric', async () => {
    pool.query.mockResolvedValueOnce({});
    const res = await request(app).post('/metrics').send(POINT);
    expect(res.status).toBe(202);
    expect(res.body.ingested).toBe(1);
  });

  it('ingests a batch of metrics', async () => {
    pool.query.mockResolvedValueOnce({});
    const res = await request(app)
      .post('/metrics')
      .send([POINT, { ...POINT, metric_name: 'error_count', value: 0 }]);
    expect(res.status).toBe(202);
    expect(res.body.ingested).toBe(2);
  });

  it('returns 400 when service_name is missing', async () => {
    const res = await request(app)
      .post('/metrics')
      .send({ metric_name: 'cpu', value: 80 });
    expect(res.status).toBe(400);
  });

  it('returns 400 when value is missing', async () => {
    const res = await request(app)
      .post('/metrics')
      .send({ service_name: 'governance-service', metric_name: 'cpu' });
    expect(res.status).toBe(400);
  });

  it('returns 500 on DB error', async () => {
    pool.query.mockRejectedValueOnce(new Error('db down'));
    const res = await request(app).post('/metrics').send(POINT);
    expect(res.status).toBe(500);
  });
});

describe('GET /metrics', () => {
  it('returns time-series data', async () => {
    pool.query.mockResolvedValueOnce({ rows: [POINT] });
    const res = await request(app).get('/metrics?from=2026-05-01T00:00:00Z');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });

  it('filters by service_name and metric_name', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await request(app).get('/metrics?service_name=governance-service&metric_name=cpu');
    const sql = pool.query.mock.calls[0][0];
    expect(sql).toContain('service_name');
    expect(sql).toContain('metric_name');
  });

  it('caps limit at 5000', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await request(app).get('/metrics?limit=99999');
    const params = pool.query.mock.calls[0][1];
    expect(params[params.length - 1]).toBe(5000);
  });
});

describe('GET /metrics/summary', () => {
  it('returns aggregated summary', async () => {
    const summary = [{ service_name: 'governance-service', metric_name: 'cpu', avg: '45.0', min: '10.0', max: '90.0', samples: '100' }];
    pool.query.mockResolvedValueOnce({ rows: summary });
    const res = await request(app).get('/metrics/summary');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].service_name).toBe('governance-service');
  });

  it('filters summary by time range', async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });
    await request(app).get('/metrics/summary?from=2026-05-01T00:00:00Z&to=2026-05-12T00:00:00Z');
    const sql = pool.query.mock.calls[0][0];
    expect(sql).toContain('time >=');
    expect(sql).toContain('time <=');
  });
});
