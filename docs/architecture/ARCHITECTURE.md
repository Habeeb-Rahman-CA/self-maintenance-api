# Self-Maintenance API — Architecture & Stack Reference

This document captures the canonical architecture, technology stack, and non-negotiable constraints for the Self-Maintenance ecosystem. It is the single source of truth. Do not deviate from these decisions without updating this file.

---

## 1. Products Overview

Three independent products inside this ecosystem:

| Product | Role | Runs Where | Critical Constraint |
|---------|------|------------|---------------------|
| **A. Self-Maintenance SDK** | Telemetry collector + permitted local recovery agent | Inside the monitored NestJS application | Must NOT coordinate system-wide recovery |
| **B. Maintenance Engine** | Incident detection, diagnosis, policy management, recovery orchestration | Central standalone backend | Must operate independently of any monitored API |
| **C. Maintenance Dashboard** | Management UI: connect APIs, inspect health, investigate incidents, approve actions, view reports | Angular application | Talks only to the Engine, never directly to SDKs |

---

## 2. The Core Architectural Decision (Never Violate)

**Do not put the entire maintenance engine inside the SDK.**

If the monitored API crashes, its local SDK dies with it. Any logic depending on the SDK being alive — coordinating recovery, reporting incidents, notifying the dashboard — becomes unavailable exactly when needed most. The central Engine must be the source of truth for incident state and recovery decisions, operating independently of any single monitored API.

---

## 3. Product Responsibilities

### SDK (local, best-effort agent)

- Collect metrics (CPU, memory, request latency, error rates)
- Capture unhandled exceptions and promise rejections
- Monitor performance (route timing, DB query timing, external call timing)
- Execute *permitted* local recovery operations only (restart a worker, clear a local cache, reconnect a DB pool) — only if the policy allows AND the process is still alive
- Stream telemetry to the Engine (heartbeat, metrics batches, error events)
- Report its own health (SDK heartbeat so the Engine knows the agent is alive)

### Engine (central, authoritative)

- Ingest telemetry from all connected SDKs
- Detect incidents (threshold breaches, error spikes, missing heartbeats)
- Correlate events across multiple APIs/services
- Maintain incident lifecycle (open → investigating → resolved/closed)
- Store and enforce recovery policies (auto-remediate vs. manual approval)
- Orchestrate recovery workflows (retry with backoff, circuit breaker, rollback, escalation)
- Persist incident history and audit logs
- Expose APIs for the Dashboard and SDK callbacks

### Dashboard (presentation + approval)

- Register/connect monitored APIs (obtain SDK config, API keys)
- Health overview across all connected services
- Incident drill-down (timeline, related metrics, stack traces)
- Approve/reject recovery actions proposed by the Engine
- View reports (MTTR, error rates, recovery success/failure)

---

## 4. Communication Flow (Data Plane)

```
Monitored API (NestJS)          Maintenance Engine          Maintenance Dashboard
---------------                 -----------------           ---------------------
SDK                               |                                 |
 - collects metrics               |                                 |
   + errors                       |                                 |
 - sends telemetry -------------->|                                 |
   (POST /api/v1/telemetry)       |                                 |
                                 |  detects incident                 |
                                 |  decides recovery                 |
                                 |                                 |
                                 |  (optional: callback to SDK)      |
                                 |  <--------------------------------|
                                 |                                 |
                                 |  exposes REST/WebSocket API <---- |
                                 |                                 |
                                 |  Dashboard polls/subscribes ----->|
```

Key points:
- **SDK → Engine**: Push telemetry (metrics, errors, heartbeats) over HTTP. Batched with retry.
- **Engine → SDK**: Recovery commands only if SDK is alive and policy permits (optional callback/webhook). Engine must tolerate the SDK being unreachable.
- **Dashboard ↔ Engine**: Standard client-server via REST + WebSocket/SSE. Dashboard never talks directly to an SDK.

---

## 5. Recovery Workflow Design

1. **SDK** detects a local anomaly and reports it to the Engine.
2. **Engine** receives telemetry, evaluates against policies, opens an incident.
3. **Engine** determines recovery action:
   - *Auto-remediate* (within policy): Engine instructs SDK to execute a local recovery op (if SDK is alive). If SDK is dead, Engine attempts infrastructure-level recovery independently (e.g., restart container via orchestrator API).
   - *Requires approval*: Engine notifies Dashboard; admin approves; Engine then executes or instructs SDK.
4. **Engine** records outcome, closes or escalates the incident.
5. **Dashboard** reflects state change in real time.

Failure modes the design must tolerate:
- **SDK process crashed**: Engine must not block waiting for SDK. Use infrastructure-level recovery or queue for when SDK returns.
- **Engine down**: SDK buffers telemetry locally and backfills when Engine recovers.
- **Network partition**: SDK continues local monitoring; Engine marks agent as "unreachable" after heartbeat timeout and raises its own incident.

---

## 6. Interface Contracts

### SDK → Engine (ingest)
```
POST /api/v1/telemetry
{
  "apiId": "uuid",
  "sdkVersion": "1.0.0",
  "timestamp": "ISO8601",
  "metrics": [{...}],
  "errors": [{...}],
  "heartbeat": true
}
```

### Engine → SDK (recovery command, optional callback)
```
POST /api/v1/agents/{agentId}/recover
{
  "incidentId": "uuid",
  "action": "restart_pool|clear_cache|reconnect_db|custom",
  "parameters": {...},
  "expiresAt": "ISO8601"
}
```

