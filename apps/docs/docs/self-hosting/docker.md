---
title: Run with Docker Compose
description: Start Guallet with PostgreSQL, Redis, the API and the webapp on one machine.
---

The repository has a Compose file that builds and starts everything.

You need Git and Docker with Compose v2.

:::caution[The API image needs a fix first]

At the time of writing, `apps/api/Dockerfile` copies
`apps/api/node_modules`, but the workspace installs its dependencies in the
root `node_modules`, so the build stops at that step. `apps/mcp/Dockerfile`
shows the copy that works. Until the file is fixed, run the API
[from source](../contributing/local-development.md).

:::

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

Compose reads some values from the settings files while it reads the Compose
file itself, so name them in the command:

```bash
docker compose --env-file database.env --env-file webapp.env up -d --build
```

:::warning

Without the `--env-file` options, Compose leaves the Redis password and the
webapp's API address empty. `pnpm docker:compose:up` doesn't pass them either.

:::

## 4. Open it

| Address                      | What it is                                |
| ---------------------------- | ----------------------------------------- |
| http://localhost:3000        | The webapp. Register your first user here |
| http://localhost:5000/docs   | The API reference                         |
| http://localhost:5000/health | The API's health                          |
| http://localhost:5050        | pgAdmin, to look at the database          |

## Everyday commands

Set the files once per shell and the commands get shorter:

```bash
export COMPOSE_ENV_FILES=database.env,webapp.env

docker compose ps              # what is running
docker compose logs -f api     # follow the API's log
docker compose up -d --build   # rebuild after a change
docker compose down            # stop, and keep the data
```

:::danger

`docker compose down --volumes` deletes the database.

:::

## Published ports

The Compose file publishes PostgreSQL (5432), Redis (6379) and pgAdmin (5050) on
every network interface of the machine. That is handy on a laptop, but not on a
server. See
[Close the internal ports](production.md#close-the-internal-ports).
