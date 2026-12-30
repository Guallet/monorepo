---
title: Background jobs
description: Queues, scheduled work, and how imports, bank sync and suggestions run.
---

Slow work runs in [BullMQ](https://docs.bullmq.io) queues on Redis. The workers
are part of the API process, so there is nothing else to deploy.

| Queue          | What it does                               |
| -------------- | ------------------------------------------ |
| Import         | Writes the rows of a CSV file              |
| Export         | Makes the file and emails it               |
| Bank sync      | Finds accounts, imports and syncs them     |
| Classification | Asks the suggestion service for categories |
| Health         | Lets the health check reach Redis          |

[Maintenance](../self-hosting/maintenance.md#scheduled-work) lists the scheduled
work.

## Bank sync

```mermaid
sequenceDiagram
  participant T as Daily schedule or user
  participant Q as Queue
  participant W as Worker
  participant P as Provider
  participant D as PostgreSQL
  T->>Q: Sync this connection
  Q->>W: Job, with ids only
  W->>D: Lock the connection, read credentials
  W->>P: Balances and transactions
  W->>D: Write balance and new transactions
  W->>D: Notify about uncategorised ones
```

- The lock keeps two jobs, or a job and a disconnect, from working on the same
  connection.
- Jobs hold ids, never credentials.
- The bank's balance always wins. The name, type and institution are the user's.

## Category suggestions

This one can't lose work when Redis goes down, so its queue starts in PostgreSQL.

```mermaid
flowchart TD
  tx[Transaction written<br/>by any path] -->|database trigger| outbox[(classification_work)]
  outbox -->|every 5 seconds| queue[Queue]
  queue --> worker[Worker]
  worker --> rule{A rule matches?}
  rule -- yes --> stop[Nothing to do]
  rule -- no --> ask[Ask the user's service]
  ask --> same{Still unchanged?}
  same -- yes --> save[(Save suggestion)]
  same -- no --> drop[Discard]
```

The trigger is in the same database transaction as the write, so every import path
is covered and a rolled back write queues nothing. Read the
[design](/design/transaction-classification) before you change how transactions,
categories or rules are written.
