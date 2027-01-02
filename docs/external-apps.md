# External apps (design)

Status: **phases 1 to 4 implemented** (authorization server resources, shared
token verifier, `ApiAuthGuard`, `@ApiScopes`, personal access tokens, scopes on
the reviewed endpoints, token rate limits, Developer apps, Connected apps and
the consent page). From phase 5, idempotency keys and "last used" for
connected apps are implemented; the rest is still to do. This document describes how users connect
external apps and scripts to the Guallet API. For app developers, see
the [API guide](../apps/docs/docs/api/overview.md). Update this document as the
implementation lands, and turn the open questions into decisions.

## Goals

- Third-party apps can act on a user's behalf after the user approves them
  (OAuth 2.1 authorization code + PKCE).
- Users can call the API from their own scripts with a **personal access
  token** (PAT).
- Both can **read and write** data, limited by scopes the user approved.
- Any user can register their own OAuth apps (**self-service**).
- Apps call the **existing REST endpoints**. There is no separate public API.
  Each endpoint opts in explicitly.
- Users can see and revoke every app and token, including MCP connections.

Out of scope for the first version: an app directory, app verification,
webhooks for apps, organisation-owned apps, and browser-only (SPA) apps that
call the API directly from another origin (see [CORS](#cors)).

## What already exists

The MCP server ([mcp-server.md](mcp-server.md)) already made the API an OAuth
2.1 authorization server. It includes Better Auth `oauth-provider` (through
`@better-auth/mcp`), `jwt`, `cimd`, the webapp's `/oauth/authorize` and
`/oauth/consent` pages, EdDSA `at+jwt` access tokens, strict refresh-token
rotation, and a consent check on every request (`McpAccessTokenVerifier`). The
`1797500000000-AddMcpOAuthProvider` migration already created the tables this
design needs: `oauthClient.userId` for ownership, and `oauthResource` and
`oauthClientResource` for per-client audiences.

Three things limit it to MCP today:

1. Tokens are only issued for one resource (`MCP_RESOURCE_URL`).
2. There is one scope (`guallet:read`).
3. The main API only accepts cookie sessions. `@RequestUser()` reads
   `request.session.user`, and the global `nestjs-better-auth` guard rejects
   requests without a session.

## Overview

```mermaid
flowchart LR
  subgraph Callers
    TP[Third-party app]
    SC[User script]
    MC[MCP client]
    WA[Webapp / mobile]
  end
  subgraph API
    AS[Better Auth<br/>authorization server]
    G[ApiAuthGuard<br/>session · OAuth · PAT]
    C[Existing controllers<br/>@ApiScopes]
  end
  TP -- "OAuth code + PKCE" --> AS
  TP -- "Bearer at+jwt (aud = API)" --> G
  SC -- "Bearer gua_pat_…" --> G
  WA -- "session cookie" --> G
  MC --> MCP[MCP app] --> I["/internal/mcp/*"]
  G --> C
```

## Authorization server changes

### Resources

Configure two resources on the OAuth provider:

| Resource identifier | Who can get tokens for it                           | Allowed scopes                    |
| ------------------- | --------------------------------------------------- | --------------------------------- |
| `MCP_RESOURCE_URL`  | CIMD and anonymous DCR clients (unchanged)          | `guallet:read`, OIDC scopes       |
| `API_RESOURCE_URL`  | Clients registered by a user through Developer apps | The API scopes below, OIDC scopes |

Set `enforcePerClientResources: true`, and link each self-service client to
`API_RESOURCE_URL` through `oauthClientResource` when it is created. An
anonymously registered client can then never obtain an API token. The token
endpoint answers `invalid_target`.

The two identifiers must differ and must not contain a fragment; the API
refuses to start otherwise.

The provider is enabled by `MCP_RESOURCE_URL` or `API_RESOURCE_URL`. The MCP
pieces (the `mcp` and `cimd` plugins, anonymous registration) are only
registered with `MCP_RESOURCE_URL`; with the API resource alone, the plain
`oauthProvider` plugin is used and dynamic registration is off.

Implementation notes (`apps/api/src/auth/better-auth.ts`):

- `@better-auth/mcp` passes extra `resources` through to `oauthProvider`, so
  both resources are configured as objects with their own `allowedScopes`.
  The provider narrows a token's scopes to that allowlist.
- `resourceSeedMode: 'merge'` makes the configuration the source of truth for
  these rows, so changed allowlists or lifetimes reach existing databases.
- Anonymous and CIMD registrations can only request
  `clientRegistrationDefaultScopes` (the MCP set), so adding API scopes to the
  provider does not widen what they can register for.

### Tokens

- Access tokens: `at+jwt`, EdDSA, `aud = API_RESOURCE_URL`, **15 minutes**.
- Refresh tokens: only with `offline_access`. Strict rotation (already on),
  30-day idle lifetime.
- PKCE is required for every client, public or confidential.
- Redirect URIs must match exactly. Production clients need `https`; loopback
  `http://127.0.0.1:<port>` and custom schemes are allowed for native apps.

## Scopes

Scopes are `resource:read` / `resource:write`. A `write` scope does **not**
imply `read`; the consent screen asks for both when an app needs both.

Write endpoints answer with the full record, which can hold data the caller
never sent. A token without the matching `read` scope therefore gets only
`{ "id": "…" }` back (`WriteOnlyResponseInterceptor`). Sessions and tokens with
both scopes get the normal response.

| Scope                | Endpoints                                                                 |
| -------------------- | ------------------------------------------------------------------------- |
| `profile`, `email`   | `GET /users` (own profile only), `GET /users/settings`                    |
| `accounts:read`      | `GET /accounts`, `/accounts/:id`, `/accounts/:id/transactions`, `/charts` |
| `accounts:write`     | `POST /accounts`, `PATCH /accounts/:id`, `DELETE /accounts/:id`           |
| `institutions:read`  | `GET /institutions`, `/institutions/:id`                                  |
| `institutions:write` | `POST`, `PATCH`, `DELETE /institutions…`                                  |
| `transactions:read`  | `GET /transactions`, `/transactions/inbox`, `/transactions/:id`           |
| `transactions:write` | `POST`, `PATCH`, `DELETE /transactions…`                                  |
| `categories:read`    | `GET /categories…`, `GET /rules…`                                         |
| `categories:write`   | Category and rule writes (except `POST /categories/seed`)                 |
| `budgets:read`       | `GET /budgets…`, `/saving-goals…`, `/regular-payments…`                   |
| `budgets:write`      | Writes on budgets, saving goals and regular payments                      |
| `properties:read`    | `GET /properties`, `/properties/:id`                                      |
| `properties:write`   | `POST`, `PATCH`, `DELETE /properties…`, `PUT /properties/:id/valuations…` |
| `reports:read`       | `GET /reports/cashflow`, `/reports/money-flow`                            |
| `offline_access`     | Refresh tokens (OAuth only)                                               |

The mapping is applied per handler with `@ApiScopes(...)`. Where it differs
from the table above:

- Routes that return transactions under another resource need
  `transactions:read` as well: `GET /accounts/:id/transactions`,
  `GET /budgets/:id/transactions` and `GET /rules/evaluate/:id`.
- `GET /transactions/inbox` returns suggestions from the user's rules, so it
  needs `categories:read` as well.
- `GET /users` needs both `profile` and `email`; `GET /users/settings` needs
  `profile`. `PATCH /users/settings` stays session-only.
- Saving goals show the combined balance of their linked accounts only with
  `accounts:read` as well. Without it, `currentAmount`, `progressPercentage`,
  `isCompleted`, `isOverdue` and `remainingAmount` are `null`, because each of
  them says something about that balance.
- Properties show `mortgageDebt` and `equity` only with `accounts:read` as well,
  because either one gives the mortgage balance away. Setting `mortgageIds`
  needs `accounts:read` too: the answer tells whether an account exists.
- Setting or clearing `accountId` on a regular payment needs `accounts:read` as
  well, for the same reason.
- `create_balance_transaction` on `POST /accounts` and `PATCH /accounts/:id`
  writes a transaction, so it also needs `transactions:write`. The API checks
  it before saving anything.
- `DELETE /accounts/:id` deletes the account's transactions too, so it also
  needs `transactions:write`. The API checks it before deleting anything. The
  answer holds only the account, so `accounts:read` is enough to get it in full.
- `GET /accounts/:id/connection` (open banking link details) and
  `POST /categories/seed` stay session-only.

`apps/api/src/auth/api-scopes.contract.spec.ts` lists every route that accepts
tokens with its scopes, and fails when any controller opens, closes or changes
a route that is not in that list. Change the list, this table and the
decorator together.

### Never reachable with a token

These endpoints stay **session-only** whatever scopes a token holds. A
connected app or a leaked token can then neither widen its own access nor take
over the account:

- OAuth client, consent and PAT management (Developer apps, Connected apps,
  Personal tokens);
- Better Auth's own `/auth/*` endpoints (password, email, sessions, sign-in
  methods);
- `DELETE /users`, `POST /users` and changing the account email;
- AI provider connections and agents (they hold encrypted third-party keys),
  and AI chat;
- open banking connections and credentials, and decision-service connections;
- `POST /data/export` (a full data dump) and `POST /data/import`;
- notifications.

Some can be opened later with their own scope, but only after their own review.

## Personal access tokens

Implemented with Better Auth's `@better-auth/api-key` plugin
(`apps/api/src/auth/personal-access-tokens.ts` holds the settings):

- Keys are user-owned (`apikey."referenceId"` references `users`, cascading on
  delete), hashed at rest, and shown once, with a `gua_pat_` prefix so secret
  scanners can detect them. Lists show the first characters (`start`) only.
- A key's `permissions` hold the same scopes as OAuth, stored as
  `{ guallet: ['transactions:read', …] }`. A personal token can hold any
  resource scope plus `profile` and `email`.
- The user must choose an expiry: 7, 30, 90 or 365 days. Tokens without an
  expiry are not allowed.
- A user can have at most 20 tokens that have not expired. The count and the
  creation run under a per-user PostgreSQL advisory lock
  (`apps/api/src/database/owner-lock.ts`), so concurrent requests cannot pass
  the cap.
- `email` is only useful together with `profile`, because no endpoint takes
  `email` alone. The webapp form requires both.
- **`enableSessionForAPIKeys` stays off.** A mocked session would pass the
  session guard with full access and skip scope checks. Keys are verified only
  in `ApiAuthGuard`, with `auth.api.verifyApiKey`. A bearer token that starts
  with `gua_pat_` is checked as a personal token, anything else as an OAuth
  access token.
- Each token can make 120 requests a minute, counted in fixed one-minute
  windows in `personal_token_rate_limits`. Over it, the API answers `429` with
  `Retry-After`. The plugin's own limit is off: its count only restarts after a
  minute without requests, which would cut off a slow but steady script.
- The plugin's HTTP endpoints (`/auth/api-key/*`) are disabled. The webapp
  uses the Nest `/personal-tokens` endpoints, which take a session only, so a
  token can never create or list tokens.
- An unknown, disabled or expired key is refused before the plugin sees it:
  the plugin logs an error for every refused key and deletes an expired one on
  use. It also reports its own database failures as an invalid key; the API
  answers `503` for those.
- Creating any key makes the plugin delete every expired key, so an expired
  token leaves the user's list sooner or later.
- Verifying a key records `lastRequest`, shown as "last used". Together with
  the rate limit that is two small writes per request.

PATs are for the user's own scripts. They act as the user, with the chosen
scopes, and need no consent screen. They work even when `API_RESOURCE_URL` is
not set, because they do not use the OAuth provider.

## Resource server: `ApiAuthGuard`

A new global guard replaces the direct use of the `nestjs-better-auth` session
guard. For each request:

```
1. Handler is @AllowAnonymous / @OptionalAuth          → existing behaviour
2. Session cookie present and valid                    → principal (session)
3. Authorization: Bearer gua_pat_…                     → verify API key
4. Authorization: Bearer <jwt>                         → verify OAuth token
5. Otherwise                                           → 401
```

For token callers (3 and 4):

- The handler must carry `@ApiScopes(...)`. If it does not, answer `403`
  **(default-deny)**.
- Every listed scope must be granted. Otherwise answer `403` with
  `WWW-Authenticate: Bearer error="insufficient_scope", scope="…"`.
- OAuth tokens are verified by the shared `AccessTokenVerifier`
  (`apps/api/src/auth/`), which `McpInternalGuard` also uses: issuer, JWKS,
  `typ: at+jwt`, `aud = API_RESOURCE_URL`, `azp` and `sub`, expiry. The
  `oauthConsent` row for user + client must still grant the handler's scopes,
  and the client must not be disabled, so a revocation takes effect on the next
  call. An invalid token or a revoked consent answers `401` with
  `WWW-Authenticate: Bearer error="invalid_token"`. The token is checked before
  default-deny, so an invalid token never learns whether an endpoint takes
  tokens.
- The provider replaces a consent when the user approves a new request, so a
  consent can become narrower than an older token. That answers `403`
  `insufficient_scope`, not `401`: refreshing cannot help, and the app must ask
  the user again.
- The provider also issues DPoP-bound tokens (with a `cnf` claim) to apps that
  ask for them. This API does not check DPoP proofs, so it refuses those tokens
  with `401`. Apps must request plain bearer tokens.
- If the signing keys cannot be loaded, the API answers `503`, so an app keeps
  its tokens and retries.
- `@ApiScopes` is read from the handler only. A controller-level decorator
  opens nothing.
- `@AllowAnonymous()` routes ignore bearer tokens. Routes with their own
  scheme, such as `/internal/mcp/*`, are unaffected.
- A cookie and a bearer header in the same request: reject it with `400`
  rather than guess which one applies.
- The Better Auth Nest module's global guard is disabled
  (`disableGlobalAuthGuard`, passed to `forRootAsync` itself); `ApiAuthModule`
  registers `ApiAuthGuard` as the only global guard.

The guard attaches the principal to the request, and `@RequestUser()` reads it
from there instead of from `request.session.user`:

```ts
type AuthContext =
  | { type: 'session' }
  | { type: 'oauth'; clientId: string; scopes: string[] }
  | { type: 'pat'; keyId: string; scopes: string[] };

class UserPrincipal {
  id: string;
  email: string;
  roles: UserRole[];
  auth: AuthContext;
}
```

Services keep scoping every query by `user.id`, so no service changes are
needed to make an endpoint reachable. Services that must know who wrote a row
(for example, an audit trail) can read `user.auth`.

### Writes

Token writes go through the same services as the webapp, so database
triggers, the classification outbox, rules, webhooks and notifications behave
the same. Before opening `transactions:write`, check
[transaction-classification.md](transaction-classification.md): ingestion and
deletion paths have ordering rules.

Every write that accepts tokens supports an `Idempotency-Key` header, because
scripts retry (`apps/api/src/idempotency/`). `IdempotencyInterceptor` is global
and runs after `ApiAuthGuard`; it ignores sessions, reads and requests without
the header. Keys are stored in `api_idempotency_keys`, per caller (the same
caller as the rate limits), with a hash of the method, URL, body and the
token's scopes:

- Claiming a key is one `INSERT … ON CONFLICT`, so of several requests at the
  same time only one runs. The others get `409` until it finishes, then its
  response.
- Responses are stored and replayed, except errors that may not last: 5xx, 401,
  403, 409 and 429. Those release the key, so a retry runs the whole handler
  again. **A write that accepts tokens must therefore save everything in one
  database transaction, or be safe to repeat**: `AccountsService.create` saves
  the account and its opening transaction together, and reordering rules sets
  the same order twice.
- A replayed response passes `WriteOnlyResponseInterceptor` again, with the
  scopes of the token that retries.
- The same key with a different request answers `422`. So does a retry after
  the token's scopes changed, because a handler can leave fields out for
  missing scopes (`mortgageDebt` of a property) and a replay skips the handler.
- A key whose request never finished (a crash) can be taken over after five
  minutes. A write that takes longer than that could therefore run twice. Each
  claim has its own id, so the earlier request can't overwrite or release the
  key once a retry holds it.
- The response is stored after the write commits, not in its transaction. If
  the process dies between the two, or three attempts to store it fail, a
  retry after five minutes writes again.
- Stored responses can hold the user's financial data. They are deleted after
  24 hours by an hourly job, and with the user's account.

The OpenAPI document adds the header to these operations
(`apps/api/src/openapi/idempotency-key-header.ts`).

### Rate limiting

`ApiTokenRateLimiter` (`apps/api/src/auth/`) counts token calls after the token
is verified, separately from the user's interactive use, which is not counted:

| Kind                             | Limit per minute |
| -------------------------------- | ---------------- |
| Reads (`GET`, `HEAD`, `OPTIONS`) | 300              |
| Writes (every other method)      | 60               |

The key is the OAuth app and user (`oauth:<clientId>:<userId>`) or the
personal token (`pat:<keyId>`), so one app or token cannot use up another's
budget. Over a limit the API answers `429 Too Many Requests` with a
`Retry-After` header in seconds. The counters use the `@nestjs/throttler`
storage, which is in memory per API instance; move it to Redis if the API runs
on more than one instance.

Personal tokens also have a limit of 120 requests a minute in total, kept in
PostgreSQL and checked first, so the 300 reads only apply to OAuth apps. That
limit counts every request with a valid token, even one that then lacks a
scope. The limits in the table count accepted requests only.

### Cross-site requests

The session cookie is `SameSite=None`, because the webapp can be on another
site than the API. So browsers also send it with requests made by other sites.
`ApiAuthGuard` refuses a write that uses the session when its `Origin` is not
the API's own or in `ALLOWED_CORS_ORIGINS`. Requests without `Origin`, from
native apps, are accepted.

### CORS

The API's CORS allowlist is for the webapp's origins, with credentials. The
first version supports **server-side and native apps**, which do not need
CORS. Browser-only apps on other origins would need a credential-less CORS
policy for bearer requests. That is left as an open question.

## Self-service OAuth apps (Developer apps)

Expose Nest endpoints that call Better Auth's server API
(`auth.api.createOAuthClient` and the others), rather than letting the browser
call `/auth/oauth2/create-client` directly. The Nest layer:

- accepts only safe fields: name, homepage, redirect URIs, client type
  (`public` or `confidential`), privacy policy and terms URLs;
- never lets users set `skip_consent`, `scopes` beyond the API scopes,
  `metadata`, `client_secret_expires_at` or other restricted fields;
- links the client to `API_RESOURCE_URL`;
- caps apps per user (for example 10);
- keeps the [data-flow contract](../AGENTS.md#data-flow-contract): typed DTOs,
  OpenAPI, then api-client, api-react and webapp.

Implemented in `apps/api/src/features/developer-apps/`. The service calls the
plugin's server-only admin endpoints (`adminCreateOAuthClient`,
`adminUpdateOAuthClient`, `adminUnlinkClientResource`) and `rotateClientSecret`
and `deleteOAuthClient`, with the user's headers.

`clientPrivileges` can't tell those calls from a browser's: both carry the
user's session. So the API marks its own calls
(`apps/api/src/auth/oauth-server-calls.ts`): a random secret, made when the
process starts, is sent in the `x-guallet-server-call` header. It never leaves
the process. `clientPrivileges` allows `read` to anyone (the consent page reads
client details) and every other action only with the marker.
`resourcePrivileges` does the same for linking a client to a resource. A
browser calling `/auth/oauth2/create-client` gets `401`, and the admin
endpoints aren't served over HTTP.

Every new client is created with `require_pkce: true`, `skip_consent: false`,
the authorization code and refresh token grants, the API scopes, and a link to
`API_RESOURCE_URL`. The `mcp` plugin links every new client to the MCP
resource as well, so the service unlinks it straight away; if anything fails
after the client was created, it deletes the client again. Developer apps therefore can't get `guallet:read` tokens.
Confidential apps use `client_secret_basic`; public apps use `none`. The
redirect URI rules (https for confidential apps; loopback or custom schemes
too for public ones) are the plugin's.

A user can have at most 10 apps (`MAX_DEVELOPER_APPS_PER_USER`). The list
shows only clients linked to the API resource, so MCP clients registered
through CIMD or dynamic registration don't appear.

| Endpoint                                | Purpose                                                     |
| --------------------------------------- | ----------------------------------------------------------- |
| `GET /developer/apps`                   | The user's own clients                                      |
| `GET /developer/apps/settings`          | Whether users can register apps (`API_RESOURCE_URL` is set) |
| `POST /developer/apps`                  | Create; the response holds the secret **once**              |
| `GET /developer/apps/:clientId`         | Details                                                     |
| `PATCH /developer/apps/:clientId`       | Name, URLs, redirect URIs                                   |
| `POST /developer/apps/:clientId/secret` | Rotate secret (old one stops working at once)               |
| `DELETE /developer/apps/:clientId`      | Delete; cascades to tokens and consents                     |

Self-service apps are **unverified**. The consent page says so. It shows the
app's name, the redirect host, the owner's display name ("created by …"), and
every requested scope in plain words. No remote logo is loaded (see
[mcp-server.md](mcp-server.md#known-limitations)).

## Connected apps and personal tokens (user settings)

| Endpoint                                 | Purpose                                                              |
| ---------------------------------------- | -------------------------------------------------------------------- |
| `GET /connected-apps`                    | One row per app: scopes, resources (API, MCP), redirect hosts, dates |
| `GET /connected-apps/app-info?clientId=` | The app's name, links and creator, for the consent page              |
| `DELETE /connected-apps?clientId=`       | Revoke: delete the consents and the refresh and access tokens        |
| `GET /personal-tokens`                   | Name, prefix, scopes, created, expires, last used                    |
| `POST /personal-tokens`                  | Create; the response holds the token **once**                        |
| `DELETE /personal-tokens/:id`            | Revoke                                                               |

Connected apps are revoked per app. The provider keeps one consent per client
and user and widens it when the app asks for more. This also covers MCP
connections, which before could only be revoked in the database. The client ID
is a query parameter because an MCP client's can be a URL.

Revoking deletes the consent and the app's refresh and access tokens for that
user in one transaction. The API, the MCP server and the userinfo endpoint
(`user-info-consent.plugin.ts`) check the consent on every call, so they
refuse the app at once. The tokens are deleted rather than marked as revoked:
the provider takes the use of a revoked refresh token for theft and deletes
every token of that app and user, including those of a later connection.

The app details endpoint lets any signed-in user read a client's public
details, because the consent page needs them before consent exists. It returns
no secrets or redirect URIs, and only enabled clients.

"Last used" is stored per user and app in `oauth_app_usage`.
`OAuthAppUsageRecorder` (`apps/api/src/auth/`) is called by `ApiAuthGuard` and
by the MCP endpoints' guard once a token is accepted. It writes at most once
every five minutes per consent and API instance, without delaying the request,
so the time is accurate to about five minutes. A new consent, after the user
disconnects and connects the app again, is always written at once. Calls to
Better Auth's userinfo endpoint don't count. Disconnecting an app deletes the
row, and a time from before the current consent isn't shown. Personal
tokens already write on every request for their rate limit (see above).

## Webapp

- **Settings → Connected apps** (`/settings/connected-apps`, implemented):
  list, permissions, and disconnect.
- **Settings → API tokens** (`/settings/api-tokens`, implemented): personal
  tokens; create with name, access per resource and expiry, copy once, list
  and revoke.
- **Settings → Developer apps** (`/settings/developer-apps`, implemented):
  register, edit, rotate the secret, delete; the secret is shown once.
- **Consent page** (implemented): per-scope descriptions, reads first and
  writes under "It will also be able to", the "unverified app" notice with the
  creator's name and the app's links, and a note when write access is asked.
- Scope descriptions live in `features/oauth/models/oauthScopes.ts`, so the
  consent page and Connected apps use the same wording.

Mobile can show Connected apps later. Developer settings stay web-only.

## OpenAPI and docs

- The document served at `/docs` has an `oauth2` scheme (authorization code,
  with the scopes) and a `personal-token` bearer scheme.
- `@ApiScopes` also applies `@ApiSecurity` for both schemes, so the contract
  shows which endpoints accept tokens. OpenAPI 3.0 allows scopes only on
  OAuth schemes, so a personal token needs the scopes listed under `oauth2`.
- The developer guide is the [API section of the docs site](../apps/docs/docs/api/overview.md):
  registering an app, the authorization flow, scopes, token refresh, PATs,
  rate limits and errors.
- Add Bruno requests for the new endpoints and an example bearer-token call.

## Configuration

| Variable           | Purpose                                                          |
| ------------------ | ---------------------------------------------------------------- |
| `API_RESOURCE_URL` | Public API base URL; audience of API tokens; enables the feature |
| `WEBAPP_URL`       | Sign-in and consent pages (already used by MCP)                  |

The cap of 10 apps per user is a constant (`MAX_DEVELOPER_APPS_PER_USER`), not
a variable.

## Implementation phases

1. **Auth core.** Multi-resource provider config, shared `AccessTokenVerifier`,
   `ApiAuthGuard`, `@ApiScopes`, `UserPrincipal.auth`, and tests for the guard
   (default-deny, insufficient scope, revoked consent, wrong audience, MCP
   token rejected by the API, mixed cookie + bearer).
2. **Personal tokens.** `@better-auth/api-key`, the `/personal-tokens`
   endpoints, the migration, the settings UI. This is the quickest way to
   exercise the guard end to end.
3. **Scope rollout.** `@ApiScopes` on the reviewed endpoints, reads and
   writes, a contract test that pins the list of token routes, and token rate
   limits. The e2e suite is not run in CI, so endpoints were checked with a
   personal token against a local API instead.
4. **Developer apps and connected apps.** The Nest endpoints with the
   server-call marker, consent page changes, settings UI, developer guide.
   Checked end to end against a local API: registering, the consent flow,
   token calls, rotating the secret, disconnecting and deleting.
5. **Later.** Done: idempotency keys, "last used" for connected apps. To do:
   app webhooks, CORS for SPAs, app verification, per-app usage view.

Each phase follows the data-flow contract: API, `guallet-api-client`,
`guallet-api-react`, then the webapp.

## Open questions

- Should a `write` scope imply `read` to keep consent screens shorter?
- Should a user see who else has authorised their app (install count), and can
  the owner revoke all users' tokens at once (for example, after a leak)?
- Lifetime of refresh tokens for apps that are not used for a long time.
- CORS for browser-only apps.
- Should apps be able to read notifications or receive webhooks?
