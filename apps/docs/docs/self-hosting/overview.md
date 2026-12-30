---
title: Self-hosting Guallet
description: What you need to run your own copy of Guallet, and how its parts fit together.
---

You can run Guallet on your own computer or server. You keep the database, and
you choose which optional services to turn on.

## The parts

```mermaid
flowchart LR
  browser[Browser] --> webapp[Webapp<br/>static files, nginx]
  browser --> api[API<br/>NestJS]
  phone[Mobile app] --> api
  ai[AI client] -.-> mcp[MCP server<br/>optional]
  mcp -.-> api
  api --> pg[(PostgreSQL)]
  api --> redis[(Redis)]
  api -.-> smtp[SMTP server<br/>optional]
  api -.-> bank[Bank and AI providers<br/>set up by each user]
```

The webapp is only static files. The browser talks to the API directly, so
**both need an address the browser can reach**.

| Part       | Needed   | What it does                                                          |
| ---------- | -------- | --------------------------------------------------------------------- |
| Webapp     | Yes      | The user interface                                                    |
| API        | Yes      | Data, sign-in and background jobs. Updates the database schema itself |
| PostgreSQL | Yes      | All the data. Compose uses version 18                                 |
| Redis      | Yes      | Job queues, rate limits and temporary data. Compose uses version 8.4  |
| SMTP       | Optional | Emails: sign-in codes and links, password resets and exports          |
| MCP server | Optional | Lets [AI clients](mcp-server.md) read data                            |

## Without email

Without an SMTP server you can still register and sign in with a password. These
don't work: sign-in codes and links, password resets, and
[exports](../guide/import-and-export.md#export), which arrive by email.

## Choose your path

- **Try it:** [Docker Compose](docker.md) on your own computer.
- **Put it online:** also follow [Going to production](production.md).
- **Change the code:** use the
  [local development setup](../contributing/local-development.md) instead.
