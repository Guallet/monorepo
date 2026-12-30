---
title: OAuth apps
description: Build an app that other people connect to their Guallet account.
---

OAuth apps are for software that other people connect to their own accounts. For a
script that only reads your own data, a
[personal token](personal-tokens.md) is simpler.

## Register an app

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

## Authorization code flow with PKCE

Every app uses the authorization code flow with PKCE (`S256`). Server apps
use PKCE as well as their secret.

```mermaid
sequenceDiagram
  actor U as User
  participant Y as Your app
  participant W as Guallet webapp
  participant A as Guallet API
  U->>Y: Connect Guallet
  Y->>A: GET /auth/oauth2/authorize (PKCE challenge)
  A->>W: Sign in and consent
  U->>W: Allow
  W-->>Y: Redirect with code and state
  Y->>A: POST /auth/oauth2/token (code, verifier)
  A-->>Y: Access token, refresh token
  Y->>A: GET /accounts (Bearer)
  A-->>Y: The user's accounts
```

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

## Refresh tokens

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

## Disconnection

Users see your app in **Settings → Connected apps** and can disconnect it at
any time. That revokes your refresh tokens and access tokens at once. Calls
answer `401`, and refreshing fails. Send the user through the authorization
flow again if they want to reconnect.
