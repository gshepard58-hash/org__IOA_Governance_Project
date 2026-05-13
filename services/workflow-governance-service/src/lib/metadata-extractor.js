// Maps n8n node types to governance categories
const NODE_TYPE_MAP = {
  // AI inference
  'n8n-nodes-base.openAi':            'ai_inference',
  'n8n-nodes-base.openai':            'ai_inference',
  '@n8n/n8n-nodes-langchain.openAi':  'ai_inference',
  'n8n-nodes-base.anthropic':         'ai_inference',
  '@n8n/n8n-nodes-langchain.lmChatAnthropic': 'ai_inference',
  'n8n-nodes-base.mistral':           'ai_inference',
  '@n8n/n8n-nodes-langchain.lmChatMistralCloud': 'ai_inference',
  '@n8n/n8n-nodes-langchain.lmChatOllama': 'ai_inference',
  '@n8n/n8n-nodes-langchain.lmChatOpenAi': 'ai_inference',
  '@n8n/n8n-nodes-langchain.agent':   'ai_inference',
  // HTTP
  'n8n-nodes-base.httpRequest':       'http',
  'n8n-nodes-base.http':              'http',
  // Database
  'n8n-nodes-base.postgres':          'database',
  'n8n-nodes-base.mysql':             'database',
  'n8n-nodes-base.mongoDb':           'database',
  'n8n-nodes-base.redis':             'database',
  'n8n-nodes-base.supabase':          'database',
  // Approval / wait
  'n8n-nodes-base.wait':              'approval',
  'n8n-nodes-base.humanApproval':     'approval',
  // Logic
  'n8n-nodes-base.if':                'logic',
  'n8n-nodes-base.switch':            'logic',
  'n8n-nodes-base.merge':             'logic',
  'n8n-nodes-base.splitInBatches':    'logic',
  // Transform / code
  'n8n-nodes-base.code':              'transform',
  'n8n-nodes-base.function':          'transform',
  'n8n-nodes-base.functionItem':      'transform',
  'n8n-nodes-base.set':               'transform',
  'n8n-nodes-base.itemLists':         'transform',
  // Storage
  'n8n-nodes-base.s3':                'storage',
  'n8n-nodes-base.googleDrive':       'storage',
  'n8n-nodes-base.dropbox':           'storage',
  'n8n-nodes-base.readBinaryFile':    'storage',
  'n8n-nodes-base.writeBinaryFile':   'storage',
  // Notification
  'n8n-nodes-base.slack':             'notification',
  'n8n-nodes-base.emailSend':         'notification',
  'n8n-nodes-base.gmail':             'notification',
  'n8n-nodes-base.telegram':          'notification',
  'n8n-nodes-base.sendGrid':          'notification',
  // Triggers / webhooks
  'n8n-nodes-base.webhook':           'webhook',
  'n8n-nodes-base.webhookTrigger':    'webhook',
  // Schedule
  'n8n-nodes-base.scheduleTrigger':   'schedule',
  'n8n-nodes-base.cron':              'schedule',
};

const PII_PATTERNS = {
  email:      /email|e[-_]?mail|mail[-_]?address/i,
  ssn:        /ssn|social[-_]?security|tax[-_]?id/i,
  phone:      /phone|telephone|mobile|cell[-_]?num/i,
  credit_card:/credit[-_]?card|card[-_]?num|cc[-_]?num/i,
  password:   /password|passwd|pwd/i,
  api_key:    /api[-_]?key|apikey|secret[-_]?key/i,
  dob:        /date[-_]?of[-_]?birth|dob|birthday/i,
  address:    /street[-_]?addr|postal|zip[-_]?code/i,
};

