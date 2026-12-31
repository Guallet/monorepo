---
title: Troubleshooting
description: Fixes for common problems with a self-hosted server.
---

Start with the API's log: `docker compose logs api`.

## The API stops when it starts

**The log names a missing variable.** Add it to `api.env` or `database.env`. The
database variables are in `database.env`, so an API that runs without Compose
needs them too.

**Password authentication failed.** `DATABASE_PASSWORD` must equal
`POSTGRES_PASSWORD`. PostgreSQL only reads `POSTGRES_PASSWORD` the first time it
starts. To change it later, change it inside PostgreSQL as well.

**Production needs `DATABASE_SSL_ENABLED=true`**, **`self-signed certificate`**,
**`unable to get local issuer certificate`** or **`does not match certificate's
altnames`.** The API can't verify the database. Follow
[Database TLS](configuration.md#database-tls), and use the host name of the
certificate as `DATABASE_HOST`.

**Redis doesn't start, or refuses the password.** Set `REDIS_PASSWORD` and
`REDISCLI_AUTH` in `database.env` to the same value, then run
`docker compose up -d` again. Redis doesn't start without a password.

## The webapp's build stops

**`VITE_API_URL is not set`.** Set it in `webapp.env`, and start Compose with
[`--env-file webapp.env`](docker.md#3-start-it).

## The webapp opens, but nothing loads

Open the browser's developer tools and look at the failed requests.

| What you see                     | Cause and fix                                                                                 |
| -------------------------------- | --------------------------------------------------------------------------------------------- |
| Requests go to the wrong address | `VITE_API_URL` was different during the build. Set it and rebuild the webapp                  |
| A CORS error                     | Add the webapp's exact origin to `ALLOWED_CORS_ORIGINS`, without a slash at the end or spaces |
| A content security policy error  | The API must use `https`, or be `http://localhost:5000`                                       |

## Signing in works, then I'm signed out

The browser dropped the session cookie, because it needs HTTPS. In most browsers
`localhost` is the exception. Check that `BETTER_AUTH_BASE_URL` is the public `https` address of
the API.

## Emails don't arrive

- Without `SMTP_HOST` no email is sent, and the log says so.
- For port 465 use `SMTP_SECURE=true`. For port 587 use `false`.
- If links are missing from emails, `WEBAPP_URL` is still a `localhost` address.

## An AI client can't connect

- `MCP_RESOURCE_URL` must be the same in `api.env` and `mcp.env`, and be the
  address that the client uses.
- `GUALLET_AUTH_ISSUER` must be the API's public address plus `/auth`.

## The health check fails, but everything works

It also checks internet access. See [Health](maintenance.md#health).

## Still stuck?

Search the [issues](https://github.com/Guallet/monorepo/issues) or open a new
one. Remove passwords, tokens and personal data from the logs you share. Report
security problems [in private](https://github.com/Guallet/monorepo/blob/develop/SECURITY.md).
