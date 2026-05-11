# IOA Governance Platform

A microservices platform for AI governance — policy enforcement, inference auditing,
alert escalation, and telemetry collection. All infrastructure is generated from a
single configuration file.

---

## Services

| Service | Port | Purpose |
|---|---|---|
| governance-service | 3300 | Policy definitions, rules, and entity bindings |
| ai-inference-service | 3301 | AI model registry, inference requests, and decisions |
| audit-service | 3302 | Append-only compliance event log |
| escalation-service | 3303 | Alert escalation rules, incidents, and notification log |
| telemetry-service | 3304 | Time-series metrics (TimescaleDB) |

Traffic enters through **Kong API Gateway** on port `8000`. Each service is reachable
at `/api/<service-name>` via the proxy, or directly on its port during local development.

---

## Prerequisites

- [Node.js 20+](https://nodejs.org/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)

---

## Quick start

```bash
# Install dependencies
npm install

# Generate all infrastructure files
npm run bootstrap

# Start the database
docker compose up db

# Apply database migrations
npm run migrate

# Start the full platform
docker compose up --build
```

| Endpoint | URL |
|---|---|
| Kong proxy | http://localhost:8000 |
| Kong admin API | http://localhost:8001 |
| governance-service (direct) | http://localhost:3300 |
| ai-inference-service (direct) | http://localhost:3301 |
| audit-service (direct) | http://localhost:3302 |
| escalation-service (direct) | http://localhost:3303 |
| telemetry-service (direct) | http://localhost:3304 |

---

## Project structure

```
bootstrap/                    Infrastructure code generator
  platform.config.yaml        ← edit this to change ports, routes, or add services
  bootstrap-platform.js       CLI entry point
  generators/                 Generator modules (service, k8s, compose, kong)
  templates/                  Handlebars templates for service files

db/
  migrate.js                  Idempotent migration runner
  migrations/                 SQL migration files, one directory per schema

services/                     Generated service stubs (do not edit by hand)
k8s/                          Generated Kubernetes manifests
kong/                         Generated Kong declarative config
```

> **Generated files** (`services/*/`, `k8s/`, `docker-compose.yml`, `kong/kong.yaml`)
> are created by `npm run bootstrap`. Do not edit them directly — changes will be
> overwritten. Make changes in `bootstrap/platform.config.yaml` or the templates instead.

---

## Bootstrap CLI

```bash
npm run bootstrap                        # regenerate everything
npm run migrate                          # apply DB migrations

# Selective generation
node bootstrap/bootstrap-platform.js bootstrap --services-only
node bootstrap/bootstrap-platform.js bootstrap --k8s-only
node bootstrap/bootstrap-platform.js bootstrap --compose-only
node bootstrap/bootstrap-platform.js bootstrap --kong-only

# Migrate against a specific database
node bootstrap/bootstrap-platform.js migrate --url postgresql://user:pass@host:5432/db
```

---

## Adding a new service

1. Add an entry to `bootstrap/platform.config.yaml`:

```yaml
services:
  - name: my-new-service
    description: What it does
    schema: my_schema
    port: 3305
    replicas: 1
    routes:
      - path: /api/my-service
        stripPath: true
        methods: [GET, POST]
```

2. Create `db/migrations/my_schema/001_initial.sql` with your schema DDL.
3. Run `npm run bootstrap` then `npm run migrate`.

---

## Database

All services share a single **TimescaleDB** (PostgreSQL 16) instance. Each service is
isolated by its own schema and connects via a `pg` Pool with `SET search_path` applied
on every connection.

| Schema | Notable design |
|---|---|
| `governance` | Full policy version history |
| `ai_inference` | Input hash for deduplication; confidence score 0–1 |
| `audit` | Range-partitioned by month; add a new partition each month |
| `escalation` | Incident status machine: `open → acknowledged → resolved → closed` |
| `telemetry` | TimescaleDB hypertable; chunks compress after 7 days, drop after 90 |

Migration state is tracked in `public.migrations`. Migrations are idempotent and safe
to re-run.

---

## Kubernetes

```bash
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/
```

Each service gets a `Deployment` and `ClusterIP` `Service` manifest under `k8s/<service-name>/`.
The `ai-inference-service` has resource limits set (`512Mi` / `500m`) due to model workload.

---

## Tech stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 20, ESM |
| Web framework | Express 4 |
| Database | TimescaleDB / PostgreSQL 16 |
| DB client | node-postgres (`pg`) |
| API Gateway | Kong 3.6 (DB-less, declarative config) |
| Containers | Docker Compose (local), Kubernetes (production) |
| Templating | Handlebars + js-yaml |
