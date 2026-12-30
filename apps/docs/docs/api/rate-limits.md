---
title: Rate limits
description: How many calls a token can make, and what to do when you reach the limit.
---

Token calls are counted per OAuth app and user, or per personal token:

| Kind                                | Limit per minute |
| ----------------------------------- | ---------------- |
| Reads (`GET`, `HEAD`, `OPTIONS`)    | 300              |
| Writes (every other method)         | 60               |
| Personal tokens, any method (extra) | 120              |

Over a limit, the API answers `429 Too Many Requests` with a `Retry-After`
header in seconds. Wait that long before you retry.
