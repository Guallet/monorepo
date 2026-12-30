# Guallet API developer guide

This guide is for people who build apps and scripts that use the Guallet API
on behalf of a Guallet user. There are two ways in:

- **Personal access tokens** for your own scripts. You create one in
  **Settings → API tokens**, choose its scopes and expiry, and send it as a
  bearer token. There's no consent screen, and it only reaches your own data.
- **OAuth apps** for software that other people connect to their accounts.
  You register the app in **Settings → Developer apps**. Each user approves
  it on a consent screen, and it gets short-lived access tokens for that user.

The design, and the reasons behind it, are in
[external-apps.md](external-apps.md).

In the examples below, `https://api.guallet.example` stands for the API's
public URL (`API_RESOURCE_URL`) and `https://app.guallet.example` for the
webapp.

## Scopes

Every endpoint that accepts a token needs particular scopes. A `write` scope
doesn't include `read`, so ask for both when you need both. With only the
`write` scope, a write answers with just `{ "id": "…" }` instead of the full
record.

| Scope                | Gives access to                                      |
| -------------------- | ---------------------------------------------------- |
| `profile`, `email`   | Your profile (`GET /users`) and settings             |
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

Routes that return transactions under another resource, such as
`GET /accounts/:id/transactions`, also need `transactions:read`. The live
OpenAPI document at `/docs` shows each endpoint's scopes. The
`create_balance_transaction` option on accounts writes a transaction, so it also
needs `transactions:write`. So does `DELETE /accounts/:id`, because it deletes
the account's transactions too. An update that changes the currency as well
records no transaction, because the two balances can't be compared.

Currency codes are accepted in any case, and always saved and returned in upper
case.

The progress of a saving goal comes from the balances of its accounts, so it
also needs `accounts:read`. Without it, `currentAmount`, `progressPercentage`,
`isCompleted`, `isOverdue` and `remainingAmount` are `null`.

The debt and equity of a property come from the balances of its mortgages, so
they need `accounts:read` too. Without it, `mortgageDebt` and `equity` are
`null`. Sending `mortgageIds` also needs `accounts:read`. Every amount of a
property is an object with an `amount` and a `currency`, and all of them must be
in the same currency. A bank sync can still change the currency of a linked
mortgage: `mortgageDebt` and `equity` are then `null` too.

`GET /users` needs both `profile` and `email`. An OAuth app that also has
`openid` can read the user's email with `email` alone, from
`/auth/oauth2/userinfo`.

Some endpoints never accept a token, whatever its scopes. Among them are
signing in, passwords, sessions, OAuth apps, connected apps, personal tokens,
deleting the account, AI provider keys, open banking credentials, and full
data export and import.

## Personal access tokens

1. In the webapp, open **Settings → API tokens → Create token**.
2. Choose a name, the access for each resource, and an expiry (7, 30, 90 or
   365 days).
3. Copy the token. It starts with `gua_pat_` and is shown only once.

```bash
curl https://api.guallet.example/accounts \
  -H "Authorization: Bearer gua_pat_…"
```

A token acts as you, with the scopes you chose. Revoke it in the same screen
as soon as you no longer need it, or if it leaks.

## OAuth apps

### Register an app

Open **Settings → Developer apps → Register app**:

- **Name.** Users see it, with your name as its creator, on the consent
  screen.
- **App type.**
  - **Server app** (confidential) runs on a server that can keep a secret. It
    gets a client secret and authenticates with HTTP Basic
    (`client_secret_basic`). Its redirect URIs must use `https`.
  - **Public app** is a mobile, desktop or command-line app. It has
    no secret. Its redirect URIs can use `https`, a loopback address such as
    `http://127.0.0.1:8765/callback`, or the app's own scheme.
- **Redirect URIs.** One per line, up to 10. They're matched exactly.
- **Links** (optional): home page, privacy policy and terms, all `https`.
  The consent screen links to the privacy policy and terms.

After you register, the client ID is shown, and for a server app, the client
secret too. **The secret is shown only once.** Store it on your server. If
you lose it, create a new one from the app's page. The old secret stops
working straight away, and users stay connected.

You can register up to 10 apps. Guallet doesn't review them. The consent
screen calls your app unverified and shows your name.

Deleting an app disconnects every user straight away.

### Authorization code flow with PKCE

Every app uses the authorization code flow with PKCE (`S256`). Server apps
use PKCE as well as their secret.

The authorization server's metadata is at
`https://api.guallet.example/.well-known/oauth-authorization-server/auth`.

**1. Send the user to the authorization endpoint.**

```
https://api.guallet.example/auth/oauth2/authorize
  ?response_type=code
  &client_id=CLIENT_ID
  &redirect_uri=https%3A%2F%2Fyourapp.example%2Fcallback
  &scope=openid%20offline_access%20accounts%3Aread%20transactions%3Aread
  &state=RANDOM_STATE
  &code_challenge=BASE64URL_SHA256_OF_VERIFIER
  &code_challenge_method=S256
  &resource=https%3A%2F%2Fapi.guallet.example
```

