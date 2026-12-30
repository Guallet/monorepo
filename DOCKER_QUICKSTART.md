# Quick Start with Docker

This is a quick reference guide for deploying Guallet with Docker. For detailed information, see [DOCKER.md](./DOCKER.md).

## Prerequisites

- Docker Engine 20.10+
- Docker Compose V2.0+

## Quick Deploy

```bash
# 1. Copy environment files
cp database.env.sample database.env
cp api.env.sample api.env
cp webapp.env.sample webapp.env

# 2. Edit the files and configure:
#    - webapp.env: VITE_API_URL, the API's public URL
#    - api.env: BETTER_AUTH_SECRET and DATABASE_CREDENTIALS_ENCRYPTION_KEY,
#      each generated with `openssl rand -base64 32`; BETTER_AUTH_BASE_URL, the
#      API's public URL; and WEBAPP_URL, the webapp's public URL
#    - database.env: Change default passwords (optional for dev)

# 3. Start all services
docker compose --env-file webapp.env up -d

# 4. Access the application
# - Webapp: http://localhost:3000
# - API: http://localhost:5000
# - pgAdmin: http://localhost:5050
```

Optional MCP server for AI clients: set `MCP_RESOURCE_URL`,
`MCP_INTERNAL_API_KEY` and `WEBAPP_URL` in `api.env`, run
`cp mcp.env.sample mcp.env` with the same values, then
`docker compose --env-file webapp.env --profile mcp up -d`. It listens on port 5100; see
[DOCKER.md](./DOCKER.md#optional-mcp-server).

Configure banking provider credentials in the signed-in user's settings.

## Default Credentials

### Database (reachable from this machine only)

- Username: `guallet`
- Password: `guallet_password`
- Database: `guallet`

### Redis (reachable from this machine only)

- Password: `guallet_redis_password`

### pgAdmin (GUI)

- URL: http://localhost:5050
- Email: `admin@guallet.io`
- Password: `admin`

**⚠️ IMPORTANT**: Change all default passwords in production!

## Common Commands

```bash
# View logs
docker compose logs -f

# Restart services
docker compose restart

# Stop all services
docker compose down

# Remove all data (including database)
docker compose down -v

# Rebuild after code changes
docker compose --env-file webapp.env up -d --build
```

## Accessing the Database

Only the machine that runs Docker can connect to PostgreSQL. To access it:

1. **Via pgAdmin** (Recommended):
   - Go to http://localhost:5050
   - Add server with host: `postgres`, port: `5432`

2. **Via Docker exec**:

   ```bash
   docker exec -it guallet-postgres psql -U guallet -d guallet
   ```

3. **Via database client**: On the same machine, connect to `127.0.0.1:5432`.

## Troubleshooting

### Ports Already in Use

If you get port conflicts, you can change the port mappings in `docker-compose.yml`:

```yaml
ports:
  - '3001:8080' # webapp: change the host port (left side)
  - '5001:5000' # API
  - '127.0.0.1:5051:80' # pgAdmin
```

### Services Not Starting

Check service health:

```bash
docker compose ps
docker compose logs <service-name>
```

### Database Connection Issues

The API connects to the database using the hostname `postgres` (not `localhost`). This is automatically handled by Docker networking.

## Architecture

```
Internet
   │
   ├─→ Port 3000 → Webapp (Nginx)
   │                  │
   └─→ Port 5000 → API (NestJS)
                      │
         ┌────────────┼────────────┐
         │            │            │
         ↓            ↓            ↓
    PostgreSQL      Redis      pgAdmin
    (internal)   (internal)  (port 5050)
```

## Next Steps

- Set up Nordigen for bank integrations
- Configure email notifications (optional)
- Review security settings in DOCKER.md

For more information, see the comprehensive guide in [DOCKER.md](./DOCKER.md).