### Dashboard → Engine
```
GET  /api/v1/incidents
GET  /api/v1/incidents/:id
POST /api/v1/incidents/:id/approve
POST /api/v1/incidents/:id/reject
GET  /api/v1/apis
POST /api/v1/apis   (register monitored API, returns SDK config)
```

---

## 7. Technology Stack

| Layer | Technology | Reason |
|-------|-----------|--------|
| Monorepo | Nx + pnpm | Manage applications and libraries; first-class NestJS and Angular support |
| SDK | TypeScript | Reusable backend integration; installable in monitored NestJS apps |
| API framework | NestJS | Central maintenance backend; modular, DI-based |
| Dashboard | Angular | Existing frontend stack; Nx Angular integration |
| Main database | PostgreSQL | Configuration, incidents, policies, audit logs |
| ORM | Prisma or Drizzle | Must be chosen explicitly; TypeScript type safety + migrations |
| Cache | Redis | Caching, coordination; required by BullMQ |
| Job processing | BullMQ | Background maintenance jobs; recovery workflows with retries/backoff |
| Telemetry | OpenTelemetry | Standardized observability; auto-instrument NestJS HTTP, DB, Redis |
| Metrics | Prometheus | Time-series metrics; pull-based |
| Logs | Loki | Centralized logs; lightweight, label-based |
| Traces | Grafana Tempo | Distributed tracing; aligns with OTel |
| AI | Small LLM | Diagnosis and recommendations (hosting/model TBD) |
| Containers | Docker Compose | Local infrastructure |
| CI/CD | GitHub Actions | Automated testing and releases |

### Integration Map

```
SDK (NestJS lib)  →  OTel instrumentation  →  OTel Collector  →  Tempo / Prometheus / Loki
                                                ↑
Monitored API  →  SDK telemetry batches  →  Engine (NestJS)  →  PostgreSQL
                                                                   ↑
                                                               BullMQ + Redis  (recovery jobs)
                                                                   ↑
                                                               Dashboard (Angular)  ←  Engine REST/WS
```

---

## 8. Risks and Refinements (Resolve Before v1)

1. **Observability stack is heavy for v1.** Tempo + Loki + Prometheus + OTel Collector + Grafana is 6+ sidecar containers. Start minimal: PostgreSQL + Redis + Engine + SDK + Dashboard only, with basic structured logging (Pino) and Prometheus client metrics. Add full OTel stack in Phase 2.

2. **ORM not chosen.** Pick Prisma or Drizzle explicitly; do not leave it implicit.

3. **AI scope under-specified.** Define:
   - Hosting: local (Ollama) vs remote API (OpenAI/Anthropic). Local keeps telemetry on-prem.
   - Use case: diagnosis suggestions, root-cause hypotheses, recovery plan generation — NOT autonomous execution. Human-in-the-loop for actions.
   - Model: e.g., Llama-3.1-8B (local) or GPT-4o-mini (API).

4. **SDK distribution.** Decide: published npm package (`@self-maintain/sdk`) vs monorepo library consumed via workspace path. Version the telemetry contract (SDK → Engine) so old SDKs can talk to new Engines within a supported window.

5. **BullMQ + NestJS.** Use `@nestjs/bullmq` for processor/consumer integration. Keep recovery jobs idempotent — a job may retry after a worker crash.

---

## 9. Suggested Phased Rollout

| Phase | Scope |
|-------|-------|
| **1** | Monorepo scaffold (Nx + pnpm), SDK NestJS library, Engine NestJS API with PostgreSQL + ORM, Redis + BullMQ, Angular Dashboard shell. Basic telemetry ingestion and incident CRUD. |
| **2** | Recovery workflow engine (BullMQ jobs), policy storage, SDK local recovery op execution, Dashboard incident views + approve/reject. |
| **3** | OTel + Prometheus + Loki + Tempo, Grafana dashboards, Docker Compose local environment. |
| **4** | LLM-based diagnosis recommendations (with human approval gate). |

---

## 10. Monorepo Layout

```
apps/
  engine/          # NestJS backend (API, incidents, policies, BullMQ)
  dashboard/       # Angular application
libs/
  sdk/             # NestJS-installable TypeScript SDK
  core/            # Shared types, telemetry contracts, DTOs
  ui/              # Shared Angular UI library (optional)
tools/
  docker-compose.yml
  scripts/
```

---

## 11. Things We Never Ever Miss (Hard Constraints)

1. **Never embed Engine logic in the SDK.** No incident correlation, no policy storage, no workflow orchestration in the SDK. The SDK is a thin agent.
2. **Never let the SDK make system-wide recovery decisions.** Local ops only, gated by policy fetched from the Engine.
3. **Never let the Dashboard call SDKs directly.** All Dashboard interaction goes through the Engine API.
4. **Handle SDK death gracefully.** The Engine must treat "missing heartbeat" as an incident signal, not a blocker. It must never block waiting for an unreachable SDK.
5. **Avoid tight version coupling.** Version the telemetry contract so old SDKs can talk to new Engines (and vice versa) within a supported window.
6. **Keep recovery jobs idempotent.** BullMQ jobs may retry after a worker crash; they must be safe to run multiple times.
7. **Human-in-the-loop for AI actions.** LLM produces recommendations only; humans approve execution.
8. **Keep v1 observability minimal.** Ship the core loop (telemetry → incidents → recovery → dashboard) before adding Tempo/Loki/Grafana.
9. **Engine operates independently.** The central Engine must not depend on any single monitored API's SDK being alive.
10. **Document stack deviations.** Any change to this architecture file must be reviewed and recorded here first.
