import { describe, it, expect } from 'vitest';
import extractor from '../src/lib/metadata-extractor.js';

const SAMPLE_WORKFLOW = {
  id: 'abc123',
  name: 'Email Processor',
  nodes: [
    {
      id: 'n1', name: 'Webhook', type: 'n8n-nodes-base.webhook',
      parameters: { path: '/inbound', method: 'POST' }, credentials: {}, disabled: false,
    },
    {
      id: 'n2', name: 'OpenAI', type: 'n8n-nodes-base.openAi',
      parameters: { operation: 'text', model: 'gpt-3.5-turbo', prompt: '{{$json.body.email}}' },
      credentials: { openAiApi: { id: 'cred1', name: 'OpenAI Key' } }, disabled: false,
    },
    {
      id: 'n3', name: 'Send Email', type: 'n8n-nodes-base.emailSend',
      parameters: { to: '{{$json.email}}', subject: 'Result' }, credentials: {}, disabled: false,
    },
    {
      id: 'n4', name: 'Postgres', type: 'n8n-nodes-base.postgres',
      parameters: { operation: 'executeQuery', query: 'SELECT * FROM users WHERE email = :email' },
      credentials: { postgres: { id: 'cred2', name: 'DB' } }, disabled: false,
    },
  ],
  connections: {
    Webhook: { main: [[{ node: 'OpenAI', type: 'main', index: 0 }]] },
    OpenAI:  { main: [[{ node: 'Send Email', type: 'main', index: 0 }]] },
    'Send Email': { main: [[{ node: 'Postgres', type: 'main', index: 0 }]] },
  },
};

describe('extractor.extract', () => {
  it('returns structured metadata', () => {
    const meta = extractor.extract(SAMPLE_WORKFLOW);
    expect(meta.id).toBe('abc123');
    expect(meta.name).toBe('Email Processor');
    expect(meta.nodes).toHaveLength(4);
    expect(meta.dag).toHaveLength(3);
    expect(meta.credentials).toHaveLength(2);
    expect(meta.discoveredAt).toBeTruthy();
  });

  it('classifies node types correctly', () => {
    const meta = extractor.extract(SAMPLE_WORKFLOW);
    const types = Object.fromEntries(meta.nodes.map(n => [n.node_name, n.governance_type]));
    expect(types.Webhook).toBe('webhook');
    expect(types.OpenAI).toBe('ai_inference');
    expect(types['Send Email']).toBe('notification');
    expect(types.Postgres).toBe('database');
  });

  it('detects deprecated model risk factor on gpt-3.5-turbo', () => {
    const meta = extractor.extract(SAMPLE_WORKFLOW);
    const aiNode = meta.nodes.find(n => n.node_name === 'OpenAI');
    expect(aiNode.risk_factors).toContain('deprecated_model');
  });

  it('detects raw_sql_execution risk on postgres executeQuery', () => {
    const meta = extractor.extract(SAMPLE_WORKFLOW);
    const dbNode = meta.nodes.find(n => n.node_name === 'Postgres');
    expect(dbNode.risk_factors).toContain('raw_sql_execution');
  });

  it('identifies webhook as trigger', () => {
    const meta = extractor.extract(SAMPLE_WORKFLOW);
    expect(meta.triggers).toHaveLength(1);
    expect(meta.triggers[0].node_name).toBe('Webhook');
  });

  it('detects PII (email) in node parameters', () => {
    const meta = extractor.extract(SAMPLE_WORKFLOW);
    expect(meta.piiExposure.hasPII).toBe(true);
    expect(meta.piiExposure.piiFields).toContain('email');
  });

  it('builds DAG edges correctly', () => {
    const meta = extractor.extract(SAMPLE_WORKFLOW);
    expect(meta.dag).toContainEqual({ source: 'Webhook', target: 'OpenAI', type: 'main' });
    expect(meta.dag).toContainEqual({ source: 'OpenAI', target: 'Send Email', type: 'main' });
  });

  it('extracts credentials without duplication', () => {
    const meta = extractor.extract(SAMPLE_WORKFLOW);
    const ids = meta.credentials.map(c => c.id);
    expect(new Set(ids).size).toBe(ids.length); // no duplicates
  });
});

describe('extractor.classifyNode', () => {
  it('maps unknown node type to unknown', () => {
    const node = extractor.classifyNode({ id: 'x', name: 'Custom', type: 'custom-node', parameters: {}, credentials: {} });
    expect(node.governance_type).toBe('unknown');
  });

  it('flags unencrypted HTTP', () => {
    const node = extractor.classifyNode({
      id: 'h1', name: 'HTTP', type: 'n8n-nodes-base.httpRequest',
      parameters: { url: 'http://example.com/api' }, credentials: {},
    });
    expect(node.risk_factors).toContain('unencrypted_http');
  });
});
