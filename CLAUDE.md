# IOA Governance Platform — Claude Code Context

## What this project is

A microservices platform for AI governance: policy enforcement, inference decisions,
audit logging, alert escalation, telemetry, and n8n workflow risk governance.
All backend infrastructure (Docker, K8s, Kong, database schemas) is **code-generated**
from a single config file — never edit generated files by hand.

The platform includes a React SPA (`web/`) with full CRUD UI, contextual InfoTips,
and an Administration section for managing the tag registry.

---

## Critical rule: config-driven generation

**The only file you edit to change ports, replicas, routes, or add/remove services is:**

```
bootstrap/platform.config.yaml
```

After any change to that file, regenerate everything:

```bash
npm run bootstrap
```

Generated files (do not edit manually):

- `services/*/Dockerfile`
- `services/*/package.json`
- `services/*/index.js`  ← exception: workflow-governance-service/index.js is hand-authored (see below)
- `services/*/db.js`
- `k8s/**/*.yaml`
- `docker-compose.yml`
- `kong/kong.yaml`

> **Exception:** `services/workflow-governance-service/` was bootstrapped then extended by hand.
> Its `index.js`, `src/routes/`, and `src/lib/` are all hand-authored and must not be regenerated.

---

## Project layout

```
bootstrap/
  platform.config.yaml        ← single source of truth for all services
  bootstrap-platform.js       ← CLI entry point
  generators/
    service-generator.js      ← writes Dockerfile, package.json, index.js, db.js per service
    k8s-generator.js          ← writes k8s/ manifests
    compose-generator.js      ← writes docker-compose.yml
    kong-generator.js         ← writes kong/kong.yaml
  templates/
    docker/Dockerfile.hbs
    service/package.json.hbs
    service/index.js.hbs      ← Express stub with /health (checks DB)
    service/db.js.hbs         ← pg Pool with SET search_path to service schema

db/
  migrate.js                  ← idempotent migration runner (tracks state in public.migrations)
  migrations/
    governance/
      001_initial.sql
      002_logic_json.sql
    ai_inference/
      001_initial.sql
      002_provider_sanctioned.sql
    audit/
      001_initial.sql
      002_service_name_details.sql
    escalation/
      001_initial.sql
    telemetry/
      001_initial.sql
      002_inference_logs.sql
    workflow_governance/
      001_initial.sql         ← workflows, nodes, pii_exposure tables
      002_analyses.sql        ← workflow_analyses job-tracking table
      003_project.sql         ← adds project_id / project_name columns to workflows
      004_tags.sql            ← tag registry table + seeded governance tags

services/
  governance-service/              ← port 3300, schema: governance
  ai-inference-service/            ← port 3301, schema: ai_inference
  audit-service/                   ← port 3302, schema: audit
  escalation-service/              ← port 3303, schema: escalation
  telemetry-service/               ← port 3304, schema: telemetry
  workflow-governance-service/     ← port 3305, schema: workflow_governance (hand-authored)
    index.js                       ← route mounting order matters (see Router order below)
    src/
      routes/
        workflows.js               ← CRUD, discover, import, score, apply-policies
        analysis.js                ← async AI analysis: trigger, poll, callback, history
        risk.js                    ← risk summary and node aggregates
        tags.js                    ← tag registry CRUD
      lib/
        n8n-client.js              ← n8n Cloud REST API wrapper (workflows, projects)
        reaper.js                  ← orphan job recovery on startup + 60s interval reaper

web/                               ← React 18 SPA (Vite + Tailwind v4 + TanStack Query)
  src/
    App.jsx                        ← React Router routes; /admin/* nested under AdminLayout
    components/
      Layout.jsx                   ← Sidebar nav; collapsible Administration section (localStorage)
      AdminLayout.jsx              ← Admin section header + horizontal sub-nav + Outlet
      ui/
        InfoTip.jsx                ← Hover/focus tooltip; trigger is <span role="button"> (not <button>)
        ConfirmDialog.jsx          ← Reusable confirmation modal
        Badge, Button, Card, Input, Modal, Table
    hooks/
      useConfirm.jsx               ← Promise-based confirm dialog hook
      useTags.js                   ← Shared TanStack Query hook for tag registry
    lib/
      api.js                       ← All API clients (governance, inference, audit, escalation,
                                      telemetry, tags, workflowGovernance)
      helpContent.js               ← InfoTip copy keyed by page/field
    pages/
      Dashboard.jsx
      Governance.jsx               ← Policy CRUD + rules + bindings; fully InfoTip-wired
      AiInference.jsx              ← Model registry + inference requests; fully InfoTip-wired
      WorkflowGovernance.jsx       ← Workflow risk, import picker, AI analysis modal
      Audit.jsx
      Escalation.jsx
      Telemetry.jsx
      RoiIntelligence.jsx
      admin/
        TagAdmin.jsx               ← Tag registry CRUD (add, inline-edit, delete)

k8s/                               ← generated K8s manifests
kong/                              ← generated Kong declarative config
```

