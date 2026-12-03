# Bilet Self-Maintenance — Secrets Management

This document covers how to handle secrets, credentials, and sensitive configuration
for all components of the Self-Maintenance ecosystem.

## Core Principles

1. **Never commit real credentials to version control**
   - All `.env` files containing real values must be in `.gitignore`
   - Only `.env.example` files (with placeholder values) are committed

2. **Use environment variables, not hardcoded values**
   - Never hardcode passwords, API keys, or secrets in source code
   - All configuration comes from environment variables

3. **Use a secrets manager in production**
   - Never store secrets in plaintext `.env` files in production
   - Use a dedicated secrets management service

4. **Rotate credentials regularly**
   - API keys, database passwords, and encryption keys should be rotated
   - Have a rollback plan for rotation failures

## Environment Files by Component

| Component | File | Location |
|-----------|------|----------|
| Central API | `.env` | `bilet-self-maintenance/` |
| Maintenance Worker | `.env` | `apps/maintenance-worker/` |
| SDK (customer API) | `.env` | Customer application root |

## Secret Management Options

### Option 1: HashiCorp Vault (Recommended for Production)

Store all secrets in Vault and inject them at runtime:

```bash
# Example: Fetch secrets from Vault and inject into Docker Compose
vault kv get -format=json secret/bilet/maintenance-api | \
  jq -r '.data.data | to_entries | .[] | "\(.key)=\(.value)"' > .env
docker compose --env-file .env up -d
```

Vault secrets to store:
- `POSTGRES_PASSWORD`
- `REDIS_PASSWORD`
- `JWT_SECRET`
- `ENCRYPTION_KEY`
- `AI_API_KEY` (if using OpenAI/Anthropic)
- `GRAFANA_ADMIN_PASSWORD`

### Option 2: Cloud Provider Secrets Manager

| Provider | Service | Example |
|----------|---------|---------|
| AWS | Secrets Manager | `aws secretsmanager get-secret-value` |
| GCP | Secret Manager | `gcloud secrets versions access` |
| Azure | Key Vault | `az keyvault secret show` |

### Option 3: `.env` Files (Development Only)

For local development only, use `.env` files:
- Never commit `.env` to git
- Share `.env.example` with placeholder values
- Each developer creates their own `.env`

## Secret Rotation

### API Keys
1. Generate a new API key via the Maintenance Engine
2. Update the SDK's `.env` with the new key
3. Deploy the updated SDK to customer APIs
4. Revoke the old key via the Engine API

```bash
# Revoke an API key
curl -X DELETE https://api.yourdomain.com/api/v1/applications/:id/apikeys/:keyId \
  -H "Authorization: Bearer <admin-token>"
```

### Database Passwords
1. Rotate the PostgreSQL password
2. Update `DATABASE_URL` in `.env`
3. Restart the Maintenance API and Worker
4. Verify connectivity

### Encryption Keys
1. Generate a new encryption key
2. Re-encrypt all encrypted data with the new key
3. Update `ENCRYPTION_KEY` in `.env`
4. Restart all services

## Secret Injection Methods

### Docker Compose
```bash
# Method 1: env_file
docker compose --env-file .env.production up -d

# Method 2: Individual secrets
docker compose run -e DATABASE_URL="$DB_URL" maintenance-api

# Method 3: Docker secrets (swarm mode)
docker secret create postgres_password ./postgres_password.txt
```

### Kubernetes
```yaml
apiVersion: v1
kind: Secret
metadata:
  name: bilet-secrets
type: Opaque
data:
  POSTGRES_PASSWORD: <base64-encoded>
  JWT_SECRET: <base64-encoded>
```

```yaml
# Reference in deployment
env:
  - name: POSTGRES_PASSWORD
    valueFrom:
      secretKeyRef:
        name: bilet-secrets
        key: POSTGRES_PASSWORD
```

## Secrets Audit Checklist

- [ ] No real credentials in `.gitignore`d files committed to git
- [ ] All `.env` files use placeholder values in `.env.example`
- [ ] Production uses a secrets manager (Vault, cloud provider, etc.)
- [ ] API keys are rotated at least quarterly
- [ ] Database passwords are rotated at least annually
- [ ] Encryption keys are backed up securely
- [ ] Access to secrets is logged and audited
- [ ] Former employees' access is revoked immediately

## Incident Response

If a secret is compromised:

1. **Immediately revoke** the compromised key/password
2. **Generate a new** key/password
3. **Update** all affected `.env` files or secrets manager entries
4. **Restart** affected services
5. **Audit logs** to determine what was accessed
6. **Document** the incident and lessons learned

## .gitignore Entries

Ensure these patterns are in `.gitignore`:

```gitignore
# Environment files with real values
.env
.env.production
.env.local
*.env

# Secret files
*.key
*.pem
*.secret
secrets/
vault/

# IDE and OS files
.idea/
.vscode/
.DS_Store
```
