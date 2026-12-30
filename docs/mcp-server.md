# MCP server

Status: implemented and tested locally end to end (OAuth discovery, dynamic
client registration, sign-in, consent, token exchange and refresh, and every
tool against PostgreSQL). Not yet tested with a hosted MCP client such as
Claude or ChatGPT.

The MCP server lets an AI client read a user's Guallet data after the user
signs in and approves it. It is **read-only**: no tool can change anything.

## Pieces

| Piece                     | Where                                             | Role                                                                |
| ------------------------- | ------------------------------------------------- | ------------------------------------------------------------------- |
| MCP app                   | `apps/mcp`                                        | MCP endpoint, token verification, RFC 9728 metadata                 |
| Authorization server      | `apps/api/src/auth/better-auth.ts`                | OAuth 2.1 provider (`jwt`, `@better-auth/mcp`, `@better-auth/cimd`) |
| Discovery documents       | `apps/api/src/auth/oauth-discovery.controller.ts` | RFC 8414 and OpenID metadata at the root `.well-known` paths        |
| Internal data endpoints   | `apps/api/src/features/mcp`                       | Read-only, user-scoped queries for the MCP app                      |
| Sign-in and consent pages | `apps/webapp/src/features/oauth`                  | `/oauth/authorize` and `/oauth/consent`                             |

```mermaid
sequenceDiagram
  participant C as MCP client
  participant M as MCP app
  participant A as API (Better Auth)
  participant W as Webapp
  C->>M: POST /mcp (no token)
  M-->>C: 401 + resource_metadata
  C->>M: GET /.well-known/oauth-protected-resource/mcp
  C->>A: GET /.well-known/oauth-authorization-server/auth
  C->>A: register (CIMD or DCR), then /auth/oauth2/authorize
  A->>W: /oauth/authorize (sign in, confirm account)
  W->>A: /auth/oauth2/continue
  A->>W: /oauth/consent
  W->>A: /auth/oauth2/consent
  A-->>C: redirect with code
  C->>A: /auth/oauth2/token (PKCE, resource)
  C->>M: POST /mcp (Bearer access token)
  M->>A: GET /internal/mcp/* (internal key + access token)
```

## Authorization

- The API is the authorization server. Its issuer is
  `BETTER_AUTH_BASE_URL/auth`. Setting `MCP_RESOURCE_URL` or
  `API_RESOURCE_URL` turns it on. Without `MCP_RESOURCE_URL` the MCP plugins
  (CIMD and dynamic registration) are not registered and the internal endpoints
  answer `503`. The API resource for external apps is described in
  [external-apps.md](external-apps.md).
- Each resource has its own scope allowlist. Self-registered MCP clients are
  only linked to the MCP resource, so they cannot obtain API tokens.
- Access tokens are JWTs (`typ: at+jwt`, EdDSA) bound to the MCP resource as
  their audience. The MCP app verifies them against `/auth/jwks` and requires
  the `guallet:read` scope and the `azp` and `sub` claims, so ID tokens signed
  with the same key are rejected.
- The session JWT endpoint (`/auth/token`) is disabled because it shares the
  signing key.
- Clients identify themselves with a Client ID Metadata Document (preferred) or
  anonymous dynamic client registration for older clients. Registered clients
  only ever get `openid`, `profile`, `offline_access` and `guallet:read`.
  Apps that users register themselves (Developer apps) are for the API only.
- Refresh tokens rotate strictly: reusing an old one revokes the family.
- Users always see the consent page with the client name **and the redirect
  host**, because anyone can choose a client name through registration.

## Data access

After verifying the access token, the MCP app calls `GET /internal/mcp/*` on
the API with two headers:

- `x-guallet-internal-key`: the shared `MCP_INTERNAL_API_KEY` (compared in
  constant time), so only the MCP app can call these routes.
- `x-guallet-access-token`: the user's access token. It goes in its own header,
  not `Authorization`, so the API's session handling never sees it.

