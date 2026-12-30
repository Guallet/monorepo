---
title: What is Guallet?
description: Guallet is a free, open-source personal finance manager for the web and mobile that you can also host yourself.
---

Guallet is a free, open-source personal finance manager. It keeps your accounts,
transactions, budgets and saving goals in one place, on the web and on your
phone. You can use it with your bank, with files, or by hand, and you can run it
on your own server.

![The Guallet dashboard with net worth, income, spending, a balance trend and budgets](/img/screenshots/dashboard.webp)

## What you can do

| Area                                                            | What it gives you                                                         |
| --------------------------------------------------------------- | ------------------------------------------------------------------------- |
| [Accounts](accounts.md)                                         | Bank accounts, cards, savings, investments, pensions, loans and mortgages |
| [Bank connections](bank-connections.md)                         | Balances and transactions read from your bank every day                   |
| [Transactions](transactions.md)                                 | One list for all accounts, and an inbox for what needs a category         |
| [Categories and rules](categories-and-rules.md)                 | Categories in two levels, and rules that suggest them                     |
| [Budgets](budgets.md)                                           | Monthly spending limits for one or more categories                        |
| [Saving goals](saving-goals.md)                                 | A target amount and date, followed through your account balances          |
| [Subscriptions](subscriptions.md)                               | Bills, memberships and income that repeat                                 |
| [Properties](properties.md)                                     | Your home's value, mortgage debt and equity                               |
| [Reports](reports.md)                                           | Cash flow by month, and where your money goes                             |
| [AI assistant](ai-assistant.md) and [AI clients](ai-clients.md) | Questions about your finances, in Guallet or in your own AI app           |
| [Import and export](import-and-export.md)                       | CSV files in, and CSV, OFX or JSON files out                              |

## How it works

You bring transactions in, give them categories, and Guallet works out the rest.

```mermaid
flowchart LR
  bank[Bank connection] --> tx[Transactions]
  csv[CSV file] --> tx
  manual[Added by hand] --> tx
  tx --> inbox{Has a category?}
  inbox -- no --> review[Inbox: rules suggest,<br/>you confirm]
  inbox -- yes --> done[Categorised]
  review --> done
  done --> budgets[Budgets]
  done --> reports[Reports]
```

## Good to know

- **Guallet never moves money.** Bank connections only read balances and
  transactions.
- **Currencies stay separate.** Totals in different currencies are shown side by
  side and are never converted.
- **Your data is yours.** Export it or close your account at any time. See
  [Privacy and your data](privacy.md).

## Next steps

- New here? Follow [Getting started](getting-started.md).
- Want to run your own copy? Go to [Self-hosting](../self-hosting/overview.md).
- Building a script or an app? Go to the [API guide](../api/overview.md).