---

## Services and their schemas

| Service                      | Port | DB Schema            | Description                                                        |
| ---------------------------- | ---- | -------------------- | ------------------------------------------------------------------ |
| governance-service           | 3300 | `governance`         | Policy definitions, rules, bindings, version history               |
| ai-inference-service         | 3301 | `ai_inference`       | Model registry, inference requests, decisions; sanctioned flag     |
| audit-service                | 3302 | `audit`              | Append-only compliance event log (range-partitioned by month)      |
| escalation-service           | 3303 | `escalation`         | Rules engine, incident lifecycle, notification log                 |
| telemetry-service            | 3304 | `telemetry`          | TimescaleDB hypertable; auto-compress 7d, auto-drop 90d            |
| workflow-governance-service  | 3305 | `workflow_governance`| n8n workflow import, risk scoring, PII detection, AI analysis, tags|

All services share **one PostgreSQL instance** (TimescaleDB image), each isolated by schema.
Each service's `db.js` sets `search_path` to its own schema on every connection.

---

## workflow-governance-service — architecture notes

### Route mounting order (critical)

```js
app.use('/workflows', analysisRouter);   // MUST be first
app.use('/workflows', workflowsRouter);  // /:id wildcard here would swallow analysis routes
app.use('/risk',      riskRouter);
app.use('/tags',      tagsRouter);
```

`analysisRouter` handles `/workflows/analysis/:job_id` and `/workflows/analyze/callback/:job_id`.
These must be registered before `workflowsRouter` whose `/:id` route would match them first.

### Async AI analysis pattern

```
SPA → POST /workflows/:id/analyze
       ↓ inserts workflow_analyses row (status=pending, expires_at=+5min)
       ↓ fires n8n webhook (N8N_ANALYSIS_WEBHOOK_URL env var)
       → 202 Accepted { job_id }

n8n AI agent → POST /workflows/analyze/callback/:job_id
                ↓ BEGIN transaction
                ↓ UPDATE workflow_analyses SET status='completed', analysis=...
                ↓ COMMIT → 200 OK
                (on error: ROLLBACK → throw → 500, n8n logs it)

SPA → GET /workflows/analysis/:job_id   (polls every 3s while status=pending)
```

**Reaper** (`src/lib/reaper.js`):
- On startup: marks any `pending` jobs older than 1 minute as `failed` (orphan recovery)
- Every 60s: marks `pending` jobs where `expires_at < NOW()` as `failed`

### Tag taxonomy

Tags live in `workflow_governance.tags` and have three roles:

| Role         | Purpose                                                              |
| ------------ | -------------------------------------------------------------------- |
| `governance` | Carries a `risk_score` (0–100); feeds workflow risk analysis         |
| `folder`     | Organizational grouping; drives import picker section headers        |
| `general`    | Informational label; no risk or grouping semantics                   |

The `useTags()` hook in the SPA deduplicates fetches across components and exposes
`{ tags, tagMap, folderTags, governanceTags }`.

`TagBadge` in WorkflowGovernance reads colors and risk scores from the live tag registry
(previously a hardcoded `TAG_RISK` constant — replaced in migration 004).

---

## SPA architecture notes

### API routing

All requests go through Kong at `/api/*`. Vite dev server proxies `/api` → `http://phoenix:8000`.
Kong strips the prefix and routes to individual services.

```
/api/governance/*         → governance-service:3300
/api/inference/*          → ai-inference-service:3301
/api/audit/*              → audit-service:3302
/api/escalation/*         → escalation-service:3303
/api/telemetry/*          → telemetry-service:3304
/api/workflow-governance/* → workflow-governance-service:3305
```

### InfoTip component

`InfoTip` uses `<span role="button" tabIndex={0}>` as its trigger — **not** `<button>`.
This prevents the HTML violation of a `<button>` nested inside another `<button>` (e.g.,
InfoTip inside a tab button). All InfoTip copy lives in `web/src/lib/helpContent.js`,
keyed by section and field name.

### Administration section

