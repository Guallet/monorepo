---
title: Testing
description: Which tests exist and how to run them.
---

All tests use [Vitest](https://vitest.dev).

| What           | Command                                   | Notes                                |
| -------------- | ----------------------------------------- | ------------------------------------ |
| API unit       | `pnpm --filter api test`                  | Next to the code, in `*.spec.ts`     |
| API coverage   | `pnpm --filter api test:cov`              |                                      |
| API end-to-end | `pnpm --filter api test:e2e`              | In `apps/api/test`. Needs a database |
| Webapp         | `pnpm --filter webapp test`               | Logic and screens                    |
| Mobile         | `pnpm --filter mobile test`               | Logic and hooks                      |
| MCP server     | `pnpm --filter mcp test`                  |                                      |
| Money          | `pnpm --filter @guallet/money test:cov`   | Fails under 80% coverage             |
| Calculators    | `pnpm --filter @guallet/calculators test` |                                      |
| API client     | `pnpm --filter @guallet/api-client test`  |                                      |

Webapp tests that click or type in a screen start with
`// @vitest-environment jsdom` and use `renderScreen` from `@/test/renderScreen`,
which runs the real query hooks over a fake API client.

Add `:watch` to the API, MCP and money tests to run them again on every change.

## End-to-end tests

They start the real API against PostgreSQL and Redis, so use a separate, migrated
database. Point the tests at it with environment variables:

```bash
DATABASE_USERNAME=guallet DATABASE_PASSWORD=secret DATABASE_NAME=guallet_test \
  REDIS_PASSWORD=secret \
  pnpm --filter api test:e2e
```

CI doesn't run them yet. Run them yourself when you change sign-in, tokens,
imports, bank sync or deletion.

## What to test

- Every rule about money, dates and currencies.
- That one user can't read or change another user's data.
- The case that was broken, when you fix a bug.