function classifyNode(node) {
  const govType = NODE_TYPE_MAP[node.type] || 'unknown';
  const risks = [];
  const params = JSON.stringify(node.parameters || {});

  if (govType === 'ai_inference') {
    if (!node.parameters?.maxTokens && !node.parameters?.options?.maxTokens) risks.push('no_token_limit');
    if (!node.parameters?.systemMessage && !node.parameters?.systemPrompt) risks.push('no_system_prompt');
    const model = node.parameters?.model || node.parameters?.options?.model || '';
    if (typeof model === 'string' && model.includes('gpt-3.5')) risks.push('deprecated_model');
  }
  if (govType === 'http') {
    const url = String(node.parameters?.url || node.parameters?.options?.url || '');
    if (url.startsWith('http://')) risks.push('unencrypted_http');
    if (!node.parameters?.authentication && !node.parameters?.headerParameters) risks.push('no_auth_header');
    if (!node.parameters?.timeout && !node.parameters?.options?.timeout) risks.push('no_timeout');
  }
  if (govType === 'transform') {
    risks.push('arbitrary_code_execution');
    const code = String(node.parameters?.jsCode || node.parameters?.functionCode || '');
    if (/require\s*\(/.test(code)) risks.push('file_system_access');
    if (/process\.env/.test(code)) risks.push('env_access');
  }
  if (govType === 'database') {
    if (node.parameters?.operation === 'executeQuery' || node.parameters?.query) risks.push('raw_sql_execution');
  }

  return {
    id: `${node.id || node.name}`,
    node_id: node.id || '',
    node_name: node.name,
    n8n_type: node.type,
    governance_type: govType,
    risk_factors: risks,
    parameters_json: node.parameters || {},
    disabled: node.disabled || false,
    credentials: node.credentials || {},
  };
}

function buildDAG(nodes, connections) {
  // n8n connections structure: { NodeName: { main: [[{node, type, index}]] } }
  const edges = [];
  if (!connections || typeof connections !== 'object') return edges;
  for (const [sourceName, outputs] of Object.entries(connections)) {
    const outputArrays = outputs?.main || [];
    for (const outputGroup of outputArrays) {
      for (const conn of (outputGroup || [])) {
        edges.push({ source: sourceName, target: conn.node, type: 'main' });
      }
    }
  }
  return edges;
}

function extractCredentials(workflowDef) {
  const seen = new Set();
  const creds = [];
  for (const node of (workflowDef.nodes || [])) {
    for (const [type, ref] of Object.entries(node.credentials || {})) {
      const key = `${ref.id}:${type}`;
      if (!seen.has(key)) {
        seen.add(key);
        creds.push({ id: ref.id, name: ref.name || '', type });
      }
    }
  }
  return creds;
}

function detectPII(classifiedNodes) {
  const piiFields = new Set();
  const risks = [];

  for (const node of classifiedNodes) {
    const paramStr = JSON.stringify(node.parameters_json);
    for (const [piiType, pattern] of Object.entries(PII_PATTERNS)) {
      if (pattern.test(paramStr)) {
        piiFields.add(piiType);
        risks.push({
          pii_type: piiType,
          node_name: node.node_name,
          field_location: 'parameter',
          masked: /\*{3,}|redact|mask/i.test(paramStr),
          encrypted: /encrypt|cipher/i.test(paramStr),
        });
      }
    }
  }

  const hasExternalHttp = classifiedNodes.some(n => n.governance_type === 'http');
  return {
    hasPII: piiFields.size > 0,
    piiFields: [...piiFields],
    risks,
    exposedToExternal: piiFields.size > 0 && hasExternalHttp,
  };
}

function analyzeErrorHandling(workflowDef) {
  const nodes = workflowDef.nodes || [];
  const settings = workflowDef.settings || {};
  const hasErrorBranches = (workflowDef.connections
    ? Object.values(workflowDef.connections).some(c => c.error?.length > 0)
    : false);
  const hasTryCatch = nodes.some(n => {
    const code = String(n.parameters?.jsCode || n.parameters?.functionCode || '');
    return /try\s*\{/.test(code);
  });
  const retryNode = nodes.find(n => n.parameters?.retryOnFail || n.parameters?.maxTries);
  return {
    hasTryCatch,
    hasErrorBranches,
    hasRetryLogic: !!retryNode,
    retryConfiguration: retryNode ? {
      maxRetries: retryNode.parameters?.maxTries || 3,
      backoffType: retryNode.parameters?.waitBetweenTries > 0 ? 'fixed' : 'fixed',
      backoffBaseMs: (retryNode.parameters?.waitBetweenTries || 1) * 1000,
    } : null,
    saveDataOnError: settings.saveDataErrorExecution !== 'none',
  };
}

function extractExternalDeps(classifiedNodes, credentials) {
  const deps = new Set();
  for (const cred of credentials) deps.add(`credential:${cred.type}`);
  for (const node of classifiedNodes) {
    if (node.governance_type === 'http') {
      const url = String(node.parameters_json?.url || '');
      try {
        const { hostname } = new URL(url);
        deps.add(`http:${hostname}`);
      } catch {}
    }
    if (node.governance_type === 'ai_inference') deps.add(`ai:${node.n8n_type}`);
  }
  return [...deps];
}

function extract(workflowDef) {
  const nodes = workflowDef.nodes || [];
  const classifiedNodes = nodes.map(classifyNode);
  const dag = buildDAG(nodes, workflowDef.connections);
  const credentials = extractCredentials(workflowDef);
  const piiExposure = detectPII(classifiedNodes);
  const errorHandling = analyzeErrorHandling(workflowDef);
  const triggers = classifiedNodes.filter(n =>
    n.governance_type === 'webhook' || n.governance_type === 'schedule'
  );
  const externalDeps = extractExternalDeps(classifiedNodes, credentials);

  return {
    id: workflowDef.id,
    name: workflowDef.name,
    nodes: classifiedNodes,
    dag,
    credentials,
    triggers,
    piiExposure,
    errorHandling,
    externalDeps,
    discoveredAt: new Date().toISOString(),
  };
}

export default { extract, classifyNode, detectPII, buildDAG, NODE_TYPE_MAP };
