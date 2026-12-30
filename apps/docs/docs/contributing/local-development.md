---
title: Local development
description: Run the API, webapp, mobile app and docs from source.
---

## What you need

- Node.js 24.20 or a later 24.x
- pnpm 12.4.1
- Docker, for PostgreSQL and Redis, or your own copies of them

## Set up

1. Get the code and its dependencies:

   ```bash
   git clone https://github.com/Guallet/monorepo.git
   cd monorepo
   pnpm install
   ```

2. Create the settings files. The first three are for Docker Compose:

   ```bash
   cp database.env.sample database.env
   cp api.env.sample api.env
   cp webapp.env.sample webapp.env

   cp api.env.sample apps/api/.env
   cp webapp.env.sample apps/webapp/.env
   ```

3. In `database.env`, set `POSTGRES_PASSWORD`, `REDIS_PASSWORD` and
   `REDISCLI_AUTH`.

4. In `apps/api/.env`, replace the two secrets with the output of
   `openssl rand -base64 32`, and add the database and Redis values. The sample
   doesn't have these:

   ```ini title="apps/api/.env"
   DATABASE_HOST=localhost
   DATABASE_USERNAME=guallet
   DATABASE_PASSWORD="same as POSTGRES_PASSWORD"
   DATABASE_NAME=guallet
   REDIS_HOST=localhost
   REDIS_PASSWORD="same as in database.env"
   ```

5. Start PostgreSQL and Redis:

   ```bash
   docker compose --env-file database.env up -d postgres redis
   ```

6. Start the API and the webapp, each in its own terminal:

   ```bash
   pnpm --filter api dev
   pnpm --filter webapp dev
   ```

The API creates the database tables when it starts. Open http://localhost:3000
and register a user. Use a password: codes and links need
[email](../self-hosting/configuration.md#email).

## Addresses

| What          | Address                    |
| ------------- | -------------------------- |
| Webapp        | http://localhost:3000      |
| Docs          | http://localhost:3001      |
| API           | http://localhost:5000      |
| API reference | http://localhost:5000/docs |
| MCP server    | http://localhost:5100/mcp  |

## Other apps

**Docs:** `pnpm --filter docs dev`

**MCP server:** follow its
[README](https://github.com/Guallet/monorepo/blob/develop/apps/mcp/README.md).

**Mobile:** create `apps/mobile/.env` with the API's address, then start it:

```bash
pnpm --filter mobile start      # Metro
pnpm --filter mobile android    # build and open on Android
pnpm --filter mobile ios        # build and open on iOS
```

A phone can't reach `localhost` on your computer. Set `EXPO_PUBLIC_API_URL` to
your computer's address on the network.

## Everyday commands

| Command                         | What it does                        |
| ------------------------------- | ----------------------------------- |
| `pnpm dev`                      | Starts every app                    |
| `pnpm build`                    | Builds everything                   |
| `pnpm lint`                     | Lints everything. Warnings fail     |
| `pnpm typecheck`                | Checks the types of everything      |
| `pnpm format`                   | Formats the files                   |
| `pnpm --filter <name> <script>` | Runs a script of one app or package |

## Database migrations

After you change an entity, generate a migration and review it:

```bash
pnpm --filter api db:migrations:generate src/database/migrations/AddSomething
```

It compares the entities with your local database, so run the API once before, to
bring that up to date. The next start of the API applies the new migration.
