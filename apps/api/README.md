## Description

Guallet API — backend for the Guallet personal-finance app (NestJS + TypeScript).

### Quick summary

- Exposes REST endpoints for accounts, transactions, categories, budgets, rules, reports and bank connections (BankSync, Lunch Flow, Synci, Nordigen), webhooks and CSV import.
- AI features: user-owned provider connections (OpenAI, OpenRouter, Vercel AI Gateway), agents, and a streaming AI Assistant chat grounded on a server-built financial summary. Provider tokens are AES-256-GCM encrypted at rest; chat sessions are purged after 30 days.
- Authentication via Better-Auth (magic links / OTP / Social).
- DB: PostgreSQL (TypeORM). Background jobs: BullMQ + Redis. Scheduled jobs via `@nestjs/schedule` cron.

---

## Quick start — run locally 🚀

Prerequisites: Node 24.20.x, pnpm 12.4.1; Docker is recommended for DB/Redis.

From repository root (recommended):

```bash
pnpm install
pnpm --filter api dev
```

Or from the API folder:

```bash
cd apps/api
pnpm install
pnpm start
```

Open the API docs: http://localhost:5000/docs

### Explore the API with Bruno

A curated [Bruno](https://www.usebruno.com/) collection lives in
[`apps/api/bruno/`](./bruno/) - open that folder in Bruno, select the `Local`
environment, and sign in from the `Auth` folder. See
[`docs/bruno-collection.md`](../../docs/bruno-collection.md) for the reasoning
and maintenance plan.

---

## Environment & configuration 🔧

- Copy the sample env files and update values as needed:

```bash
cp api.env.sample apps/api/.env       # API runtime env (repo root -> apps/api)
cp database.env.sample .env           # DB / docker-compose (repo root)
```

- Important env vars: `DATABASE_*`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_BASE_URL`, `ALLOWED_CORS_ORIGINS`, `DATABASE_CREDENTIALS_ENCRYPTION_KEY`, `SMTP_*`.
- The app loads `.env.local` then `.env` (see `ConfigModule` in `src/app.module.ts`).

---

## Database & migrations 🗃️

Bring up local services with Docker Compose (Postgres + Redis):

```bash
docker-compose up -d
```

The API schema is managed with TypeORM migrations in
`src/database/migrations/`. On API startup, TypeORM applies any pending
migrations before serving requests. The initial migration creates the
application and Better Auth tables together and is intended for an empty
database.

The `SeedInstitutions` migration inserts the shared institutions (banks without
an owner) from `src/database/seeds/`. Once it has run on a deployed database,
change them with a new migration. A migration that inserts more records their IDs
in the `institution_seeds` table, so that reverting it removes only its own rows.
Their logos are on `https://assets.guallet.io/institution-logos/`.

To create a migration after changing entities, run this from `apps/api` with
the configured `DATABASE_*` variables pointing to a database at the current
migration version:

```bash
pnpm db:migrations:generate src/database/migrations/DescriptiveChange
```

Review the generated migration before committing it. To apply pending
migrations without starting the API, use:

```bash
pnpm db:migrations:run
```

Do not edit or reapply an existing migration to change an already deployed
schema; add a new migration. The `auth:db:generate` and `auth:db:migrate`
scripts invoke the Better Auth CLI and are not the application schema migration
workflow.

---

## Useful commands

- Start (dev/watch): `pnpm --filter api dev` or `cd apps/api && pnpm dev`
- Build: `pnpm --filter api build`
- Tests: `pnpm --filter api test` / `pnpm --filter api test:e2e`
- DB tasks: TypeORM migration commands above; `pnpm auth:db:generate` and
  `pnpm auth:db:migrate` are Better Auth CLI utilities.

---

## Admin scripts 🛠️

Utility scripts live in `apps/api/scripts/` and are run with `ts-node` directly against the database — no server startup required.

### `set-user-role` — promote or demote a user

Sets the `roles` field on a user record. Useful for granting the first user admin access after a fresh deployment.

**Valid roles:** `admin`, `beta` (or `""` to clear all roles)

```bash
# From apps/api — by email
pnpm script:set-role -- --email user@example.com --role admin

# By user ID
pnpm script:set-role -- --id <user-id> --role admin

# Grant beta access
pnpm script:set-role -- --email user@example.com --role beta

# Clear all roles
pnpm script:set-role -- --email user@example.com --role ""
```

The script reads DB credentials from `apps/api/.env` (`DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `DATABASE_NAME`). Make sure the env file is populated before running.

---

## How it works — architecture overview 🧭

- Entry point: `src/main.ts` — configures Express, CORS, middleware and Swagger (`/docs`).
- Configuration: `src/configuration.ts` + `ConfigModule` with Zod validation.
  Unknown environment variables are preserved for modules that consume them directly.
- Auth: `src/auth/better-auth.ts` integrates Better Auth for user flows; its
  optional schema CLI utilities use the `auth:db:*` scripts.
- Persistence: TypeORM + PostgreSQL; entities are auto-loaded and pending
  migrations run at API startup. `src/database/data-source.ts` is the separate
  TypeORM CLI configuration used for migration generation and manual runs.
- Background jobs: BullMQ + Redis for async tasks (imports/exports/notifications).
- Credentials: `src/features/user-credentials` exports `UserCredentialsModule` and
  its `UserCredentialsService` service for encrypting and decrypting sensitive
  strings. Feature modules such as AI and open banking import this shared
  module as needed. It uses
  `DATABASE_CREDENTIALS_ENCRYPTION_KEY` through the
  `userCredentials.encryptionKey` configuration setting.
- Features: implemented as Nest modules — `accounts`, `transactions`, `categories`, `budgets`, `rules`, `reports`, `ai`, `nordigen`, `data-importer`, `notifications`, `webhooks`, `email`, etc.
- AI: `src/features/ai` — provider connections and agents (CRUD, token encryption), plus the assistant chat: `/ai/chat/sessions` endpoints stream replies through the Vercel AI SDK (`ai` + `@ai-sdk/openai-compatible`). The model only ever sees aggregated finance data (no raw transactions) behind a server-owned policy prompt, and is never given tools. AI endpoints are rate-limited per user via `@nestjs/throttler`.
- API docs: OpenAPI (Swagger) generated from decorators — visit `/docs`.

---

## Key files

- `src/main.ts`, `src/app.module.ts`, `src/configuration.ts`
- `src/auth/` — Better-Auth integration
- `src/features/*` — domain modules (controllers/services)
- `apps/api/Dockerfile`, `docker-compose.yml` — container/dev stack

---

## Uninitialized properties

`strictPropertyInitialization` is off for the whole API. With it on, TypeScript
reports about 700 properties, all of them in entities and DTOs. TypeORM and
Nest fill those after the constructor has run, which TypeScript can't see. The
usual way to tell TypeScript that a framework assigns a property later is a
definite assignment assertion (`!`) on that property.

So keep these rules instead:

- In a class that you create with `new`, such as a service or a helper, set each
  property in the constructor or give it a value.
- When you build an entity or a DTO by hand, set every property that isn't
  optional.
- When a column is nullable, say so in its type and give the column type too:
  `@Column({ type: 'text', nullable: true }) notes: string | null`. TypeORM
  can't read the column type from `string | null`, and the API doesn't start
  without it. An existing column must keep its type: a `string` without one is
  `varchar`. A migration that changes the type drops the column with its data.

To check that only entities and DTOs depend on the option, run this from
`apps/api`:

```bash
pnpm typecheck --strictPropertyInitialization true
```

## Troubleshooting / tips ⚠️

- DB connection refused: ensure `docker-compose up -d` finished and env vars match.
- Swagger not available: confirm server started on configured `PORT` (default `5000`).
- Run only API in the monorepo: `pnpm --filter api dev`.

---

## Tests

- Unit: `pnpm --filter api test`
- E2E: `pnpm --filter api test:e2e`

The E2E tests need Redis and a migrated PostgreSQL database. Export the
settings from both `.env` files, then run them from `apps/api`:

```bash
set -a && . ../../.env && . ./.env && set +a
pnpm db:migrations:run
pnpm test:e2e
```

They add their own users and data to that database and delete them afterwards.
Two of them start the whole application, including its workers and scheduled
jobs, so use a development database.

---

## License

This package is covered by the repository Apache-2.0 license — see the root `LICENSE`.

## Bank connections

See [the shared open banking API](../../docs/openbanking.md) for endpoints,
provider adapters, background jobs, and migration guidance.
