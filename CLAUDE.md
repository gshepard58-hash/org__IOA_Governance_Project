# IOA Governance Platform — Claude Code Context

## What this project is

A microservices platform for AI governance: policy enforcement, inference decisions,
audit logging, alert escalation, and telemetry. All infrastructure (Docker, K8s, Kong,
database schemas) is **code-generated** from a single config file — never edit generated
files by hand.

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
- `services/*/index.js`
- `services/*/db.js`
- `k8s/**/*.yaml`
- `docker-compose.yml`
- `kong/kong.yaml`

---

## Project layout

```
bootstrap/
  platform.config.yaml        ← single source of truth for all services
  bootstrap-platform.js       ← CLI entry point
  generators/
    service-generator.js      ← writes Dockerfile, package.json, index.js, db.js per service
    k8s-generator.js          ← writes k8s/ manifests (js-yaml dump, not templates)
    compose-generator.js      ← writes docker-compose.yml (js-yaml dump)
    kong-generator.js         ← writes kong/kong.yaml (js-yaml dump)
  templates/
    docker/Dockerfile.hbs     ← Handlebars: Node Alpine Dockerfile
    service/package.json.hbs  ← Handlebars: service package.json (includes express + pg)
    service/index.js.hbs      ← Handlebars: Express stub with /health (checks DB)
    service/db.js.hbs         ← Handlebars: pg Pool with SET search_path to service schema

db/
  migrate.js                  ← idempotent migration runner (tracks state in public.migrations)
  migrations/
    governance/001_initial.sql
    ai_inference/001_initial.sql
    audit/001_initial.sql
    escalation/001_initial.sql
    telemetry/001_initial.sql

services/
  governance-service/         ← port 3300, schema: governance
  ai-inference-service/       ← port 3301, schema: ai_inference
  audit-service/              ← port 3302, schema: audit
  escalation-service/         ← port 3303, schema: escalation
  telemetry-service/          ← port 3304, schema: telemetry

k8s/                          ← generated K8s manifests
kong/                         ← generated Kong declarative config
```

---

## Services and their schemas

| Service              | Port | DB Schema      | Description                                                   |
| -------------------- | ---- | -------------- | ------------------------------------------------------------- |
| governance-service   | 3300 | `governance`   | Policy definitions, rules, bindings, version history          |
| ai-inference-service | 3301 | `ai_inference` | Model registry, inference requests, decisions                 |
| audit-service        | 3302 | `audit`        | Append-only compliance event log (range-partitioned by month) |
| escalation-service   | 3303 | `escalation`   | Rules engine, incident lifecycle, notification log            |
| telemetry-service    | 3304 | `telemetry`    | TimescaleDB hypertable; auto-compress 7d, auto-drop 90d       |

All services share **one PostgreSQL instance** (TimescaleDB image), each isolated by schema.
Each service's `db.js` sets `search_path` to its own schema on every connection.

---

## Key commands

```bash
npm run bootstrap          # regenerate all infrastructure files from platform.config.yaml
npm run migrate            # apply DB migrations (requires Postgres running)

node bootstrap/bootstrap-platform.js bootstrap --services-only
node bootstrap/bootstrap-platform.js bootstrap --k8s-only
node bootstrap/bootstrap-platform.js bootstrap --compose-only
node bootstrap/bootstrap-platform.js bootstrap --kong-only
node bootstrap/bootstrap-platform.js migrate --url postgresql://ioa:ioa@localhost:5432/ioa_governance
```

---

## Local development workflow

```bash
# 1. Start the database only
docker compose up db

# 2. Run migrations
npm run migrate

# 3. Start everything
docker compose up --build

# Kong proxy:  http://localhost:8000
# Kong admin:  http://localhost:8001
# Services:    http://localhost:3300-3304 (direct, bypassing Kong)
```

---

## Adding a new service

1. Add an entry to `bootstrap/platform.config.yaml` under `services:` with `name`, `description`, `schema`, `port`, `replicas`, and `routes`.
2. Create `db/migrations/<schema>/001_initial.sql` with the schema DDL.
3. Run `npm run bootstrap` — all files are generated automatically.
4. Run `npm run migrate` to apply the new schema.

---

## Database conventions

- All primary keys are `UUID DEFAULT gen_random_uuid()`.
- Timestamps are `TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
- JSONB columns named `*_json` (e.g. `condition_json`, `metadata_json`).
- Each table has GIN indexes on JSONB columns where queried and BTREE on FK + timestamp columns.
- The audit schema uses Postgres range partitioning on `created_at` (monthly). Add new partitions each month or implement a partition management cron.
- The telemetry schema uses a TimescaleDB hypertable. Do not manually partition — TimescaleDB manages that.

---

## Technology stack

| Layer       | Technology                                           |
| ----------- | ---------------------------------------------------- |
| Services    | Node.js 20, Express 4, ESM                           |
| Database    | TimescaleDB (PostgreSQL 16 + extension)              |
| DB client   | `pg` (node-postgres)                                 |
| API Gateway | Kong 3.6 (DB-less, declarative)                      |
| Containers  | Docker Compose (local), Kubernetes (prod)            |
| Templating  | Handlebars (service files), js-yaml dump (manifests) |
| Config      | `bootstrap/platform.config.yaml`                     |

---

## What has NOT been built yet

- Service business logic (routes beyond `/health`)
- Authentication / JWT validation (Kong plugin or per-service middleware)
- Environment-specific K8s overlays (staging vs prod)
- CI/CD pipeline
- Audit partition auto-management (monthly partition creation)
- Integration tests
- n8n workflow automation (see AGENTS.md for n8n-as-code context)
