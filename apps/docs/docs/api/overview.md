---
title: API overview
description: Use the Guallet API from your own scripts and apps.
---

The webapp and the mobile app use the Guallet REST API, and you can use it too:
from a script for yourself, or from an app that other people connect.

## Choose how to sign in

|                       | [Personal access token](personal-tokens.md) | [OAuth app](oauth-apps.md)               |
| --------------------- | ------------------------------------------- | ---------------------------------------- |
| Good for              | Your own scripts and automations            | Software for other people                |
| Whose data            | Yours                                       | Each user who approves it                |
| Where to create it    | **Settings → API tokens**                   | **Settings → Developer apps**            |
| How long access lasts | 7 to 365 days, your choice                  | 15 minutes, renewed with a refresh token |

Both use the same [scopes](scopes.md) and are sent the same way:

```bash
curl https://api.guallet.example/accounts \
  -H "Authorization: Bearer TOKEN"
```

## Addresses

In these pages, `https://api.guallet.example` stands for the API's public URL and
`https://app.guallet.example` for the webapp. On a self-hosted server, use yours.
On your own computer the API is at `http://localhost:5000`.

OAuth apps need a server with
[`API_RESOURCE_URL`](../self-hosting/configuration.md#external-apps-and-mcp) set.

## Endpoint reference

Every server documents its own version of the API:

| Path         | What it is                                              |
| ------------ | ------------------------------------------------------- |
| `/docs`      | Interactive reference with each endpoint and its scopes |
| `/docs-json` | OpenAPI document, for tools and code generators         |
| `/docs-yaml` | The same in YAML                                        |

The hosted one is at [api.guallet.io/docs](https://api.guallet.io/docs).

## Conventions

- Bodies and answers are JSON. A body with a field the API doesn't know is
  refused with `400`.
- Ids are UUIDs.
- A negative transaction amount is money out, and a positive one is money in.
- Amounts in different currencies are never converted or added together.
- Writes accept an [`Idempotency-Key`](idempotency.md), so you can retry them.
- Calls are [rate limited](rate-limits.md).

## Next steps

- [Create a personal token](personal-tokens.md) and run an
  [example](examples.md).
- [Register an OAuth app](oauth-apps.md).
- Want an AI app to read your data? You may not need code: see
  [Connect an AI client](../guide/ai-clients.md).
