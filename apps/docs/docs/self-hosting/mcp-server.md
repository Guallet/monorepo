---
title: MCP server
description: Turn on the optional server that lets AI clients read Guallet data.
---

The MCP server lets AI clients that support the
[Model Context Protocol](https://modelcontextprotocol.io) read a user's data,
once that user signs in and approves it. It can't change anything. It is off by
default.

[Connect an AI client](../guide/ai-clients.md) explains the users' side.

## Turn it on

1. In `api.env`, set the address and a secret of at least 32 characters:

   ```ini title="api.env"
   MCP_RESOURCE_URL="http://localhost:5100/mcp"
   MCP_INTERNAL_API_KEY="a generated secret"
   WEBAPP_URL="http://localhost:3000"
   ```

2. Create `mcp.env` and give it the same address and secret:

   ```bash
   cp mcp.env.sample mcp.env
   ```

3. Start Compose with the `mcp` profile:

   ```bash
   docker compose --env-file webapp.env --profile mcp up -d --build
   ```

4. Check that `http://localhost:5100/health` answers.

## On a public server

Give the MCP server its own HTTPS address, and use public addresses:

| Where                       | Variable              | Example                        |
| --------------------------- | --------------------- | ------------------------------ |
| `api.env` and `mcp.env`     | `MCP_RESOURCE_URL`    | `https://mcp.example.com/mcp`  |
| The shell that runs Compose | `GUALLET_AUTH_ISSUER` | `https://api.example.com/auth` |

Compose sets `GUALLET_AUTH_ISSUER` for the container, and that wins over
`mcp.env`. Export the variable before you start it; a `.env` file isn't read when
you use `--env-file`.

## How access works

```mermaid
sequenceDiagram
  participant C as AI client
  participant M as MCP server
  participant A as API
  actor U as User
  C->>M: Call without a token
  M-->>C: 401, and where to sign in
  C->>A: Ask for authorisation
  A->>U: Sign in and consent, in the webapp
  U-->>C: Code, exchanged for a token
  C->>M: Call with the token
  M->>A: Internal key + user's token
  A->>A: Check token and consent
  A-->>C: The user's data, through the MCP server
```

The internal key alone reads nothing: the API also checks the user's token and
that they still allow the app. Even so, keep `/internal/*` off the internet, as
the [example proxy](production.md#use-https) does.

The [MCP design document](/design/mcp-server) has the details.
