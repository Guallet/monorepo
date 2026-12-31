---
title: Transactions and the inbox
description: Find, add and edit transactions, and give a category to new ones.
---

**Transactions** lists everything from all your accounts, newest first, with a
total for each day. Filter it by account, category and date.

![The transactions screen, grouped by day](/img/screenshots/transactions.webp)

Money in is positive and green. Money out is negative and red.

## Add or edit a transaction

Choose **Add transaction** for cash or for an account you track by hand.
Connected accounts sync on their own. A transaction has an account, a
description, an amount, a date, and optionally a category and notes.

Choosing an account in another currency changes the currency of the transaction,
but not its amount: Guallet doesn't convert it. Check the amount before you save.

Adding a transaction doesn't change the balance of its account. See
[balances of manual accounts](accounts.md#add-an-account-by-hand).

## The inbox

The inbox holds every transaction that has no category yet. The number next to
**Inbox** in the menu is how many are waiting.

![The inbox: one transaction with a category suggested by a rule, three without](/img/screenshots/inbox.webp)

For each transaction, Guallet looks for a suggestion in this order:

```mermaid
flowchart TD
  t[Transaction without a category] --> r{Does a rule match?}
  r -- yes --> s1[Suggest the rule's category]
  r -- no --> c{Suggestion service<br/>connected?}
  c -- yes --> s2[Suggest its best category,<br/>if it is a clear winner]
  c -- no --> m[No suggestion]
  s1 --> you[You confirm or choose another]
  s2 --> you
  m --> you
```

**Nothing is categorised until you say so.** Choose **Confirm** to accept a
suggestion, or the edit button to pick another category.

- [Rules](categories-and-rules.md#rules) are the usual way to get suggestions.
- [Category suggestions](category-suggestions.md) are an optional extra.
