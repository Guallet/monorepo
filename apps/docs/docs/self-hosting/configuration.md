---
title: Configuration
description: Every environment variable of the API, webapp and MCP server.
---

Guallet is configured with environment variables. The repository has a sample
file for each part.

| Part               | Sample                | With Docker    | From source        |
| ------------------ | --------------------- | -------------- | ------------------ |
| Database and Redis | `database.env.sample` | `database.env` | `.env`             |
| API                | `api.env.sample`      | `api.env`      | `apps/api/.env`    |
| Webapp             | `webapp.env.sample`   | `webapp.env`   | `apps/webapp/.env` |
| MCP server         | `mcp.env.sample`      | `mcp.env`      | `apps/mcp/.env`    |

The API checks its variables when it starts. If one is missing or wrong, it
stops and names it.

## API

### Server and addresses

| Variable               | Default       | Description                                                                                |
| ---------------------- | ------------- | ------------------------------------------------------------------------------------------ |
| `ENVIRONMENT`          | `development` | `development` or `production`                                                              |
| `PORT`                 | `5000`        | Port the API listens on                                                                    |
| `BETTER_AUTH_BASE_URL` | Required      | Public URL of the API, for example `https://api.example.com`                               |
| `WEBAPP_URL`           |               | Public URL of the webapp. Used for links in emails, and required for MCP and external apps |
| `ALLOWED_CORS_ORIGINS` |               | Webapp origins that may call the API, separated by commas without spaces                   |

### Secrets

| Variable                              | Default  | Description                                                                           |
| ------------------------------------- | -------- | ------------------------------------------------------------------------------------- |
| `BETTER_AUTH_SECRET`                  | Required | Signs sessions                                                                        |
| `DATABASE_CREDENTIALS_ENCRYPTION_KEY` | Required | Encrypts saved bank and AI credentials. 32 bytes in base64: `openssl rand -base64 32` |

:::danger

If you lose or change `DATABASE_CREDENTIALS_ENCRYPTION_KEY`, the saved
credentials can't be read any more, and every user has to enter theirs again.

:::

### Database and Redis

