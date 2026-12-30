---
title: Going to production
description: Put Guallet online safely, with HTTPS, closed ports and backups.
---

Guallet holds financial data. Before you put it on the internet, follow every
step here.

## The setup

```mermaid
flowchart LR
  internet((Internet)) -->|HTTPS| proxy[Reverse proxy<br/>ends TLS]
  subgraph server[Your server]
    proxy -->|app.example.com| webapp[Webapp :3000]
    proxy -->|api.example.com| api[API :5000]
    proxy -.->|mcp.example.com| mcp[MCP server :5100]
    api --> pg[(PostgreSQL)]
    api --> redis[(Redis)]
    mcp -.-> api
  end
```

## Use HTTPS

HTTPS isn't optional. Session cookies are marked `Secure`, so browsers drop them
on plain HTTP and nobody can sign in. The webapp's security policy also only
allows it to call an `https` API, or `http://localhost:5000`.

Put a reverse proxy with a certificate in front. With
[Caddy](https://caddyserver.com), which gets certificates by itself:

```text title="Caddyfile"
app.example.com {
  reverse_proxy localhost:3000
}

api.example.com {
  @internal path /internal/*
  respond @internal 404
  reverse_proxy localhost:5000
}

# Only with the MCP server
mcp.example.com {
  reverse_proxy localhost:5100
}
```

`/internal/*` is only for the MCP server, which reaches the API directly.

## Set the public addresses

```ini title="api.env"
BETTER_AUTH_BASE_URL="https://api.example.com"
WEBAPP_URL="https://app.example.com"
ALLOWED_CORS_ORIGINS="https://app.example.com"
```

```ini title="webapp.env"
VITE_API_URL="https://api.example.com"
```

Then build again, because the webapp's address is part of its files. Compose sets
`ENVIRONMENT` to `production` itself.

## Close the open ports

The Compose file opens the ports of the webapp, the API and the MCP server to the
network, and Docker's port rules can bypass a firewall such as `ufw`. To leave
only the proxy open, create this file next to
`docker-compose.yml`:

```yaml title="docker-compose.override.yml"
services:
  api:
    ports: !override
      - '127.0.0.1:5000:5000'
  webapp:
    ports: !override
      - '127.0.0.1:3000:8080'
  mcp:
    ports: !override
      - '127.0.0.1:5100:5100'
```

Compose picks it up on its own. `!override` needs Compose 2.24.4 or later.
PostgreSQL, Redis and pgAdmin already accept connections from the server only. To
use pgAdmin, open an SSH tunnel to port 5050.

## Checklist

- [ ] Every secret is generated, and different from the samples.
- [ ] `DATABASE_CREDENTIALS_ENCRYPTION_KEY` is saved outside the server.
- [ ] HTTPS works for the webapp and the API.
- [ ] Only ports 80 and 443 are open.
- [ ] [Email](configuration.md#email) works. Try a password reset.
- [ ] `https://api.example.com/health` answers `200`.
- [ ] [Backups](maintenance.md#back-up) run, and you have restored one.

## Who can register

Anyone who can open the webapp can create an account, and there is no setting to
close registration. If the server is only for you, put it behind a VPN or a proxy
that asks for a login.
