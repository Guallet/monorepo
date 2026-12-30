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
  sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' > guallet.dump
```

Redis holds queues, rate limits and temporary data. It doesn't need a backup.

## Restore

This replaces what is in the database.

```bash
docker compose stop api
docker compose exec -T postgres \
  sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists' \
  < guallet.dump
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

3. Follow the log until the API runs: `docker compose logs -f api`.

The API updates the database schema when it starts. To go back to an older
version, restore the backup too: old code may not work with a newer schema.

Compare your files with the `.env.sample` files after an upgrade, in case there
are new settings.

## Health

`GET /health` on the API answers `200` when PostgreSQL and Redis work. It also
checks that the API can reach the internet, so on a machine without internet
access it reports an error.

## Scheduled work

These run inside the API, in the time zone of its container. That is UTC unless
you change it.

| When       | What                                                             |
| ---------- | ---------------------------------------------------------------- |
| 03:00      | Syncs bank connections, and removes old category suggestion data |
| 04:00      | Deletes AI chats without messages for 30 days                    |
| Every hour | Cleans up abandoned imports and old idempotency keys             |

## Roles

A user can have the role `admin` or `beta`. Set it from a
[source checkout](../contributing/local-development.md) whose `apps/api/.env`
points at your database:

```bash
cd apps/api
pnpm script:set-role -- --email someone@example.com --role admin
```

Use `--role ""` to remove it.
