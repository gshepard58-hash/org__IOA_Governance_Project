// Infers governance policies from risk scores and pushes them to governance-service

const GOVERNANCE_URL = process.env.GOVERNANCE_SERVICE_URL || 'http://localhost:3300';

async function postPolicy(policy) {
  try {
    const res = await fetch(`${GOVERNANCE_URL}/policies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(policy),
    });
    if (!res.ok) {
      const err = await res.text();
      console.error(`[policy-inference] governance-service error: ${err}`);
      return null;
    }
    return res.json();
  } catch (err) {
    console.error('[policy-inference] Failed to reach governance-service:', err.message);
    return null;
  }
}

// Determine rate limit (req/min) based on risk level
function rateLimit(riskLevel) {
  return { CRITICAL: 10, HIGH: 30, MEDIUM: 100, LOW: 1000 }[riskLevel] ?? 100;
}

// Concurrency limit based on risk level
function concurrencyLimit(riskLevel) {
  return { CRITICAL: 1, HIGH: 3, MEDIUM: 5, LOW: 10 }[riskLevel] ?? 5;
}

// Timeout (ms) based on risk level
function timeoutMs(riskLevel) {
  return { CRITICAL: 10000, HIGH: 30000, MEDIUM: 60000, LOW: 120000 }[riskLevel] ?? 60000;
}

function guardrailsPolicy(workflowId, riskScore) {
  return {
    name: `guardrails-${workflowId}`,
    description: `Auto-inferred operational guardrails for workflow ${workflowId}`,
    status: 'active',
    metadata_json: {
      source: 'workflow-governance-service',
      workflow_id: workflowId,
      policy_type: 'guardrail',
      inferred_from: { risk_score: riskScore.risk_score, risk_level: riskScore.risk_level },
      rules: [
        {
          id: 'rate-limit',
          name: 'Rate Limiting',
          condition: { dimension: 'requests_per_minute', operator: '>', value: rateLimit(riskScore.risk_level) },
          action: { type: 'block', target: 'webhook', rationale: 'Prevent abuse' },
          severity: 'critical',
        },
        {
          id: 'concurrency-limit',
          name: 'Max Concurrent Runs',
          condition: { dimension: 'concurrency', operator: '>', value: concurrencyLimit(riskScore.risk_level) },
          action: { type: 'block', target: 'execution', rationale: 'Prevent resource exhaustion' },
          severity: 'warning',
        },
        {
          id: 'execution-timeout',
          name: 'Execution Timeout',
          condition: { dimension: 'execution_duration_ms', operator: '>', value: timeoutMs(riskScore.risk_level) },
          action: { type: 'block', target: 'execution', rationale: 'Prevent hanging executions' },
          severity: 'warning',
        },
      ],
    },
  };
}

function hipaaPolicy(workflowId, riskScore) {
  return {
    name: `hipaa-${workflowId}`,
    description: `HIPAA-aligned controls for high-risk workflow ${workflowId}`,
    status: 'active',
    metadata_json: {
      source: 'workflow-governance-service',
      workflow_id: workflowId,
      policy_type: 'mandatory_control',
      compliance_framework: 'HIPAA',
      inferred_from: { risk_score: riskScore.risk_score, risk_level: riskScore.risk_level },
      rules: [
        {
          id: 'phi-redaction',
          name: 'PHI Redaction Required',
          condition: { dimension: 'pii_exposure', operator: '>', value: 0 },
          action: { type: 'require', target: 'pii_redaction', rationale: 'HIPAA §164.312 — PHI must be de-identified' },
          severity: 'critical',
        },
        {
          id: 'audit-trail',
          name: 'Audit Trail Required',
          condition: { dimension: 'always', operator: '==', value: true },
          action: { type: 'require', target: 'audit_log', rationale: 'HIPAA §164.312(b) — audit controls' },
          severity: 'critical',
        },
      ],
    },
  };
}

function gdprPolicy(workflowId, riskScore) {
  return {
    name: `gdpr-pii-${workflowId}`,
    description: `GDPR PII protection controls for workflow ${workflowId}`,
    status: 'active',
    metadata_json: {
      source: 'workflow-governance-service',
      workflow_id: workflowId,
      policy_type: 'mandatory_control',
      compliance_framework: 'GDPR',
      inferred_from: { risk_score: riskScore.risk_score, pii_score: riskScore.dimensions.pii_exposure.score },
      rules: [
        {
          id: 'pii-masking',
          name: 'PII Masking Required',
          condition: { dimension: 'pii_unmasked', operator: '>', value: 0 },
          action: { type: 'require', target: 'pii_masking', rationale: 'GDPR Art.25 — data minimisation' },
          severity: 'critical',
        },
        {
          id: 'data-residency',
          name: 'Data Residency Check',
          condition: { dimension: 'external_transfer', operator: '==', value: true },
          action: { type: 'require', target: 'residency_approval', rationale: 'GDPR Art.46 — international transfers' },
          severity: 'high',
        },
      ],
    },
  };
}

function aiGovernancePolicy(workflowId, riskScore) {
  return {
    name: `ai-governance-${workflowId}`,
    description: `AI safety controls for workflow ${workflowId}`,
    status: 'active',
    metadata_json: {
      source: 'workflow-governance-service',
      workflow_id: workflowId,
      policy_type: 'ai_governance',
      compliance_framework: 'AI_GOVERNANCE',
      inferred_from: { risk_score: riskScore.risk_score, ai_score: riskScore.dimensions.ai_provider_risk.score },
      rules: [
        {
          id: 'model-pinning',
          name: 'Model Version Pinning',
          condition: { dimension: 'model_version_pinned', operator: '==', value: false },
          action: { type: 'require', target: 'model_specification', rationale: 'Ensure reproducibility' },
          severity: 'critical',
        },
        {
          id: 'token-limit',
          name: 'Max Tokens Per Call',
          condition: { dimension: 'tokens', operator: '>', value: 2000 },
          action: { type: 'block', target: 'ai_call', rationale: 'Prevent runaway LLM calls' },
          severity: 'warning',
        },
        {
          id: 'prompt-injection',
          name: 'Prompt Injection Prevention',
          condition: { dimension: 'user_input_in_prompt', operator: '==', value: true },
          action: { type: 'require', target: 'input_sanitization', rationale: 'Prevent prompt injection' },
          severity: 'critical',
        },
      ],
    },
  };
}

async function inferPolicies(workflowId, riskScore) {
  const toCreate = [];

  // Always create operational guardrails
  toCreate.push(guardrailsPolicy(workflowId, riskScore));

  // Compliance frameworks based on risk thresholds
  if (riskScore.risk_score > 60) {
    toCreate.push(hipaaPolicy(workflowId, riskScore));
  }
  if ((riskScore.dimensions?.pii_exposure?.score || 0) > 70) {
    toCreate.push(gdprPolicy(workflowId, riskScore));
  }
  if ((riskScore.dimensions?.ai_provider_risk?.score || 0) > 40) {
    toCreate.push(aiGovernancePolicy(workflowId, riskScore));
  }

  const results = await Promise.all(toCreate.map(postPolicy));
  return results.filter(Boolean);
}

export default { inferPolicies };
