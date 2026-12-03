# Bilet Self-Maintenance - Deployment Runbook

This document covers deploying the Self-Maintenance ecosystem to production,
performing the beta release validation, and integrating with customer APIs.

## Deployment Architecture

```
Internet
    |
[nginx]  (TLS termination, rate limiting, routing)
    |
+------+------+
|            |
[API]    [Dashboard]
|            |
+------+------+
|            |
[PostgreSQL]  [Redis]
|            |
[OTel Collector]
|            |
+------+------+
|            |
[Tempo]  [Prometheus]  [Loki]
```

Network segmentation:
- `bilet-frontend`: Nginx, API, Dashboard (public-facing)
- `bilet-backend`: PostgreSQL, Redis, OTel, Tempo, Prometheus, Loki, Worker (internal only)

## Prerequisites

- Docker and Docker Compose v2 installed
- Domain name with DNS pointing to the server
- SSL certificates (Let's Encrypt or your CA)
- At least 4GB RAM, 2 CPU cores, 50GB disk
- PostgreSQL and Redis must NOT be exposed publicly

## Step 1: Prepare the Server

```bash
# Clone the repository
git clone <your-repo-url>
cd bilet-self-maintenance/bilet-self-maintenance

# Create production environment file
cp infrastructure/production/.env.production.example infrastructure/production/.env.production

# Edit with your values (REQUIRED)
nano infrastructure/production/.env.production
```

### Required Environment Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `POSTGRES_PASSWORD` | PostgreSQL password (16+ chars) | `K8sP@ssw0rd!SecureDb` |
| `REDIS_PASSWORD` | Redis password (16+ chars) | `R3disP@ssw0rd!Secure` |
| `GRAFANA_ADMIN_PASSWORD` | Grafana admin password | `Gr@fanaAdmin!2024` |
| `JWT_SECRET` | JWT signing secret (32+ chars) | `xK9mP2vL8nQ4wR6tY1uI3oP5aS7dF9` |
| `AI_API_KEY` | OpenAI/Anthropic API key (if not using Ollama) | `sk-...` |

### SSL Certificates

Place your SSL certificates in `infrastructure/production/certs/`:

```bash
mkdir -p infrastructure/production/certs
# Place fullchain.pem and privkey.pem in this directory
# Or use Let's Encrypt:
certbot certonly --standalone -d api.yourdomain.com -d dashboard.yourdomain.com
cp /etc/letsencrypt/live/api.yourdomain.com/fullchain.pem infrastructure/production/certs/
cp /etc/letsencrypt/live/api.yourdomain.com/privkey.pem infrastructure/production/certs/
```

## Step 2: Deploy the Infrastructure

```bash
cd infrastructure/production

# Build and start all services
docker compose up -d --build

# Verify all services are running
docker compose ps
```

Expected output:

```
NAME                          STATUS          PORTS
bilet-nginx                   Up              0.0.0.0:80->80/tcp, 443->443/tcp
bilet-maintenance-api         Up              3000->3000/tcp
bilet-maintenance-dashboard   Up              8080->80/tcp
bilet-maintenance-worker      Up
bilet-postgres                Up              5432->5432/tcp
bilet-redis                   Up              6379->6379/tcp
bilet-otel-collector          Up              4317->4317/tcp, 4318->4318/tcp
bilet-prometheus              Up              9090->9090/tcp
bilet-loki                    Up              3100->3100/tcp
bilet-tempo                   Up              3200->3200/tcp
bilet-grafana                 Up              3000->3000/tcp
```

## Step 3: Verify the Deployment

```bash
# Check API health
curl https://api.yourdomain.com/api/applications

# Check Dashboard
curl -I https://dashboard.yourdomain.com/

# Check all container logs for errors
docker compose logs --tail=50

# Verify database connectivity
docker compose exec postgres pg_isready -U maintenance -d maintenance

# Verify Redis connectivity
docker compose exec redis redis-cli -a ${REDIS_PASSWORD} ping
```

## Step 4: Beta Release Validation

Follow the beta release checklist below before integrating with production APIs.

---

# Beta Release Checklist

## Phase 1: Deploy Central Maintenance Service

- [ ] All containers started successfully
- [ ] API responds to health checks
- [ ] Dashboard loads in browser
- [ ] PostgreSQL and Redis are healthy
- [ ] OTel Collector is receiving traces (if SDKs are sending)
- [ ] Grafana is accessible with datasources configured

## Phase 2: Register Test Application

- [ ] Register a test application via the Dashboard or API
- [ ] API key generated and copied
- [ ] SDK endpoint URL noted (`https://api.yourdomain.com/api`)
- [ ] Application appears in the Dashboard applications list

```bash
# Example: Register an application via API
curl -X POST https://api.yourdomain.com/api/applications \
  -H "Content-Type: application/json" \
  -d '{
    "name": "test-api",
    "description": "Beta test application",
    "environment": "staging",
    "metadata": {"team": "platform", "tier": "beta"}
  }'
```

## Phase 3: Install SDK in Test API

- [ ] SDK installed in test application (`npm install @bilet/nestjs-sdk`)
- [ ] SDK configured with `forRoot()` using the API key and endpoint
- [ ] SDK HTTP interceptor and exception filter added to the app
- [ ] Test application restarted successfully

```typescript
// Example SDK configuration in customer API
import { SelfMaintainSdkModule } from '@bilet/nestjs-sdk';

@Module({
  imports: [
    SelfMaintainSdkModule.forRoot({
      applicationId: 'test-api',
      applicationName: 'Test API',
      environment: 'staging',
      version: '1.0.0',
      instanceId: 'instance-01',
      endpoint: 'https://api.yourdomain.com/api',
      batchIntervalMs: 5000,
      maxBatchSize: 20,
      maxBufferSize: 500,
    }),
  ],
})
export class AppModule {}
```

## Phase 4: Generate Test Errors

- [ ] Call `GET /error` endpoint to trigger an HTTP 500
- [ ] Call `GET /slow` endpoint to test performance monitoring
- [ ] Call `GET /database` endpoint to test DB monitoring
- [ ] Verify errors appear in the Incident Center within 30 seconds

## Phase 5: Verify Monitoring

- [ ] Application health status shown in Dashboard
- [ ] Error rate metrics collected
- [ ] Response time metrics collected
- [ ] Health status transitions (healthy → degraded → unhealthy)
- [ ] Heartbeat received from SDK

## Phase 6: Verify Incident Creation

- [ ] Incident created automatically when errors detected
- [ ] Incident severity assigned correctly (low/medium/high/critical)
- [ ] Incident fingerprint groups related errors
- [ ] Timeline events recorded (signal detected, status changes)
- [ ] Incident can be viewed in Incident Center

## Phase 7: Test AI Diagnosis

- [ ] AI diagnosis triggered for an incident
- [ ] Root cause identified with confidence score
- [ ] Evidence collected from metrics and traces
- [ ] Recommendations provided
- [ ] Human review flagged for critical incidents

```bash
# Trigger AI diagnosis
curl -X POST https://api.yourdomain.com/api/intelligence/diagnose/INC-001 \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json"
```

## Phase 8: Test Approval-Based Recovery

- [ ] Recovery action proposed (e.g., restart_worker)
- [ ] Approval request created
- [ ****] Approval required for high-risk actions
- [ ****] Action executed after approval
- [ ****] Execution result recorded
- [ ****] Incident resolved after successful recovery

```bash
# Approve a recovery action
curl -X POST https://api.yourdomain.com/api/recovery/exec-123/approve \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"approverId": "admin-1", "comment": "Approved for beta test"}'
```

## Phase 9: Verify Audit Records

- [ ] All actions logged in audit trail
- [ ] Approval decisions recorded with actor and timestamp
- [ ] Recovery executions logged with pre/post health snapshots
- [ ] AI diagnoses stored with confidence and recommendations
- [ ] Audit logs can be queried and filtered

## Phase 10: Repeat with Non-Critical Application

- [ ] Second application registered (e.g., "Rupa" or similar)
- [ ] SDK installed and configured
- [ ] Telemetry flowing from both applications
- [ ] Tenant isolation verified (App A cannot see App B's data)
- [ ] Both applications visible in Dashboard

---

# Production Integration Criteria

Only proceed to production integration after ALL beta checklist items pass:

- [ ] All 10 beta steps completed successfully
- [ ] No data loss during SDK restarts
- [ ] No false positive incidents
- [ ] Recovery actions execute reliably
- [ ] Audit trail complete and tamper-evident
- [ ] Performance acceptable under load (tested with 10+ concurrent APIs)
- [ ] Backup and restore tested
- [ ] Security review completed
- [ ] Runbook tested by a second engineer

## Ongoing Operations

### Regular Maintenance Tasks

| Task | Frequency | Command |
|------|-----------|---------|
| Database backup | Daily | `docker compose exec postgres pg_dump` |
| Log rotation | Weekly | `docker compose logs --tail=1000 > logs/weekly.log` |
| Certificate renewal | Every 90 days | `certbot renew` |
| Dependency update | Monthly | `pnpm update` |
| Security audit | Quarterly | Review dependencies and configs |

### Monitoring the Maintenance System

Monitor these key metrics:
- API response time (P95 < 200ms)
- Telemetry ingestion rate (events/sec)
- Incident resolution time (MTTR)
- Recovery success rate
- AI diagnosis accuracy

### Scaling

For production with many customer APIs:

1. **Scale the API**: Run multiple `maintenance-api` replicas behind a load balancer
2. **Scale Redis**: Use Redis Cluster for high throughput
3. **Scale PostgreSQL**: Use managed PostgreSQL with read replicas
4. **External observability**: Send traces to managed Tempo, metrics to managed Prometheus
5. **External AI**: Use OpenAI/Anthropic instead of local Ollama for higher throughput

## Troubleshooting

| Issue | Likely Cause | Solution |
|-------|-------------|----------|
| API returns 502 | Maintenance API not running | Check `docker compose logs maintenance-api` |
| Dashboard not loading | Nginx misconfiguration | Check Nginx error logs |
| SDK telemetry not received | Wrong endpoint URL | Verify SDK endpoint config |
| Incidents not created | Telemetry not reaching Engine | Check OTel Collector and API logs |
| Recovery actions not executing | Worker not connected to Redis | Check `docker compose logs maintenance-worker` |
| AI diagnosis failing | LLM endpoint unreachable | Check `AI_ENDPOINT` and network |

## Rollback Procedure

```bash
# Stop current deployment
docker compose down

# Restore from backup (if needed)
docker compose exec postgres pg_restore -U maintenance -d maintenance < backup.sql

# Redeploy previous version
git checkout <previous-tag>
docker compose up -d --build
```