`Layout.jsx` renders a collapsible **Administration** section at the bottom of the sidebar,
separated by a divider. Expand/collapse state persists in `localStorage` under
`ioa:admin-nav-expanded`. It auto-expands when the current path starts with `/admin`.

To add a new admin page:
1. Add `{ to: '/admin/<slug>', label: '...', icon: ... }` to `adminNav` in `Layout.jsx`
2. Create `web/src/pages/admin/<Page>.jsx`
3. Add the route as a child of `<Route path="admin" element={<AdminLayout />}>` in `App.jsx`
4. Add the sub-nav entry to `adminNav` in `AdminLayout.jsx`

---

## Environment variables (docker-compose)

| Variable                  | Service                       | Purpose                                        |
| ------------------------- | ----------------------------- | ---------------------------------------------- |
| `N8N_BASE_URL`            | workflow-governance-service   | n8n Cloud REST API base URL                    |
| `N8N_API_KEY`             | workflow-governance-service   | n8n Cloud API key                              |
| `N8N_ANALYSIS_WEBHOOK_URL`| workflow-governance-service   | Webhook URL for AI governance analysis trigger |
| `CALLBACK_BASE_URL`       | workflow-governance-service   | Public base URL for n8n → service callbacks    |

---

## Key commands

```bash
npm run bootstrap          # regenerate all infrastructure files from platform.config.yaml
npm run migrate            # apply DB migrations (requires Postgres running)

# Selective regeneration
node bootstrap/bootstrap-platform.js bootstrap --services-only
node bootstrap/bootstrap-platform.js bootstrap --k8s-only
node bootstrap/bootstrap-platform.js bootstrap --compose-only
node bootstrap/bootstrap-platform.js bootstrap --kong-only

# Direct migration
node bootstrap/bootstrap-platform.js migrate --url postgresql://ioa:ioa@localhost:5432/ioa_governance

# SPA dev server
cd web && npm run dev
```

---

## Local development workflow

```bash
# 1. Start the database only
docker compose up db

# 2. Run migrations (idempotent — safe to re-run)
npm run migrate

# 3. Start everything
docker compose up --build

# Kong proxy:   http://localhost:8000
# Kong admin:   http://localhost:8001
# Services:     http://localhost:3300-3305 (direct, bypassing Kong)
# SPA dev:      http://localhost:5173 (vite, proxies /api to Kong)
```

---

## Adding a new backend service

1. Add an entry to `bootstrap/platform.config.yaml` under `services:`.
2. Create `db/migrations/<schema>/001_initial.sql` with the schema DDL.
3. Run `npm run bootstrap` — all files are generated automatically.
4. Run `npm run migrate` to apply the new schema.

Do **not** hand-author service files for generated services — they will be overwritten.

---

## Database conventions

- All primary keys are `UUID DEFAULT gen_random_uuid()`.
- Timestamps are `TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
- JSONB columns named `*_json` (e.g. `condition_json`, `metadata_json`, `risk_breakdown_json`).
- Each table has GIN indexes on queried JSONB columns and BTREE on FK + timestamp columns.
- The `audit` schema uses Postgres range partitioning on `created_at` (monthly).
- The `telemetry` schema uses a TimescaleDB hypertable — do not manually partition.
- `workflow_analyses` has a partial index `WHERE status = 'pending'` on `expires_at`
  for efficient reaper queries.

---

## Technology stack

| Layer         | Technology                                                 |
| ------------- | ---------------------------------------------------------- |
| Services      | Node.js 20, Express 4, ESM                                 |
| Database      | TimescaleDB (PostgreSQL 16 + extension)                    |
| DB client     | `pg` (node-postgres)                                       |
| API Gateway   | Kong 3.6 (DB-less, declarative)                            |
| Containers    | Docker Compose (local), Kubernetes (prod)                  |
| Templating    | Handlebars (service files), js-yaml dump (manifests)       |
| Config        | `bootstrap/platform.config.yaml`                           |
| SPA           | React 18, Vite, Tailwind v4, TanStack Query, React Router  |
| n8n           | n8n Cloud (workflow automation, AI agent host)             |

---

## What has NOT been built yet

- Authentication / JWT validation (Kong plugin or per-service middleware)
- Environment-specific K8s overlays (staging vs prod)
- CI/CD pipeline
- Audit partition auto-management (monthly partition creation)
- Integration tests
- ROI Intelligence page business logic (currently a placeholder)
- n8n callback authentication (the callback endpoint accepts any POST — add HMAC or token)
- Tag usage reporting (which workflows use a given tag)
