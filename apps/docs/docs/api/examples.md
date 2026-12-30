---
title: Examples
description: Small scripts to read accounts, page through transactions and add one.
---

These use a [personal token](personal-tokens.md) from the environment:

```bash
export GUALLET_API="https://api.guallet.example"
export GUALLET_TOKEN="gua_pat_…"
```

## List your balances

Scope: `accounts:read`.

```bash
curl -s "$GUALLET_API/accounts" \
  -H "Authorization: Bearer $GUALLET_TOKEN" |
  jq -r '.[] | "\(.name)\t\(.balance.amount) \(.currency)"'
```

## Read every transaction of a year

Scope: `transactions:read`. The list comes in pages.

```js title="transactions.mjs"
const { GUALLET_API, GUALLET_TOKEN } = process.env;
const pageSize = 200;

async function getPage(page) {
  const query = new URLSearchParams({
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    page,
    pageSize,
  });
  const response = await fetch(`${GUALLET_API}/transactions?${query}`, {
    headers: { Authorization: `Bearer ${GUALLET_TOKEN}` },
  });

  if (response.status === 429) {
    const seconds = Number(response.headers.get('retry-after') ?? 60);
    await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
    return getPage(page);
  }
  if (!response.ok) throw new Error(`Guallet answered ${response.status}`);
  return response.json();
}

const all = [];
for (let page = 1; ; page += 1) {
  const { transactions } = await getPage(page);
  all.push(...transactions);
  if (transactions.length < pageSize) break;
}
console.log(`${all.length} transactions`);
```

Run it with `node transactions.mjs`. You can also filter with `accounts` and
`categories`, each a list of ids separated by commas.

## Add a transaction

Scope: `transactions:write`. With `transactions:read` too, the answer is the full
transaction. Without it, only its id.

```bash
# A new key for each new transaction
KEY=$(uuidgen)

curl "$GUALLET_API/transactions" \
  -H "Authorization: Bearer $GUALLET_TOKEN" \
  -H "Idempotency-Key: $KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "accountId": "ACCOUNT_ID",
    "description": "Coffee",
    "amount": -3.4,
    "date": "2026-12-30"
  }'
```

To retry after a lost answer, run only the `curl` command again, so it sends the
**same** key. See
[Retry writes safely](idempotency.md).

Adding a transaction doesn't change the account's balance.

## More requests

The repository has a [Bruno](https://www.usebruno.com) collection with requests
for most features, in
[`apps/api/bruno`](https://github.com/Guallet/monorepo/tree/develop/apps/api/bruno).
