# Guallet MCP server

A [Model Context Protocol](https://modelcontextprotocol.io) server that gives
AI clients read-only access to a user's Guallet data. Users connect it with
OAuth: the Guallet API is the authorization server, and sign-in and consent
happen in the webapp. See [docs/mcp-server.md](../../docs/mcp-server.md) for the
design.

## Run locally

1. Enable MCP in the API (`apps/api/.env`):

   ```bash
   MCP_RESOURCE_URL="http://localhost:5100/mcp"
   MCP_INTERNAL_API_KEY="<openssl rand -base64 32>"
   WEBAPP_URL="http://localhost:3000"
   ```

2. Configure this app:

   ```bash
   cp mcp.env.sample apps/mcp/.env   # use the same key as the API
   ```

3. Start the API, the webapp and this server:

   ```bash
   pnpm --filter api dev
   pnpm --filter webapp dev
   pnpm --filter mcp dev
   ```

4. Add `http://localhost:5100/mcp` as a remote (streamable HTTP) MCP server in
   your client. It will open the Guallet sign-in page on first use.

With Docker, create `mcp.env` and start it with
`docker compose --env-file webapp.env --profile mcp up`. Compose sets `GUALLET_AUTH_ISSUER` to `http://localhost:5000/auth`;
export `GUALLET_AUTH_ISSUER` with your public API URL + `/auth` when the API is
served elsewhere.

## Commands

```bash
pnpm --filter mcp dev        # run from source with file watching
pnpm --filter mcp build      # compile to dist/
pnpm --filter mcp start      # run the compiled server
pnpm --filter mcp test       # Vitest
pnpm --filter mcp lint
pnpm --filter mcp typecheck
```

## Endpoints

| Path                                            | Purpose                     |
| ----------------------------------------------- | --------------------------- |
| `POST /mcp`                                     | MCP endpoint (Bearer token) |
| `GET /.well-known/oauth-protected-resource/mcp` | RFC 9728 resource metadata  |
| `GET /health`                                   | Health check                |
