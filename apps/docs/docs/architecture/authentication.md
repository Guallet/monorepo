---
title: Authentication
description: Sessions, personal tokens, OAuth access tokens, and the guard that checks them.
---

[Better Auth](https://www.better-auth.com) runs inside the API, under `/auth`.

## Who signs in, and how

| Caller            | Uses                               | Reaches                     |
| ----------------- | ---------------------------------- | --------------------------- |
| Webapp and mobile | Session cookie, 7 days             | Everything of that user     |
| A user's script   | Personal access token, `gua_pat_…` | Routes with scopes          |
| An OAuth app      | Access token (JWT), 15 minutes     | Routes with scopes          |
| An AI client      | Access token for the MCP server    | The MCP server's tools only |

People sign in with a password, a code or link by email, or Google. The mobile app
keeps its session in the device's secure storage.

## The guard

`ApiAuthGuard` checks every route unless it is marked as public.

```mermaid
flowchart TD
  start[Request] --> token{Bearer token?}
  token -- no --> session{Valid session?}
  session -- yes --> ok[Allowed]
  session -- no --> no401[401]
  token -- yes --> marked{Route has<br/>ApiScopes?}
  marked -- no --> no403[403]
  marked -- yes --> check{Token valid, not revoked,<br/>with the scopes?}
  check -- yes --> limit{Under the<br/>rate limit?}
  check -- no --> refused[401 or 403]
  limit -- yes --> ok
  limit -- no --> no429[429]
```

Tokens are refused by default. A route accepts them only with `@ApiScopes(...)`,
and a contract test lists every such route, so opening one by accident fails the
tests.

These never accept tokens: sign-in, sessions, OAuth clients, consents, credentials,
personal tokens and the account itself.

## OAuth server

The API is also an OAuth 2.1 server for external apps and AI clients.

- Every app uses the authorization code flow with PKCE.
- An access token is for one audience: the API or the MCP server, never both.
- Refresh tokens rotate, and using an old one ends the whole chain.
- Each call checks that the user's consent still exists, so disconnecting an app
  works straight away.
- The webapp shows the sign-in and consent pages.

[OAuth apps](../api/oauth-apps.md) shows the flow for developers. The reasons are
in [External apps](/design/external-apps) and [MCP server](/design/mcp-server).
