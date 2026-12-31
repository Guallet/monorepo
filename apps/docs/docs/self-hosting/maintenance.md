---
title: Maintenance
description: Back up, restore, upgrade and look after a Guallet server.
---

The commands assume `COMPOSE_ENV_FILES` is
[set in your shell](docker.md#everyday-commands).

## Back up

Two things matter: the PostgreSQL database, and your settings files, because they
hold the encryption key. Keep them in different places.

```bash
docker compose exec -T postgres \
  sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' > guallet.dump.new \
  && mv guallet.dump.new guallet.dump
```

The last line keeps your previous backup if the new one fails.

Redis holds queues, rate limits and temporary data. It doesn't need a backup.

## Restore

First stop the API and restore into a new, empty database. If this fails, your
current data is untouched: run `docker compose start api` to go back to it.

```bash
docker compose stop api
docker compose exec -T postgres sh -ec '
  dropdb -U "$POSTGRES_USER" --if-exists guallet_restore
  createdb -U "$POSTGRES_USER" guallet_restore
  pg_restore -U "$POSTGRES_USER" -d guallet_restore --exit-on-error
' < guallet.dump
```

If it worked, replace the current database with the restored one. **This deletes
the current data.**

```bash
docker compose exec -T postgres sh -ec '
  dropdb -U "$POSTGRES_USER" --force "$POSTGRES_DB"
  psql -U "$POSTGRES_USER" -d postgres \
    -c "ALTER DATABASE guallet_restore RENAME TO \"$POSTGRES_DB\""
'
docker compose start api
```

Use the same `DATABASE_CREDENTIALS_ENCRYPTION_KEY` as before, or the saved bank
and AI credentials can't be read.

## Upgrade

1. Back up.
2. Get the new code and rebuild:

   ```bash
   git pull
   docker compose up -d --build
   ```

   If you use the [MCP server](mcp-server.md), add its profile, or it stays on
   the old version: `docker compose --profile mcp up -d --build`. On a public
   server, export `GUALLET_AUTH_ISSUER` first.

3. Follow the log until the API runs: `docker compose logs -f api`.

The API updates the database schema when it starts, and old code may not work with
a newer schema. To go back to an older version, [restore](#restore) the backup
from before the upgrade, but don't start the API at the end. Check out the old
version instead, and build and start it as in step 2.

Compare your files with the `.env.sample` files after an upgrade, in case there
are new settings. If `ENVIRONMENT=production` and the database isn't the one from
Compose, set up [Database TLS](configuration.md#database-tls) before you upgrade:
the API doesn't start if it can't verify the database.

## Health

`GET /health` on the API answers `200` when PostgreSQL and Redis work. It also
checks that the API can reach the internet, so on a machine without internet
access it reports an error.

## Scheduled work

These run inside the API, in the time zone of its container. That is UTC unless
you change it.

| When       | What                                                                       |
| ---------- | -------------------------------------------------------------------------- |
| 03:00      | Syncs bank connections, and removes old category suggestion data           |
| 04:00      | Deletes AI chats, with their messages, after 30 days without a new message |
| Every hour | Cleans up abandoned imports and old idempotency keys                       |

## Roles

A user can have the role `admin` or `beta`. Set it from a
[source checkout](../contributing/local-development.md) whose `apps/api/.env`
points at your database:

```bash
cd apps/api
pnpm script:set-role -- --email someone@example.com --role admin
```

Use `--role ""` to remove it. The script connects with the API's
[TLS settings](configuration.md#database-tls).
