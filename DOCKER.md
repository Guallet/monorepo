# Docker Deployment Guide

This guide explains how to deploy the Guallet application using Docker and Docker Compose.

## Overview

The Docker setup includes the following services:

- **PostgreSQL**: Database for storing application data (reachable from this machine only)
- **Redis**: Message queue for background jobs (reachable from this machine only)
- **pgAdmin**: Web-based GUI for database management (port 5050, from this machine only)
- **API**: NestJS backend API (accessible on port 5000)
- **Webapp**: React frontend application (accessible on port 3000)
- **MCP server** (optional, `mcp` profile): read-only Model Context Protocol server for AI clients (accessible on port 5100)

## Prerequisites

- Docker Engine 20.10 or higher
- Docker Compose V2.0 or higher
- At least 2GB of free disk space

## Quick Start

1. **Clone the repository**

   ```bash
   git clone https://github.com/Guallet/monorepo.git
   cd monorepo
   ```

2. **Create environment files**

   ```bash
   cp database.env.sample database.env
   cp api.env.sample api.env
   cp webapp.env.sample webapp.env
   ```

3. **Configure environment variables**

   Edit the files and fill in the required values:

   **`webapp.env`**:
   - `VITE_API_URL`: the API's public URL. It's built into the webapp, so
     rebuild the image after you change it

   **`api.env`**:
   - `BETTER_AUTH_SECRET` and `DATABASE_CREDENTIALS_ENCRYPTION_KEY`: generate
     each one with `openssl rand -base64 32`
   - `WEBAPP_URL`: the webapp's public URL, used for links in emails. Emails
     leave those links out while it is a `localhost` URL and the API's isn't

   **`database.env`**:
   - Database and Redis credentials. `DATABASE_PASSWORD` must be the same as
     `POSTGRES_PASSWORD`, and `REDISCLI_AUTH` the same as `REDIS_PASSWORD`

4. **Start the application**

   ```bash
   docker compose --env-file webapp.env up -d
   ```

   or the shortcut

   ```bash
   pnpm docker:compose:up
   ```

   Compose needs `--env-file webapp.env` to build the webapp: without it, the
   build stops because `VITE_API_URL` is not set. With that option Compose no
   longer reads a `.env` file in this folder, so export any other variable for
   Compose itself, such as `GUALLET_AUTH_ISSUER`, in your shell.

5. **Access the application**
   - **Webapp**: http://localhost:3000
   - **API**: http://localhost:5000
   - **pgAdmin**: http://localhost:5050 (Email: admin@guallet.io, Password: admin)

### Optional: MCP server

The MCP server lets AI clients read a user's data after the user signs in and
consents in the webapp. It is off by default.

1. In `api.env`, set `MCP_RESOURCE_URL` (for example
   `http://localhost:5100/mcp`), `MCP_INTERNAL_API_KEY` (generate with
   `openssl rand -base64 32`) and `WEBAPP_URL` (for example
   `http://localhost:3000`).
2. Create `mcp.env` with the same resource URL and key:

   ```bash
   cp mcp.env.sample mcp.env
   ```

3. Start Compose with the `mcp` profile:

   ```bash
   docker compose --env-file webapp.env --profile mcp up -d
   ```

Compose points the MCP server at the API over the internal network and sets
`GUALLET_AUTH_ISSUER` to `http://localhost:5000/auth`. When the API is served
at another public URL, export `GUALLET_AUTH_ISSUER` as that URL plus `/auth`
before starting. Setting it in `.env` or `mcp.env` has no effect: the first
isn't read with `--env-file`, and Compose overrides the second.

AI clients connect to `http://localhost:5100/mcp`. See
[docs/mcp-server.md](./docs/mcp-server.md) for the design.

## Configuration

### Database Configuration

The PostgreSQL database is configured with environment variables in `database.env` that can be customized:

- **Host**: `postgres` (internal Docker network)
- **Port**: `5432` (published on `127.0.0.1` only)
- **Database**: `${POSTGRES_DB:-guallet}`
- **Username**: `${POSTGRES_USER:-guallet}`
- **Password**: `${POSTGRES_PASSWORD:-guallet_password}`

**⚠️ Security Note**: Only the machine that runs Docker and the other containers can connect to the database, Redis and pgAdmin. Other machines on the network cannot.

**⚠️ Production Security**: The default passwords shown above are for development only. For production deployments, you MUST change these passwords in your `database.env` file.

### Redis Configuration

Redis is used for background job processing with BullMQ. Configuration is in `database.env`:

- **Host**: `redis` (internal Docker network)
- **Port**: `6379` (published on `127.0.0.1` only)
- **Password**: `${REDIS_PASSWORD:-guallet_redis_password}`

**⚠️ Production Security**: Change the Redis password in your `database.env` file for production deployments.

### pgAdmin - Database Management

To connect to the database from pgAdmin:

1. Open http://localhost:5050
2. Login with the credentials from your `database.env` file (default: `admin@guallet.io` / `admin`)
3. Add a new server:
   - **General** tab:
     - Name: `Guallet Database`
   - **Connection** tab:
     - Host: `postgres`
     - Port: `5432`
     - Username: Value from `POSTGRES_USER` (default: `guallet`)
     - Password: Value from `POSTGRES_PASSWORD` (default: `guallet_password`)
     - Database: Value from `POSTGRES_DB` (default: `guallet`)

### Environment Variables

Set these in `database.env`, `api.env` and `webapp.env`:

#### Required Variables

- `POSTGRES_USER`: PostgreSQL username (default: `guallet`)
- `POSTGRES_PASSWORD`: PostgreSQL password (default: `guallet_password`)
- `POSTGRES_DB`: PostgreSQL database name (default: `guallet`)
- `REDIS_PASSWORD`: Redis password (default: `guallet_redis_password`)
- `PGADMIN_DEFAULT_EMAIL`: pgAdmin login email (default: `admin@guallet.io`)
- `PGADMIN_DEFAULT_PASSWORD`: pgAdmin login password (default: `admin`)

Banking provider credentials are configured per user in Guallet settings and
are not required as server environment variables.

#### Optional Variables

- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE`: The SMTP server for emails
- `EMAIL_FROM`: Email sender address
- `VITE_SENTRY_ENABLED`: Enable Sentry error tracking (true/false)
- `VITE_SENTRY_DSN`: Sentry DSN. Errors show minified code, because the image
  has no source maps
- `SENTRY_DSN` (in `api.env`): Sentry DSN of the API's error reports
- `SENTRY_TRACES_SAMPLE_RATE` (in `api.env`): Share of requests to trace, from 0 to 1

## Docker Commands

You can also use the npm scripts defined in `package.json`:

### Start all services

```bash
pnpm docker:compose:up
# Or with Docker Compose directly
docker compose --env-file webapp.env up -d
```

### Start and rebuild all services

```bash
pnpm docker:compose:up:build
# Or with Docker Compose directly
docker compose --env-file webapp.env up -d --build
```

### Stop all services

```bash
pnpm docker:compose:down
# Or with Docker Compose directly
docker compose down
```

### View logs

```bash
# All services
docker compose logs -f

