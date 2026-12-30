---
title: Adding a feature
description: The order in which a new resource goes through the monorepo.
---

A new resource goes through the monorepo in one direction. Types flow with it, so
don't skip a step.

```mermaid
flowchart LR
  a[1. API<br/>apps/api] --> b[2. Client<br/>guallet-api-client]
  b --> c[3. Hooks<br/>guallet-api-react]
  c --> d[4. Webapp]
  c --> e[4. Mobile]
```

## 1. API

Create `apps/api/src/features/<name>/`:

```text
<name>.module.ts
<name>.controller.ts
<name>.service.ts
dto/            create, update and response DTOs
entities/       TypeORM entities
```

Register the module in `app.module.ts` and
[generate a migration](local-development.md#database-migrations).

- **Scope every query by the user's id.** `@RequestUser()` gives you the user.
- Give every table with an owner a cascading foreign key to `User`, so closing an
  account deletes its rows.
- Describe every operation, response and DTO property with the Swagger
  decorators. The compiler plugin and mapped types such as `PartialType` aren't
  used.
- Endpoints accept only sessions unless you add `@ApiScopes(...)`. If you do,
  update `api-scopes.contract.spec.ts`, the table in `docs/external-apps.md` and
  the [scopes](../api/scopes.md) page with it. Never add it to endpoints that manage
  sign-in, OAuth apps, consents, tokens, credentials or the account.
- Money is an amount and a currency. Use `Money` and `Currency` from
  `src/utils/Money.ts`.

Add the requests to the Bruno collection in `apps/api/bruno`.

## 2. API client

In `packages/guallet-api-client/src/<name>/`, add the types and a class with the
calls. Register it in `GualletClient.ts` and export it from `index.ts`.

## 3. React hooks

In `packages/guallet-api-react/src/<name>/`, add the queries and mutations, and
export them from `index.ts`.

## 4. Webapp and mobile

**Webapp:** add a thin route in `src/routes/_app/<name>/`, and the screen in
`src/features/<name>/`. Put texts in `t('key', 'English text')` and translate
them to Spanish. Run `pnpm --filter webapp dev` to regenerate the route tree.

**Mobile:** add a route in `app/` with a default export, and use components from
`@guallet/luna-mobile`.

Format amounts with `@guallet/money`, and follow `DESIGN.MD`. Web screens must
work at 360 px wide.

## 5. Document it

Add or update the [docs](documentation.md) in the same pull request.

:::tip

`.agents/skills/` has a detailed recipe for each step. They are written for coding
agents, and read well for people too.

:::
