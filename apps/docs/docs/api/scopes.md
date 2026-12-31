---
title: Scopes
description: What each scope gives access to, and what tokens can never reach.
---

Every endpoint that accepts a token needs particular scopes. A `write` scope
doesn't include `read`, so ask for both when you need both. With only the
`write` scope, a write answers with just `{ "id": "…" }` instead of the full
record. A write that returns a list, such as `POST /rules/reorder`, answers with a
list of those.

| Scope                | Gives access to                                      |
| -------------------- | ---------------------------------------------------- |
| `profile`            | Your settings (`GET /users/settings`)                |
| `profile` + `email`  | Your profile (`GET /users`), which needs both        |
| `accounts:read`      | Accounts and balances                                |
| `accounts:write`     | Creating, changing and deleting accounts             |
| `institutions:read`  | Institutions                                         |
| `institutions:write` | Creating, changing and deleting institutions         |
| `transactions:read`  | Transactions                                         |
| `transactions:write` | Creating, changing and deleting transactions         |
| `categories:read`    | Categories and categorisation rules                  |
| `categories:write`   | Creating, changing and deleting categories and rules |
| `budgets:read`       | Budgets, saving goals and regular payments           |
| `budgets:write`      | Creating, changing and deleting them                 |
| `properties:read`    | Properties with their values, addresses and notes    |
| `properties:write`   | Creating, changing and deleting properties           |
| `reports:read`       | Cash flow and money flow reports                     |
| `offline_access`     | A refresh token (OAuth only)                         |

## Good to know

Routes that return transactions under another resource, such as
`GET /accounts/:id/transactions`, also need `transactions:read`. The live
OpenAPI document at `/docs` shows each endpoint's scopes. The
`create_balance_transaction` option on accounts writes a transaction, so it
also needs `transactions:write`. An update that changes the currency as well
records no transaction, because the two balances can't be compared.

`DELETE /accounts/:id` deletes the account's transactions too, so it also needs
`transactions:write`. `accounts:read` is enough to get the deleted account in the
answer.

### Currencies

Currency codes are accepted in any case, and always saved and returned in upper
case.

### Saving goals

The progress of a saving goal comes from the balances of its accounts, so it
also needs `accounts:read`. Without it, `currentAmount`, `progressPercentage`,
`isCompleted`, `isOverdue` and `remainingAmount` are `null`.

### Regular payments

Linking a regular payment to an account, with `accountId`, also needs
`accounts:read`.

### Properties

The debt and equity of a property come from the balances of its mortgages, so
they need `accounts:read` too. Without it, `mortgageDebt` and `equity` are
`null`. Sending `mortgageIds` also needs `accounts:read`. Every amount of a
property is an object with an `amount` and a `currency`, and all of them must be
in the same currency. A bank sync can still change the currency of a linked
mortgage: `mortgageDebt` and `equity` are then `null` too.

### Profile

`GET /users` needs both `profile` and `email`. An OAuth app that also has
`openid` can read the user's email with `email` alone, from
`/auth/oauth2/userinfo`.

## What tokens can never reach

Some endpoints never accept a token, whatever its scopes. Among them are
signing in, passwords, sessions, OAuth apps, connected apps, personal tokens,
deleting the account, AI provider keys, open banking credentials, and full
data export and import.