| Variable                     | Default     | Description                                                                            |
| ---------------------------- | ----------- | -------------------------------------------------------------------------------------- |
| `DATABASE_HOST`              | `localhost` | PostgreSQL host                                                                        |
| `DATABASE_PORT`              | `5432`      | PostgreSQL port                                                                        |
| `DATABASE_USERNAME`          | Required    | PostgreSQL user                                                                        |
| `DATABASE_PASSWORD`          | Required    | PostgreSQL password                                                                    |
| `DATABASE_NAME`              | Required    | Database name                                                                          |
| `DATABASE_SSL_ENABLED`       | `false`     | Encrypts the connection and [checks the server](#database-tls). Required in production |
| `DATABASE_SSL_CA`            |             | CA certificate of the database, as a file path or as PEM text                          |
| `DATABASE_ALLOW_UNENCRYPTED` | `false`     | Lets production connect without TLS. Only for a private network                        |
| `REDIS_HOST`                 | Required    | Redis host                                                                             |
| `REDIS_PORT`                 | `6379`      | Redis port                                                                             |
| `REDIS_PASSWORD`             |             | Redis password                                                                         |

Compose sets the hosts, the ports and TLS for you.

#### Database TLS

With `ENVIRONMENT=production` the API doesn't start without
`DATABASE_SSL_ENABLED=true`. It then only connects if the server's certificate is
valid, comes from a trusted authority and is for the name in `DATABASE_HOST`.
Migrations and scripts follow the same rules.

| Your database                                   | Settings                                                               |
| ----------------------------------------------- | ---------------------------------------------------------------------- |
| Bundled with Compose, or on your own computer   | None                                                                   |
| Has a certificate from a public authority       | `DATABASE_SSL_ENABLED=true`                                            |
| Has a certificate from the provider's authority | Also `DATABASE_SSL_CA`, with the CA certificate the provider publishes |
| Has a self-signed certificate                   | Also `DATABASE_SSL_CA`, with that certificate                          |
| On a private network, without TLS               | `DATABASE_ALLOW_UNENCRYPTED=true`                                      |

`DATABASE_SSL_CA` is the path of a PEM file the API can read, or the text of the
certificate in one line, with `\n` for line breaks. It can hold several
certificates, and replaces the public authorities. No setting skips the checks.

### Email

Without `SMTP_HOST`, Guallet sends no email and logs a warning.

| Variable      | Default | Description                                                     |
| ------------- | ------- | --------------------------------------------------------------- |
| `SMTP_HOST`   |         | SMTP server                                                     |
| `SMTP_PORT`   | `465`   | SMTP port. The sample file sets 587                             |
| `SMTP_SECURE` | `true`  | `true` for TLS from the start (465), `false` for STARTTLS (587) |
| `SMTP_USER`   |         | User name                                                       |
| `SMTP_PASS`   |         | Password                                                        |
| `EMAIL_FROM`  |         | Sender, for example `Guallet <guallet@example.com>`             |

### Sign in with Google

| Variable               | Description                            |
| ---------------------- | -------------------------------------- |
| `GOOGLE_CLIENT_ID`     | Client ID of a Google OAuth web client |
| `GOOGLE_CLIENT_SECRET` | Its secret                             |

Add `<BETTER_AUTH_BASE_URL>/auth/callback/google` to the client's authorised
redirect URIs.

### External apps and MCP

Both are off until you set their address.

| Variable               | Description                                                                                                 |
| ---------------------- | ----------------------------------------------------------------------------------------------------------- |
| `API_RESOURCE_URL`     | Public URL of the API. Lets users connect [OAuth apps](../api/oauth-apps.md). Needs `WEBAPP_URL`            |
| `MCP_RESOURCE_URL`     | Public URL of the [MCP endpoint](mcp-server.md). Needs `WEBAPP_URL` and must differ from `API_RESOURCE_URL` |
| `MCP_INTERNAL_API_KEY` | Secret shared with the MCP server, at least 32 characters                                                   |

### Category suggestions

These limit how the API calls the
[suggestion services](../guide/category-suggestions.md) that users set up.

| Variable                       | Default | Description                                                            |
| ------------------------------ | ------- | ---------------------------------------------------------------------- |
| `DECISION_ALLOW_HTTP`          | `false` | Allows services without TLS                                            |
| `DECISION_PRIVATE_TARGETS`     |         | Private addresses that may be called, as `host:port`. Empty means none |
| `DECISION_ALLOWED_HOSTS`       |         | If set, the only hosts that may be called                              |
| `DECISION_REQUEST_TIMEOUT_MS`  | `8000`  | From 100 to 30000                                                      |
| `DECISION_MAX_QUESTIONS`       | `24`    | Categories per request, from 1 to 24                                   |
| `DECISION_REQUESTS_PER_MINUTE` | `60`    | From 1 to 120                                                          |

:::warning

Users choose the address of their service, and the API calls it from your
network. Only list private targets that you trust every user to reach.

:::

### Monitoring

The API can report its errors to [Sentry](https://sentry.io), background jobs
and scheduled work included. It is off until you set a DSN.

| Variable                    | Default       | Description                                                    |
| --------------------------- | ------------- | -------------------------------------------------------------- |
| `SENTRY_DSN`                |               | DSN of a Sentry project for Node.js                            |
| `SENTRY_ENVIRONMENT`        | `ENVIRONMENT` | Environment shown in Sentry                                    |
| `SENTRY_RELEASE`            |               | Release shown in Sentry, for example a commit                  |
| `SENTRY_TRACES_SAMPLE_RATE` |               | Share of requests to trace, from 0 to 1. Empty means no traces |

Reports leave out request bodies, headers, cookies, query strings, database
values, AI messages and IP addresses. An error's own message is sent as it is.
Failed health checks are not reported.

## Webapp

| Variable              | Description                       |
| --------------------- | --------------------------------- |
| `VITE_API_URL`        | Public URL of the API             |
| `VITE_SENTRY_ENABLED` | `true` to report errors to Sentry |
| `VITE_SENTRY_DSN`     | Your Sentry DSN                   |

Reports leave out cookies, request bodies, query strings and IP addresses, and the
screen is not recorded.

:::note

These are built into the webapp's files. After a change, build the webapp again;
a restart isn't enough. They are visible to everyone, so never put a secret in
them.

:::

## MCP server

| Variable                 | Default      | Description                                                                 |
| ------------------------ | ------------ | --------------------------------------------------------------------------- |
| `PORT`                   | `5100`       | Port to listen on                                                           |
| `MCP_RESOURCE_URL`       | Required     | The same value as in the API                                                |
| `MCP_INTERNAL_API_KEY`   | Required     | The same value as in the API                                                |
| `GUALLET_API_URL`        | Required     | Where the MCP server reaches the API. It can be a private address           |
| `GUALLET_AUTH_ISSUER`    |              | `BETTER_AUTH_BASE_URL` plus `/auth`. Needed if `GUALLET_API_URL` is private |
| `API_REQUEST_TIMEOUT_MS` | `10000`      | From 100 to 60000                                                           |
| `SENTRY_DSN`             |              | Reports errors to this [Sentry](https://sentry.io) project. Empty means off |
| `SENTRY_ENVIRONMENT`     | `production` | Environment shown in Sentry                                                 |
| `SENTRY_RELEASE`         |              | Release shown in Sentry, for example a commit                               |

Reports leave out tool inputs and answers, access tokens, headers and IP
addresses.
