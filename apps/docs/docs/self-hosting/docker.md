---
title: Run with Docker Compose
description: Start Guallet with PostgreSQL, Redis, the API and the webapp on one machine.
---

The repository has a Compose file that builds and starts everything.

You need Git and Docker with Compose v2.

## 1. Get the code

```bash
git clone https://github.com/Guallet/monorepo.git guallet
cd guallet
```

## 2. Create the settings files

```bash
cp database.env.sample database.env
cp api.env.sample api.env
cp webapp.env.sample webapp.env
```

Generate a value for each secret. Run this once per secret:

```bash
openssl rand -base64 32
```

Fill in these values:

| File           | Variable                              | Value                                                |
| -------------- | ------------------------------------- | ---------------------------------------------------- |
| `database.env` | `POSTGRES_PASSWORD`                   | A password of letters and numbers                    |
| `database.env` | `DATABASE_PASSWORD`                   | **The same** as `POSTGRES_PASSWORD`                  |
| `database.env` | `REDIS_PASSWORD`, `REDISCLI_AUTH`     | One password, the same in both                       |
| `database.env` | `PGADMIN_DEFAULT_PASSWORD`            | Something other than `admin`                         |
| `api.env`      | `BETTER_AUTH_SECRET`                  | A generated secret                                   |
| `api.env`      | `DATABASE_CREDENTIALS_ENCRYPTION_KEY` | Another generated secret. Keep a copy somewhere safe |

The other values work as they are for a first try on your own computer.
[Configuration](configuration.md) lists all of them.

## 3. Start it

The webapp's settings are built into its files, so Compose needs `webapp.env` in
the command:

```bash
docker compose --env-file webapp.env up -d --build
```

`pnpm docker:compose:up:build` does the same.

:::warning

Without `--env-file webapp.env` the webapp's build stops, because `VITE_API_URL`
isn't set. With it, Compose ignores a `.env` file in the same folder. Export
other variables for Compose, such as `GUALLET_AUTH_ISSUER`, in your shell.

:::

## 4. Open it

| Address                      | What it is                                |
| ---------------------------- | ----------------------------------------- |
| http://localhost:3000        | The webapp. Register your first user here |
| http://localhost:5000/docs   | The API reference                         |
| http://localhost:5000/health | The API's health                          |
| http://localhost:5050        | pgAdmin, to look at the database          |

## Everyday commands

Set the file once per shell and the commands get shorter:

```bash
export COMPOSE_ENV_FILES=webapp.env

docker compose ps              # what is running
docker compose logs -f api     # follow the API's log
docker compose up -d --build   # rebuild after a change
docker compose down            # stop, and keep the data
```

:::danger

`docker compose down --volumes` deletes the database.

:::

## Published ports

Only the machine that runs Docker can reach PostgreSQL (5432), Redis (6379) and
pgAdmin (5050). The webapp (3000), the API (5000) and the MCP server (5100) are
open to the network. On a server, put them behind a proxy and
[close their ports](production.md#close-the-open-ports).