# Specific service
docker compose logs -f api
docker compose logs -f webapp
docker compose logs -f mcp   # when started with --profile mcp
```

### Restart a service

```bash
docker compose restart api
docker compose restart webapp
```

### Rebuild a service

```bash
docker compose --env-file webapp.env build api
docker compose --env-file webapp.env build webapp
```

### Remove all data (including database)

```bash
docker compose down -v
```

## Production Deployment

For production deployment, consider the following:

1. **Change default passwords**: Update all default passwords in `database.env`
2. **Use secrets management**: Store sensitive data using Docker secrets or external secret managers
3. **Enable SSL/TLS**: Use a reverse proxy like Nginx or Traefik with SSL certificates
4. **Backup database**: Set up regular database backups
5. **Monitor resources**: Use monitoring tools to track CPU, memory, and disk usage
6. **Update regularly**: Keep Docker images and dependencies up to date

## Troubleshooting

### Database connection issues

If the API cannot connect to the database:

1. Check if PostgreSQL is healthy:

   ```bash
   docker compose ps postgres
   ```

2. View PostgreSQL logs:

   ```bash
   docker compose logs postgres
   ```

3. Verify that `DATABASE_PASSWORD` and `POSTGRES_PASSWORD` match in `database.env`

### Port conflicts

If you get port binding errors:

1. Check which services are using the ports:

   ```bash
   # On Linux/Mac
   lsof -i :3000
   lsof -i :5000
   lsof -i :5050

   # On Windows
   netstat -ano | findstr :3000
   netstat -ano | findstr :5000
   netstat -ano | findstr :5050
   ```

2. Either stop the conflicting service or change the port mapping in `docker-compose.yml`

### Build failures

If the build fails:

1. Clean Docker build cache:

   ```bash
   docker compose --env-file webapp.env build --no-cache
   ```

2. Ensure you have enough disk space:

   ```bash
   docker system df
   ```

3. Prune unused Docker resources:
   ```bash
   docker system prune -a
   ```

## Architecture

```
┌─────────────────────────────────────────────────┐
│                   Internet                      │
└───────────────────┬─────────────────────────────┘
                    │
        ┌───────────┴───────────┐
        │                       │
        ▼                       ▼
    Port 3000               Port 5000            Port 5100 (optional)
   ┌─────────┐            ┌─────────┐            ┌─────────┐
   │ Webapp  │───────────▶│   API   │◀───────────│   MCP   │
   │ (Nginx) │            │ (NestJS)│            │ server  │
   └─────────┘            └────┬────┘            └─────────┘
                               │
              ┌────────────────┼────────────────┐
              │                │                │
              ▼                ▼                ▼
       ┌──────────┐     ┌──────────┐    ┌─────────┐
       │PostgreSQL│     │  Redis   │    │pgAdmin  │
       │(internal)│     │(internal)│    │Port 5050│
       └──────────┘     └──────────┘    └─────────┘

              └──────────────────────────┘
                   guallet-network
                  (Internal Bridge)
```

## Support

For issues and questions:

- GitHub Issues: https://github.com/Guallet/monorepo/issues
- Documentation: Check the main README.md

## License

This project is licensed under Apache-2.0 - see the LICENSE file for details.

## User-provided transaction classification

A user can configure a Jev-compatible `/v1/systemone` service in Settings →
Transaction classification. Enter its base URL ending in `/v1`. No model is
bundled in the default compose deployment. Results require manual review.

Public endpoints require HTTPS by default. For an administrator-approved private
service, set `DECISION_PRIVATE_TARGETS=decision-service:8017`; this is an exact
hostname and port, not a wildcard. Set `DECISION_ALLOW_HTTP=true` only if the
approved service needs HTTP. HTTP is then allowed only to listed private targets
that resolve to private addresses; requests and credentials travel unencrypted on
that network. Every other address still requires HTTPS. Optionally restrict all
requests with
`DECISION_ALLOWED_HOSTS=decision-service`. The destination must be reachable from
the API container. Private access never permits metadata or configured Guallet
API/database/Redis addresses; use a separate container/IP for the decision service.

`DECISION_REQUEST_TIMEOUT_MS` defaults to 8000, `DECISION_MAX_QUESTIONS` to 24,
and `DECISION_REQUESTS_PER_MINUTE` to 60 per connection across workers. Redis
outages retain work in PostgreSQL for later delivery. Each user has at most one
outstanding queue delivery; failures pause only the affected connection's work.
The dispatcher runs every five seconds. Pending work can be inspected in
`classification_work`; status endpoints expose only the requesting user's runs.
