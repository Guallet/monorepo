---
title: Architecture overview
description: The apps, packages and services that make up Guallet, and how they talk.
---

Guallet is one monorepo with pnpm workspaces and Turborepo. Everything is
TypeScript.

## The system

```mermaid
flowchart TB
  subgraph clients[Clients]
    webapp[Webapp<br/>React, Vite]
    mobile[Mobile<br/>Expo]
    scripts[Scripts and OAuth apps]
    ai[AI clients]
  end
  subgraph server[Server]
    api[API<br/>NestJS, Better Auth]
    mcp[MCP server]
    pg[(PostgreSQL)]
    redis[(Redis)]
  end
  subgraph external[Set up by each user]
    banks[Bank providers]
    models[AI providers]
    decision[Suggestion service]
  end
  webapp -->|session cookie| api
  mobile -->|session cookie| api
  scripts -->|access token| api
  ai -->|access token| mcp
  mcp -->|internal key + token| api
  api --> pg
  api --> redis
  api --> banks
  api --> models
  api --> decision
```

The API is the only part that touches the database. Everything else goes through
it.

## Apps

| App           | Built with                                      | More                                              |
| ------------- | ----------------------------------------------- | ------------------------------------------------- |
| `apps/api`    | NestJS, TypeORM, Better Auth, BullMQ            | [API](api.md)                                     |
| `apps/webapp` | Vite, React, TanStack Router and Query, Mantine | [Webapp](webapp.md)                               |
| `apps/mobile` | Expo, React Native, Expo Router                 | [Mobile](mobile.md)                               |
| `apps/mcp`    | MCP TypeScript SDK                              | [Design](/design/mcp-server)                      |
| `apps/docs`   | Docusaurus                                      | [Documentation](../contributing/documentation.md) |

What they share is in [packages](packages.md).

## Ideas behind the design

- **Users decide, Guallet suggests.** Rules and suggestion services never change
  a transaction by themselves.
- **Users bring their own providers.** Bank and AI credentials belong to each
  user and are encrypted.
- **Currencies are never mixed.** An amount always travels with its currency.
- **PostgreSQL is the source of truth.** Emptying Redis loses only work in
  progress, never saved data.
- **Every query is scoped to a user.** See [Security](security.md).
