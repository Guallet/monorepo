---
title: API
description: How the NestJS API is organised and what happens to a request.
---

`apps/api` is a [NestJS](https://nestjs.com) app. It serves the REST API, signs
users in, is the OAuth server for other apps, and runs the background jobs.

## Folders

```text
apps/api/src
├── auth/          Better Auth, the global guard, scopes
├── database/      TypeORM setup and migrations
├── features/      One folder per feature
├── idempotency/   Idempotency-Key support
├── openapi/       Additions to the OpenAPI document
├── utils/         Money and other helpers
├── configuration.ts
└── main.ts
```

A feature has a module, a controller, a service, DTOs and entities. Controllers
stay thin; the rules are in the services.

## The life of a request

```mermaid
flowchart TD
  r[Request] --> cors[CORS, security headers]
  cors --> guard{ApiAuthGuard}
  guard -->|session cookie| user[User principal]
  guard -->|token, on routes with scopes| scopes{Right scopes?<br/>Under the limit?}
  guard -->|neither| e401[401]
  scopes -->|yes| user
  scopes -->|no| e403[403 or 429]
  user --> idem[Idempotency interceptor<br/>token writes]
  idem --> valid[Validation<br/>unknown fields refused]
  valid --> ctrl[Controller]
  ctrl --> svc[Service<br/>scoped by user id]
  svc --> db[(PostgreSQL)]
```

## Features

| Area            | Folders                                                                                                          |
| --------------- | ---------------------------------------------------------------------------------------------------------------- |
| Money           | `accounts`, `transactions`, `categories`, `budgets`, `saving-goals`, `regular-payments`, `properties`, `reports` |
| Categorisation  | `rules`, `classification`                                                                                        |
| Data in and out | `openbanking`, `data-importer`, `data-exporter`, `institutions`                                                  |
| AI              | `ai`, `mcp`                                                                                                      |
| Access          | `personal-tokens`, `developer-apps`, `connected-apps`, `user-credentials`, `users`                               |
| Support         | `notifications`, `email`, `health`, `webhooks`                                                                   |

## Contract

The OpenAPI document at `/docs-json` is the contract. Decorators describe every
operation and property by hand, and the types in `guallet-api-client` must follow.

## Emails

Emails are Handlebars templates in one shared layout. Their texts are in
`locales/en.ts` and `locales/es.ts`. An email uses the user's saved language, then
the one of the request, then English.
