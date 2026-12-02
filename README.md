# Bilet Self-Maintenance

Monorepo for the Self-Maintenance ecosystem.

## Products

| Product | Location | Role |
|---------|----------|------|
| Maintenance API (Engine) | `apps/maintenance-api` | Central backend: incidents, policies, recovery orchestration |
| Maintenance Worker | `apps/maintenance-worker` | BullMQ processors and schedulers for background jobs |
| Maintenance Dashboard | `apps/maintenance-dashboard` | Angular management UI |
| Self-Maintenance SDK | `packages/nestjs-sdk` | TypeScript library installed in monitored NestJS apps |

## Package Boundaries

| Package | Responsibility |
|---------|---------------|
| `@bilet/core` | Shared domain types and interfaces |
| `@bilet/contracts` | SDK-to-engine event and API contracts |
| `@bilet/nestjs-sdk` | NestJS integration module |
| `@bilet/instrumentation` | OpenTelemetry setup |
| `@bilet/telemetry` | Collection and transmission |
| `@bilet/monitoring` | Health checks and thresholds |
| `@bilet/incident-engine` | Incident creation and grouping |
| `@bilet/diagnostic-engine` | Root-cause investigation |
| `@bilet/intelligence-engine` | AI reasoning and recommendations |
| `@bilet/recovery-engine` | Controlled action execution |
| `@bilet/database-integrations` | PostgreSQL and other database monitoring |
| `@bilet/queue-integrations` | BullMQ and RabbitMQ monitoring |
| `@bilet/security` | Authentication, authorization, action permissions |
| `@bilet/shared` | Shared utilities |

## Core Architectural Decision

**Do not put the entire maintenance engine inside the SDK.** The SDK is a thin local agent. The central Engine is the source of truth for incident state and recovery decisions. See `docs/architecture/` and `ARCHITECTURE.md`.

## Getting Started

```bash
pnpm install
nx run maintenance-api:start
nx run maintenance-dashboard:start
```

## Commands

| Command | Description |
|---------|-------------|
| `pnpm start` | Start the Maintenance API |
| `pnpm build` | Build all projects |
| `pnpm test` | Run all tests |
| `pnpm lint` | Lint all projects |
| `nx dep-graph` | Visualize dependency graph |
