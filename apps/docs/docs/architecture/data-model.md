---
title: Data model
description: The main tables and how they relate.
---

The schema is made of TypeORM entities plus the tables of Better Auth.
[Migrations](../contributing/local-development.md#database-migrations) run when
the API starts.

## Money

```mermaid
erDiagram
  users ||--o{ accounts : owns
  users ||--o{ categories : owns
  users ||--o{ budgets : owns
  users ||--o{ saving_goals : owns
  users ||--o{ regular_payments : owns
  users ||--o{ properties : owns
  users ||--o{ categorization_rules : owns
  institutions |o--o{ accounts : "holds"
  properties |o--o{ accounts : "mortgages"
  properties ||--o{ property_valuations : "valued by"
  accounts ||--o{ transactions : contains
  categories |o--o{ transactions : classifies
  categories |o--o{ categories : "parent of"
  budgets }o--o{ categories : covers
  categorization_rules }o--|| categories : suggests
```

- **Transactions have no owner column.** They belong to a user through their
  account, so queries join `accounts`.
- **An empty `categoryId` means "in the inbox".** Deleting a category empties it.
- **`transactions.revision`** goes up when something that matters for
  categorisation changes, so an old suggestion can't be applied to a changed
  transaction.
- **A mortgage links to one property at most**, through `accounts.propertyId`.
  Only `PropertiesService` writes it.
- **Saving goals** keep the ids of their accounts in an array.

## Bank connections

```mermaid
erDiagram
  users ||--o{ user_credentials : "keeps encrypted"
  users ||--o{ bank_connections : has
  bank_connections ||--o{ bank_authorizations : "approved by"
  users ||--o{ connected_accounts : links
  accounts ||--o| connected_accounts : "synced by"
```

`connected_accounts` ties a Guallet account to the provider's one. It is unique
per user, provider and remote account, so importing twice makes no duplicates.
Credentials are in their own table.

## Category suggestions

```mermaid
erDiagram
  users ||--o| decision_connections : configures
  transactions ||--o{ classification_work : queues
  transactions ||--o{ transaction_suggestions : receives
  categories ||--o{ transaction_suggestions : proposes
```

`classification_work` is an outbox that database triggers fill. See
[Background jobs](background-jobs.md#category-suggestions).

## Access and AI

| Tables                                                  | What they hold                                |
| ------------------------------------------------------- | --------------------------------------------- |
| `session`, `auth_accounts`, `verification`              | Sign-in, from Better Auth                     |
| `apikey`                                                | Personal access tokens, hashed                |
| `oauthClient`, `oauthConsent` and other `oauth*` tables | OAuth apps, consents and tokens               |
| `api_idempotency_keys`                                  | Answers of token writes, for 24 hours         |
| `ai_provider_connections`, `ai_agents`                  | AI providers and agents of each user          |
| `ai_chat_sessions`, `ai_chat_messages`                  | Chats, deleted 30 days after the last message |
| `notifications`                                         | Messages shown under the bell                 |

## Deleting a user

Tables with an owner have a foreign key to `users` that cascades. Closing an
account deletes the transactions first, then the user, and the rest follows. Data
in Redis is removed on the `user.deleted` event.
