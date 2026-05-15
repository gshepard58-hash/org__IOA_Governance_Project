// n8n Cloud REST API client
// Docs: https://docs.n8n.io/api/api-reference/

const BASE_URL = process.env.N8N_BASE_URL || 'https://ea2sa.app.n8n.cloud/api/v1';
const API_KEY  = process.env.N8N_API_KEY;

async function request(path, options = {}) {
  if (!API_KEY) throw new Error('N8N_API_KEY environment variable is not set');
  const url = `${BASE_URL}${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      'X-N8N-API-KEY': API_KEY,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  if (res.status === 401) throw new Error('n8n API authentication failed — check N8N_API_KEY');
  if (res.status === 404) return null;
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`n8n API error ${res.status}: ${body}`);
  }
  return res.json();
}

// Fetch all workflows (paginated internally, returns full list)
async function listWorkflows() {
  const workflows = [];
  let cursor = null;
  do {
    const qs = cursor ? `?cursor=${cursor}&limit=100` : '?limit=100';
    const page = await request(`/workflows${qs}`);
    if (!page) break;
    workflows.push(...(page.data || []));
    cursor = page.nextCursor || null;
  } while (cursor);
  return workflows;
}

// Fetch a single workflow's full definition
async function getWorkflow(id) {
  return request(`/workflows/${id}`);
}

// Fetch all projects — returns [{ id, name, type, ... }]
// Falls back to empty array on 404 (n8n instances that don't support projects)
async function listProjects() {
  const data = await request('/projects').catch(() => null);
  if (!data) return [];
  // API may return { data: [...] } or a plain array depending on version
  return Array.isArray(data) ? data : (data.data || []);
}

// Fetch recent executions for a workflow
async function getExecutions(workflowId, { limit = 20 } = {}) {
  const data = await request(`/executions?workflowId=${workflowId}&limit=${limit}&includeData=false`);
  return data?.data || [];
}

// Fetch credential metadata (no values exposed)
async function listCredentials() {
  const data = await request('/credentials');
  return data?.data || [];
}

export default { listWorkflows, getWorkflow, listProjects, getExecutions, listCredentials };