`McpInternalGuard` requires both. It verifies the token again with the shared
`AccessTokenVerifier` against the API's
own JWKS (issuer, audience = `MCP_RESOURCE_URL`, `typ: at+jwt`, expiry and the
`guallet:read` scope) and checks that an `oauthConsent` row for the token's user
and client still grants `guallet:read`. The user id comes from the token, and
every query is scoped by it. So:

- the internal key alone reads nothing: a leaked key still needs a valid user
  token for each user;
- revoking a connection (deleting its consent) cuts the client off on its next
  call, without waiting for the access token to expire.

These routes bypass the Better Auth session guard, are excluded from the
OpenAPI document, and are not part of the public API contract. Keep `/internal/`
off public ingress where you can, and rotate the internal key if it leaks.

Unlike the in-app AI assistant, which only receives aggregates, MCP tools return
individual transactions. The consent page says so.

## Tools

| Tool                    | Returns                                                                           |
| ----------------------- | --------------------------------------------------------------------------------- |
| `get_profile`           | Name, email and default currency                                                  |
| `list_accounts`         | Accounts with type, balance, currency and institution                             |
| `list_categories`       | Categories with their parent                                                      |
| `search_transactions`   | Paged transactions (max 200) filtered by text, account, category, date and amount |
| `get_spending_summary`  | Income and spending per currency by month, category or both (≤ 3 years)           |
| `list_budgets`          | Budgets with the month's spending, computed as in the app (budget currency only)  |
| `list_properties`       | Properties with value, debt, equity and gain, without address and notes           |
| `list_saving_goals`     | Saving goals                                                                      |
| `list_regular_payments` | Recurring payments                                                                |

Amounts are decimal strings; negative transaction amounts are money out. In
summaries, spending is positive. Unexpected API errors reach the model only as
a generic message; validation errors and not-found errors are passed through.

## Configuration

API (`api.env.sample`):

| Variable               | Purpose                                      |
| ---------------------- | -------------------------------------------- |
| `MCP_RESOURCE_URL`     | Public MCP endpoint URL; enables the feature |
| `MCP_INTERNAL_API_KEY` | Shared secret, at least 32 characters        |
| `WEBAPP_URL`           | Origin of the sign-in and consent pages      |

MCP app (`mcp.env.sample`): `MCP_RESOURCE_URL` and `MCP_INTERNAL_API_KEY` must
match the API; `GUALLET_API_URL` is how the app reaches the API, and
`GUALLET_AUTH_ISSUER` sets the public issuer (`BETTER_AUTH_BASE_URL` +
`/auth`) when that URL is private. Docker Compose reaches the API at
`http://api:5000`, so it sets `GUALLET_AUTH_ISSUER` (default
`http://localhost:5000/auth`); set it to your public API URL when deploying.

The OAuth tables (`jwks`, `oauthClient`, `oauthAccessToken`,
`oauthRefreshToken`, `oauthConsent`, `oauthResource`, `oauthClientResource`,
`oauthClientAssertion`) are created by the
`1797500000000-AddMcpOAuthProvider` migration whether or not the feature is
enabled.

## Known limitations

- The protocol layer accepts both the 2026-07-28 stateless protocol and
  2025-era clients (stateless fallback; `GET`/`DELETE` session operations
  answer `405`).
- For `prompt=login` (or a `max_age` the session exceeds), the authorize page
  asks the user to sign in again and then goes straight to consent. The shared
  sign-in screens do not send Better Auth the signed request, so Better Auth's
  own post-sign-in handling does not run.
- Users see and disconnect MCP clients in Settings → Connected apps. That
  deletes the consent, which stops data access at once, and the tokens.
- The `/internal/mcp/*` routes are served on the API's public port. They need
  both the internal key and a valid user token, but blocking `/internal/` at
  the reverse proxy is still recommended.
- The client's `logo_uri` is not shown on the consent page: anyone can
  register a client, and loading a remote logo would reveal the user's IP
  address to its host.
- DPoP replay protection in the MCP app is in memory, which is only correct
  for a single MCP app instance.
