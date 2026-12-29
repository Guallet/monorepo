# Transaction classification v1

Status: implemented for validation; provider accuracy has not been measured, so
make no quality claims.

## Behaviour

Settings → Category suggestions manages one Jev-compatible connection.
Saving an active connection tests it. Only failures the user must fix (`auth`,
`blocked`, `protocol`) save it inactive; a rate limit or brief outage during the
test keeps it on and the worker retries. The address is checked (and resolved)
before the test; if that fails the save is refused and nothing changes. Pausing saves without contacting the service. Tests use
their own request budget and neutral text only. Notes sharing is off by default.
Credentials omitted on update are retained, and reused (also by draft tests) only
for the same address and authentication type; unchanged credentials keep their
ciphertext. Switching authentication to `none` removes them. Custom headers are
restricted to `x-...key` and `x-...token` to exclude transport/routing headers.

For users with an active connection, new uncategorised transactions from manual
creation, bank upsert, CSV, JSON and OFE writes create durable work in the same
database transaction. Users without one get no background work; "Suggest
categories" queues the inbox once they connect. A transaction is never queued
twice for the same revision: work already queued (by ingestion or another run)
is shared, and run membership is stored separately, so every run reports
progress for all of its transactions. Rules come
first: the inbox evaluates the user's active rules live on every read and
returns the first match as `processedCategoryId`/`ruleId`, so rules work without
a provider. The worker skips transactions a rule already matches, so they never
reach the provider and no stored suggestion competes with the rule. `notes` is
supported by the rules engine. "Matches regex" patterns run in RE2 (`re2js`), whose
matching time is linear, so a user's pattern can't block the process. Never give one
to JavaScript's `RegExp`. The two engines read some of the same syntax differently, so
`to-re2-syntax.ts` parses each pattern as JavaScript (`regexpp`) and writes it again
for RE2 with the same meaning. It refuses what RE2 can't do: lookaheads,
backreferences and repeats over 1000. Saving such a
pattern answers 400 with `patternErrors` (the condition's index and the reason). A
stored one never matches, and its condition carries the reason in `patternProblem`,
which the webapp shows on the rule. A malformed stored rule is logged and skipped on both paths. Remaining work uses
bounded yes/no batches across all leaf categories, with direction as context and
no name-based category filtering. The request budget for all of a transaction's
batches is reserved before the first is sent, so a classification never stops
halfway; one needing more requests than the per-minute limit fails as a
configuration error. Before each batch the worker re-checks the transaction,
connection and rules, so a rule added meanwhile stops further sending. A batch
already on its way cannot be recalled; its result is discarded instead. Removing
the connection closes its queued work, so a replacement service only receives
what a new run sends it. Scores are estimates, not measured accuracy.

The inbox offers accept, choose another category, and dismiss. Accepted/corrected
feedback is committed atomically with the transaction update. Inbox runs visit
uncategorized transactions in UUID-ordered pages of 10,000, keeping a per-user
cursor so older backlogs continue across runs. A dismissed
fingerprint is not suggested again unless inputs/configuration change. Existing
inbox transactions can be submitted manually. Category/rule edits and
connection changes that affect what is sent or how results are judged (address,
model, authentication, credentials, thresholds, notes sharing) invalidate pending
results without automatically incurring new provider charges. Renaming, pausing
and resuming keep them.

Auto-apply, multiple choice, hierarchical selection, persistent decision caching,
mobile settings, bulk acceptance and automatic rule creation remain deferred.

## Persistence and delivery

The generated `AddTransactionClassification` migration adds connections,
suggestions, per-user configuration revisions, a durable work/outbox ledger, and
transaction revisions. Hand-authored PostgreSQL triggers supplement the generated
schema. Database foreign keys purge classification data on user deletion.

Triggers ensure all ingestion paths, including direct importer writes and
upserts, obey the same transaction boundary. Rolled-back writes publish nothing.
Classification-relevant transaction updates advance the transaction revision;
no-op and unrelated updates leave it unchanged. Changes to uncategorized inputs
also enqueue fresh work. Every relevant configuration mutation advances the
user's configuration revision. Workers validate both before persisting. HTTP
calls happen outside database transactions. Concurrent workers
serialize persistence with row locks and a unique pending-suggestion index.

The dispatcher re-delivers unfinished rows to BullMQ until terminal, with one
outstanding job per user and two workers. Each delivery handles at most ten
transactions, yielding after 15 seconds between transactions. Queue retention is not the idempotency
mechanism. Provider request budgets and cooldowns are stored in Redis. Retries
are bounded (three transient attempts, at most twenty rate-limit delays).
Unrecoverable protocol failures are terminal; authentication/address failures
disable the connection. Users can retry terminal work with a new inbox run.
A process crash after delivery or during HTTP leaves durable work for recovery.

## API and clients

- `GET/POST/PATCH/DELETE /decision-connections`: single connection, with GET
  returning zero or one item. Connection responses never include credentials.
- `POST /decision-connections/test`: test an unsaved payload.
- `POST /decision-connections/test-saved`: test saved credentials.
- `POST /classification/run`: exactly one of `{ scope: 'inbox' }` or
  `{ transactionIds: [...] }` (maximum 500 IDs; inbox cap 10,000). Returns a run
  identifier and aggregate counts. Empty inbox requests return 400.
- `GET /classification/runs/:id`: queued/processed/suggested/abstained/skipped/
  failed counts and completion. Runs are owner-scoped.
- `POST /classification/suggestions/:id/dismiss`: dismiss a pending suggestion.
- `GET /classification/stats`: review counts for suggestions created in the last
  30 days; acceptance rate is accepted / (accepted + rejected), null without
  reviews. This is not classification accuracy.

Inbox responses populate `processedCategoryId` and `ruleId` from live rule
matching, and add `suggestion` (a pending provider suggestion) only when no rule
matches. Shared client/hooks live in the `classification` domain. Category
updates distinguish omitted fields from explicit null (clear category).

## Validation

```bash
pnpm --filter api test
pnpm --filter webapp typecheck
pnpm lint
```

Unit tests cover the classification logic, connection handling and the HTTP
client: address policy, mixed DNS responses, pinned addresses, redirects,
upstream errors, size limits and total deadlines. There are no automated tests
against a real PostgreSQL or Redis, so verify migration rollback/reapply on an
isolated database, and review the migration's triggers whenever changing
transaction ingestion, category/rule writes or deletion.

The yes/no wire contract was checked against the
[Jev documentation](https://github.com/jev-ai/system-one-jev) and
[jevos documentation](https://github.com/feder-cr/jev). Provider-specific limits
and real-world accuracy must be validated for each deployment; defaults are
conservative local caps, not claims about provider capacity.
