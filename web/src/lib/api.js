// All requests go through Kong proxy at /api/*
// Vite dev server proxies /api → http://phoenix:8000

async function request(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }))
    throw new Error(err.error ?? res.statusText)
  }
  return res.status === 204 ? null : res.json()
}

export const api = {
  get:    (path)         => request(path),
  post:   (path, body)   => request(path, { method: 'POST',   body }),
  put:    (path, body)   => request(path, { method: 'PUT',    body }),
  patch:  (path, body)   => request(path, { method: 'PATCH',  body }),
  delete: (path)         => request(path, { method: 'DELETE' }),
}

// --- Governance ---
export const governance = {
  listPolicies:   (status)     => api.get(`/governance/policies${status ? `?status=${status}` : ''}`),
  getPolicy:      (id)         => api.get(`/governance/policies/${id}`),
  createPolicy:   (body)       => api.post('/governance/policies', body),
  updatePolicy:   (id, body)   => api.put(`/governance/policies/${id}`, body),
  setStatus:      (id, status) => api.patch(`/governance/policies/${id}/status`, { status }),
  deletePolicy:   (id)         => api.delete(`/governance/policies/${id}`),
  addRule:        (id, body)   => api.post(`/governance/policies/${id}/rules`, body),
  deleteRule:     (id, ruleId) => api.delete(`/governance/policies/${id}/rules/${ruleId}`),
  addBinding:     (id, body)   => api.post(`/governance/policies/${id}/bindings`, body),
  deleteBinding:  (id, bId)    => api.delete(`/governance/policies/${id}/bindings/${bId}`),
}

// --- AI Inference ---
export const inference = {
  listModels:      (status) => api.get(`/inference/models${status ? `?status=${status}` : ''}`),
  registerModel:   (body)   => api.post('/inference/models', body),
  setModelStatus:  (id, s)  => api.patch(`/inference/models/${id}/status`, { status: s }),
  listRequests:    (params) => api.get(`/inference/inference?${new URLSearchParams(params ?? {})}`),
  submit:          (body)   => api.post('/inference/inference', body),
  getRequest:      (id)     => api.get(`/inference/inference/${id}`),
  listDecisions:   (params) => api.get(`/inference/inference/decisions?${new URLSearchParams(params)}`),
  recordDecision:  (id, body) => api.post(`/inference/inference/${id}/decisions`, body),
}

// --- Audit ---
export const audit = {
  recordEvent: (body)   => api.post('/audit/events', body),
  listEvents:  (params) => api.get(`/audit/events?${new URLSearchParams(params)}`),
  getEvent:    (id)     => api.get(`/audit/events/${id}`),
}

// --- Escalation ---
export const escalation = {
  listRules:       (params) => api.get(`/escalation/rules?${new URLSearchParams(params)}`),
  createRule:      (body)   => api.post('/escalation/rules', body),
  updateRule:      (id, b)  => api.put(`/escalation/rules/${id}`, b),
  deleteRule:      (id)     => api.delete(`/escalation/rules/${id}`),
  listIncidents:   (params) => api.get(`/escalation/incidents?${new URLSearchParams(params)}`),
  getIncident:     (id)     => api.get(`/escalation/incidents/${id}`),
  triggerIncident: (body)   => api.post('/escalation/incidents', body),
  transitionStatus:(id, s)  => api.patch(`/escalation/incidents/${id}/status`, { status: s }),
}

// --- Telemetry ---
export const telemetry = {
  ingest:   (body)   => api.post('/telemetry/metrics', body),
  query:    (params) => api.get(`/telemetry/metrics?${new URLSearchParams(params)}`),
  summary:  (params) => api.get(`/telemetry/metrics/summary?${new URLSearchParams(params ?? {})}`),
}

// --- Tag Registry ---
export const tags = {
  list:   ()         => api.get('/workflow-governance/tags'),
  create: (body)     => api.post('/workflow-governance/tags', body),
  update: (id, body) => api.put(`/workflow-governance/tags/${id}`, body),
  remove: (id)       => api.delete(`/workflow-governance/tags/${id}`),
}

// --- Workflow Governance ---
export const workflowGovernance = {
  listWorkflows:  (params) => api.get(`/workflow-governance/workflows?${new URLSearchParams(params ?? {})}`),
  getWorkflow:    (id)     => api.get(`/workflow-governance/workflows/${id}`),
  discover:       ()       => api.post('/workflow-governance/workflows/discover', {}),
  n8nWorkflows:   ()       => api.get('/workflow-governance/workflows/n8n'),
  n8nProjects:    ()       => api.get('/workflow-governance/workflows/n8n').then(list =>
                               [...new Map(list.filter(w => w.project_id)
                                 .map(w => [w.project_id, { id: w.project_id, name: w.project_name }]))
                                 .values()]),
  importWorkflow: (body)   => api.post('/workflow-governance/workflows/import', body),
  scoreWorkflow:    (id)     => api.post(`/workflow-governance/workflows/${id}/score`, {}),
  applyPolicies:    (id)     => api.post(`/workflow-governance/workflows/${id}/policies/apply`, {}),
  analyzeWorkflow:  (id)     => api.post(`/workflow-governance/workflows/${id}/analyze`, {}),
  getAnalysis:      (jobId)  => api.get(`/workflow-governance/workflows/analysis/${jobId}`),
  listAnalyses:     (id)     => api.get(`/workflow-governance/workflows/${id}/analyses`),
  riskSummary:      ()       => api.get('/workflow-governance/risk/summary'),
  riskNodes:        ()       => api.get('/workflow-governance/risk/nodes'),
}
