---
title: Security
description: How Guallet protects data, and where its limits are.
---

:::warning

Found a vulnerability? Report it
[in private](https://github.com/Guallet/monorepo/blob/develop/SECURITY.md).

:::

## Between users

Every query is scoped by the id of the signed-in user. Something that belongs to
someone else answers `404`, as if it didn't exist.

## Sign-in

- Session cookies are `Secure`, and only listed origins may call the API from a
  browser.
- Resetting a password ends the other sessions.
- Personal tokens are stored as hashes and shown once.
- Tokens reach only routes that opt in. See
  [Authentication](authentication.md#the-guard).

## Credentials of providers

Bank, AI and suggestion service credentials are encrypted with AES-256-GCM. The
key is `DATABASE_CREDENTIALS_ENCRYPTION_KEY`, which isn't in the database. The API
only ever returns a hint, and logs leave them out.

The rest of the data, such as transactions, isn't encrypted by Guallet. If you
need that, encrypt the disk or use a database service that does.

## What goes to other services

| Service            | Protection                                                                                                                                      |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| AI assistant       | Gets a [summary](../guide/ai-assistant.md#what-the-model-sees) without single transactions, addresses or notes, and the chat messages. No tools |
| MCP server         | Read-only, and only after consent. Returns single transactions                                                                                  |
| Suggestion service | Descriptions are masked. Private network addresses are refused unless allowed                                                                   |

## Limits to know about

- Guallet doesn't review [OAuth apps](../api/oauth-apps.md). The consent screen
  says who made one and calls it unverified.
- Only some endpoints have a rate limit for signed-in users, such as the AI ones.
- `DATABASE_SSL_ENABLED` encrypts the connection, but only verifies the server's
  certificate with [`DATABASE_SSL_CA`](../self-hosting/configuration.md#database-tls).
  Without both, keep the database on a private network.
- Anyone who can open the webapp can register. See
  [Going to production](../self-hosting/production.md#who-can-register).