`resource` must be the API's URL. That's the audience of the tokens you get.
The user signs in if needed, and sees the consent screen with each scope in
plain words. They can allow or deny.

**2. Handle the redirect.** Guallet redirects to your `redirect_uri` with
`code` and `state`, or with `error` if the user denied. Check that `state` is
the one you sent.

**3. Exchange the code for tokens.**

```bash
curl https://api.guallet.example/auth/oauth2/token \
  -u "CLIENT_ID:CLIENT_SECRET" \
  -d grant_type=authorization_code \
  -d code=CODE \
  -d redirect_uri=https://yourapp.example/callback \
  -d code_verifier=VERIFIER \
  -d resource=https://api.guallet.example
```

A public app leaves out `-u` and sends `client_id=CLIENT_ID` in the body
instead.

The response holds an `access_token` (a JWT that's valid for 15 minutes),
`expires_in`, `scope`, and a `refresh_token` if you asked for
`offline_access`.

**4. Call the API.**

```bash
curl https://api.guallet.example/accounts \
  -H "Authorization: Bearer ACCESS_TOKEN"
```

Send plain bearer tokens. The API doesn't accept DPoP-bound tokens, so don't
send a `DPoP` header when you request one.

### Refresh tokens

```bash
curl https://api.guallet.example/auth/oauth2/token \
  -u "CLIENT_ID:CLIENT_SECRET" \
  -d grant_type=refresh_token \
  -d refresh_token=REFRESH_TOKEN \
  -d resource=https://api.guallet.example
```

Refresh tokens rotate. Each refresh returns a new refresh token, and the old
one stops working. If an old refresh token is used again, Guallet treats that
as theft and revokes the whole chain, so the user has to connect again. Store
the new token before you use the new access token.

### Disconnection

Users see your app in **Settings → Connected apps** and can disconnect it at
any time. That revokes your refresh tokens and access tokens at once. Calls
answer `401`, and refreshing fails. Send the user through the authorization
flow again if they want to reconnect.

## Rate limits

Token calls are counted per OAuth app and user, or per personal token:

| Kind                                | Limit per minute |
| ----------------------------------- | ---------------- |
| Reads (`GET`, `HEAD`, `OPTIONS`)    | 300              |
| Writes (every other method)         | 60               |
| Personal tokens, any method (extra) | 120              |

Over a limit, the API answers `429 Too Many Requests` with a `Retry-After`
header in seconds. Wait that long before you retry.

## Retrying writes safely

A write can succeed even though you never got the response, for example after
a timeout. To retry without writing twice, send an `Idempotency-Key` header
with a new unique value, such as a UUID, for each write:

```bash
curl https://api.guallet.example/institutions \
  -H "Authorization: Bearer ACCESS_TOKEN" \
  -H "Idempotency-Key: 5f0c2c1e-8a53-4c0e-9d5b-0c7c3f1f8f0a" \
  -H "Content-Type: application/json" \
  -d '{"name": "My bank"}'
```

If you repeat the request with the same key, method, URL and body within 24
hours, you get the first response again, with `Idempotent-Replayed: true`, and
nothing is written. All `POST`, `PUT`, `PATCH` and `DELETE` endpoints that
accept tokens support it.

- **Keys** are 1 to 255 printable ASCII characters without spaces. They belong
  to one personal token, or to one app and user, so they can't clash with
  another caller's.
- **`409 Conflict` with `Retry-After`** means the first request is still
  running. Wait that long and retry with the same key. A `409` without
  `Retry-After` is the endpoint's own: the request conflicts with existing
  data, and the message says how.
- **`422 Unprocessable Entity`** with a message about the key means that you
  already used it for a different request, or that your token's scopes have
  changed since. Check whether the first request was saved before you repeat
  it with a new key.
- **Client errors** such as `400` and `404` are stored and replayed too. Fix
  the request and send it with a new key.
- **Errors that may not last** (`401`, `403`, `409`, `429` and `5xx`) aren't
  stored. Retry with the same key and the request runs again.
- A request that was cut off by a server crash holds its key for five minutes.
  After that, a retry runs it again. If the crash came right after the write
  was saved, that writes twice: check first if you got no answer for minutes.

## Errors

| Status | Meaning                                                                                                                                                                                                           |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `401`  | The token is missing, invalid, expired, revoked, or for another resource. `WWW-Authenticate: Bearer error="invalid_token"`. Refresh it, or reconnect.                                                             |
| `403`  | The token lacks a scope. `WWW-Authenticate: Bearer error="insufficient_scope", scope="…"` names the scopes needed. Refreshing doesn't help: ask the user for access again. Or the endpoint doesn't accept tokens. |
| `503`  | The API can't check tokens right now. Keep your tokens and retry shortly.                                                                                                                                         |
| `429`  | Rate limited. See `Retry-After`.                                                                                                                                                                                  |
| `400`  | The request body or query is invalid. The response says which field.                                                                                                                                              |
| `404`  | Not found, or not the user's.                                                                                                                                                                                     |

See [Retrying writes safely](#retrying-writes-safely) for `409` and `422` on
requests with an `Idempotency-Key`.
