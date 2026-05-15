// Explanatory content sourced from docs/*.docx
// Used by InfoTip components across the SPA.

export const help = {

  // ── Workflow Governance page ─────────────────────────────────────────────

  wf: {
    pageTitle:
      'You are not merely managing workflows — you are governing automation behavior, AI usage, data movement, and operational decisions. This is the transition from Traditional Automation to Intelligent Operational Governance. Very few organizations currently have visibility into this layer.',

    subtitle:
      'Three core functions: Risk Scoring evaluates each workflow for operational risk, security exposure, and AI safety posture. PII Detection inspects workflows for sensitive data — SSNs, emails, financial records, secrets. Policy Enforcement is the most strategic capability: the system moves from observing workflows to controlling them.',

    discoverButton:
      '"Discover" implies continuous observability — not uploading a file, but interrogating n8n APIs, crawling environments, classifying workflows, identifying AI usage, mapping integrations, and detecting policy drift. This turns the system into an operational discovery platform — an automation CMDB for operational intelligence.',

    importButton:
      'Manual ingestion of a specific workflow. The system fetches the full definition from n8n, parses the node graph, stores metadata, analyzes topology, and computes governance posture — similar to IaC scanning or CI/CD security scanning, but for operational automation.',

    discoveredCount:
      'Operational inventory intelligence. The platform now knows what automations exist, where they run, what technologies they use, and what risk they carry. This is your enterprise automation CMDB — a Configuration Management Database for operational intelligence, except instead of servers, you are cataloging intelligent behavior.',

    summaryTab:
      'High-level governance metrics: total workflows, high-risk count, AI-enabled workflows, external integrations, PII exposure, and compliance posture. Executive-facing — answers "what is our AI automation risk right now?"',

    workflowsTab:
      'Each workflow becomes a governable asset with its own risk score, owner classification, environment, AI usage profile, data sensitivity, and policy violations. This is where governance becomes actionable — every automation is an auditable entity.',

    nodeTypesTab:
      'Classification of behavior patterns — not just workflows, but the operational primitives of automation. You are building an automation taxonomy: revealing how automation operates, how AI behaves, how data flows, and where risks emerge. This is architectural intelligence.',

    // table columns
    colGovernanceType:
      'Categorizes automation behavior into operational types — an automation taxonomy. Not just node labels: what the workflow does and what governance concerns apply to each behavior category.',

    colTotalNodes:
      'How many operational components exist in this category across the entire automation estate. High counts indicate widespread usage and a larger governance surface to monitor and control.',

    colWorkflows:
      'How many workflows contain this node type. Reveals common patterns, governance concentration, and architectural dependencies — where a single risk factor may affect many workflows simultaneously.',

    colRiskFactors:
      'Semantic governance analysis — not just inventory but interpretation. Each risk factor represents a specific governance concern with real operational, security, or compliance implications that require policy action.',

    // governance types
    typeTransform:
      'Data manipulation nodes: JavaScript code, function nodes, data transformations, mapping, and parsing. These are business logic execution points — important because business logic can hide unsafe code, data leakage, hidden decisions, and policy bypasses.',

    typeAiInference:
      'Workflows that invoke AI reasoning systems — OpenAI, Claude, Gemini, Ollama, LangChain, MCP agents. This category reveals your organization\'s distributed AI behavior operating inside workflows. Exactly what enterprises currently lack visibility into. This becomes AI observability.',

    typeHttp:
      'External communication nodes where data exits or enters the organization — REST APIs, webhooks, SaaS integrations, internal microservices. These are integration boundaries, critical for security, compliance, data sovereignty, and exfiltration prevention.',

    typeDatabase:
      'Nodes that read or write to databases. These are data persistence boundaries — important for tracking what customer or operational data is stored, modified, or exposed by automation.',

    typeWebhook:
      'Entry points that expose automation to external callers. Each webhook is an attack surface — user-supplied input can reach internal logic, credentials, or AI prompts. Governs API exposure posture.',

    typeSchedule:
      'Autonomous triggers that run without human initiation. Combined with AI nodes and no approval gates, scheduled execution represents the highest autonomous risk profile — AI acting without oversight on a timer.',

    typeApproval:
      'Human-in-the-loop checkpoints. The presence of approval nodes significantly reduces autonomous risk — they represent deliberate governance design by the workflow author.',

    // risk factors
    riskArbitraryCode:
      'Function or Code nodes allow unrestricted JavaScript execution. Risks: hidden logic, credential exposure, malicious execution, filesystem access, and ungoverned automation behavior. A legitimate enterprise security and audit concern.',

    riskFileSystem:
      'Workflow code interacts with local storage. Risks: sensitive data access, secret exposure, unauthorized reads/writes, and persistence mechanisms. Moves governance closer to runtime operational security.',

    riskNoSystemPrompt:
      'AI behavior is unconstrained — no system prompt means no guardrails. Without system prompts: hallucination risk rises, behavior becomes inconsistent, unsafe outputs increase, and policy alignment disappears. A core enterprise AI governance concern.',

    riskNoTokenLimit:
      'AI token consumption is uncontrolled. Risks: runaway costs, excessive context exposure, prompt injection amplification, and denial-of-wallet scenarios. Your platform governs both AI financial exposure and operational behavior.',

    riskNoAuthHeader:
      'API calls may not authenticate properly. Risks: insecure integrations, anonymous calls to external services, accidental data exposure, and weak governance posture. This is API security posture analysis.',

    riskNoTimeout:
      'Operational resilience governance. Without timeouts: workflows hang indefinitely, cascading failures occur, retries explode, queues back up, and orchestration destabilizes. Operational engineering intelligence.',

    riskRawSql:
      'Direct SQL execution without parameterization or ORM protection. Risk: SQL injection, uncontrolled data access, bulk data extraction, or data destruction. Requires explicit policy and audit controls.',

    riskDeprecatedModel:
      'The workflow uses a model version that is no longer maintained or supported. Risks: unpatched vulnerabilities, degraded capability, and compliance gaps if the model falls outside approved usage.',
  },

  // ── AI Inference page ───────────────────────────────────────────────────

  inference: {
    pageTitle:
      'This page represents the transition from "using AI" to "operating and governing AI as an enterprise system." It is an AI inference observability layer — a model execution registry, AI activity ledger, decision audit system, and runtime governance console in one.',

    subtitle:
      'Three architectural layers: the Model Registry knows what AI systems exist across the organization. Inference Requests tracks every AI call — prompts, timestamps, tokens consumed, workflow origin. Decisions is the most strategic layer: tracking what operational effect AI had, not just that it was used.',

    modelsTab:
      'AI Asset Inventory — the platform\'s centralized registry of what AI systems exist. Very few organizations currently have this visibility. Each model entry becomes an AI asset with an approved status, risk classification, cost profile, and allowed use cases. This is CMDB for AI systems.',

    requestsTab:
      'Runtime AI execution telemetry — every inference event becomes observable. Think of it as distributed tracing for AI: every call is tracked with its prompt, timestamp, workflow origin, model used, tokens consumed, and execution time. This is where enterprise AI operations are heading.',

    decisionsTab:
      'The most strategically valuable layer. Enterprises do not merely care that AI was used — they care what operational effect it had. "AI classified this customer as high priority." "AI recommended escalation." "AI rejected this transaction." This becomes decision traceability: auditability, explainability, and compliance evidence in regulated industries.',

    registerModel:
      'Adding a model to the registry makes it a governed asset. Unregistered models discovered in workflows are shadow AI — operating outside organizational oversight with no cost tracking, no policy binding, and no audit trail.',

    submitRequest:
      'Every inference submission is a governed transaction. The platform records what model was used, what input was provided, when it executed, and what decision followed. This creates a complete AI activity ledger for forensics, audit, and cost governance.',

    colId:
      'Every AI interaction becomes a governed operational event with a unique transaction identifier. This enables later forensic tracing: who invoked it, what workflow triggered it, what prompt was used, what data was involved, what model responded, and what downstream actions occurred.',

    colModel:
      'Identifies which AI system executed the request. Multi-model governance: your platform can compare cost, latency, accuracy, hallucination rates, security posture, and business outcomes across OpenAI, Claude, Gemini, Ollama, and internal models. This is AI FinOps + AIOps.',

    colStatus:
      'The operational lifecycle state of the inference. Statuses can evolve to include: queued, running, completed, failed, timeout, rejected, policy_blocked, requires_approval, or hallucination_detected. This becomes AI runtime orchestration governance.',

    colCreated:
      'Inference execution time enables temporal AI analytics: usage trends, peak inference periods, operational dependency on AI, workflow frequency, model saturation, cost spikes, and incident correlation. This evolves into AI operational observability.',

    modelStatus:
      'Active: approved for organizational use. Inactive: registered but not permitted to execute. Deprecated: historical record — kept for audit trail but no longer accepting requests. Status transitions are deliberate governance actions, not just operational flags.',

    sanctioned:
      'A sanctioned model has been reviewed, approved, and is permitted for organizational use. Unsanctioned (shadow AI) models may be operating in workflows without visibility into their outputs, costs, data exposure, or compliance posture.',

    decisions:
      'Decisions record what the AI influenced — not just that it ran. The outcome, confidence level, and policy applied are all captured. For regulated industries — finance, healthcare, insurance, government — this is the evidence layer that answers: "why did this automated decision happen?"',
  },

  // ── Governance page ──────────────────────────────────────────────────────

  governance: {
    pageTitle:
      'Policy definitions are the control plane of the governance platform. Policies define what is permitted, required, or prohibited across all AI-enabled workflows and services. A policy without bindings is declarative only — binding it to a workflow or service makes it enforceable.',

    policyStatus:
      'Draft: authored but not yet active. Active: enforced against bound entities. Inactive: suspended without deletion. Archived: historical record, no longer evaluated. Status transitions are deliberate governance actions.',

    rules:
      'Rules define the conditions under which a policy fires — what action to take and at what priority. Multiple rules per policy allow compound governance logic: e.g. block external AI calls unless the model is sanctioned AND a system prompt is present.',

    bindings:
      'A binding connects a policy to a specific entity — a service, workflow, model, or team. Without bindings, policies are intentions. With bindings, they become enforced constraints. The binding model supports fine-grained governance: different policies for different contexts.',
  },

  // ── AI Inference page ────────────────────────────────────────────────────

  inference: {
    pageTitle:
      'The model registry governs what AI is permitted to operate. Sanctioned models are approved for use. Unsanctioned models discovered in workflows represent shadow AI — AI operating outside organizational oversight. This registry is the source of truth for AI usage policy.',

    sanctioned:
      'A sanctioned model has been reviewed, approved, and is permitted for organizational use. Unsanctioned (shadow AI) models may be operating without visibility into their outputs, costs, data exposure, or compliance posture.',

    inferenceRequests:
      'Each inference request is a governed decision point — a record of what was asked of an AI model, under what policy, and what was decided. This creates a complete audit trail for AI-assisted decisions, critical for regulatory explainability.',
  },

  // ── Escalation page ──────────────────────────────────────────────────────

  escalation: {
    pageTitle:
      'The escalation engine converts governance signals into operational incidents. When a workflow violates policy, a model behaves unexpectedly, or risk thresholds are breached, the rules engine triggers an incident with defined severity and ownership.',

    rules:
      'Escalation rules define what conditions trigger an incident, at what severity, and to whom. They are the bridge between passive governance observation and active operational response.',

    incidents:
      'An incident is a governance event that requires human attention. Open incidents represent unresolved governance gaps. Resolution closes the loop between detection and remediation — creating an auditable governance lifecycle.',
  },

  // ── ROI Intelligence page ────────────────────────────────────────────────

  roi: {
    pageTitle:
      'Total ROA™ — Return on Automation Intelligence — treats AI governance as a financial position, not a cost center. Ungoverned automation carries real financial risk: regulatory liability, SLA penalties, runaway inference costs, and audit preparation burden. Governance converts that risk into measured, auditable value.',

    liveMode:
      'Live Data mode replaces estimated inputs with real signals from your platform: unsanctioned models from the model registry, shadow AI exposure rate derived from workflow risk scans, and high-priority incidents from the escalation engine. The financial model then reflects your actual governance posture.',

    shadowRate:
      'The percentage of automated decisions being processed by AI models outside organizational oversight. Derived in Live Data mode from workflows scored as high-risk or unscored relative to total discovered workflows.',

    payback:
      'The month at which cumulative governance value (risk avoided + savings) exceeds the platform cost. Earlier payback reflects higher risk exposure in the current automation estate — more shadow AI, more PII in workflows, more uncontrolled inference spend.',
  },

  // ── Audit page ───────────────────────────────────────────────────────────

  audit: {
    pageTitle:
      'The audit log is an append-only compliance record — every governance decision, policy evaluation, and escalation trigger is recorded here. It is the evidence layer of the platform: required for regulatory review, incident investigation, and governance maturity reporting.',
  },

  // ── Telemetry page ───────────────────────────────────────────────────────

  telemetry: {
    pageTitle:
      'Telemetry captures operational signals from the automation estate over time — latency, error rates, token consumption, and throughput. Combined with governance data, telemetry reveals whether policy enforcement is degrading performance, and whether inference costs are trending within approved bounds.',
  },
}
