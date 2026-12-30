---
title: Accounts
description: Add bank accounts, cards, savings, loans, mortgages and pensions.
---

An account is anything with a balance. Guallet groups accounts by type and adds
them up into your net worth.

![The accounts screen, with net worth, assets, liabilities and accounts by type](/img/screenshots/accounts.webp)

## Account types

| Type            | Use it for                      | Its balance is usually |
| --------------- | ------------------------------- | ---------------------- |
| Current account | Everyday spending and income    | Positive               |
| Savings account | Savings pots and ISAs           | Positive               |
| Credit card     | Cards you pay off               | Negative               |
| Investment      | Brokers and investment ISAs     | Positive               |
| Pension         | Pensions and retirement pots    | Positive               |
| Mortgage        | A loan on a property            | Negative               |
| Loan            | Personal, student and car loans | Negative               |
| Other           | Cash, crypto or anything else   | Either                 |

Money you owe is a negative balance. Mortgages can be linked to a
[property](properties.md) to see your equity.

## Add an account by hand

1. Open **Accounts → Add account** and choose **Add manually**.
2. Choose the type.
3. Enter a name, currency and current balance. The institution and the extra
   details, such as an interest rate or credit limit, are optional.
4. Turn on **Create an opening balance transaction** if you want the starting
   balance to appear in your transactions.

:::note[Balances of manual accounts]

Adding a transaction doesn't change the balance of its account. When the balance
changes, edit the account. You can record a transaction for the difference at
the same time, so your history still adds up.

:::

## Connected accounts

An account that comes from a [bank connection](bank-connections.md) gets its
balance and currency from the bank at every sync. The name, type and institution
are yours to change, and a sync never overwrites them.

## Institutions

An institution is the bank or company behind an account. Guallet has a shared
list to choose from, and you can add your own under **Settings → Institutions**.

## Net worth and currencies

Net worth is the sum of all account balances plus the value of the properties
you still own. Each currency has its own total. Guallet doesn't use exchange
rates, so a total in euros is never mixed into one in pounds.

## Delete an account

Open the account and use its danger zone. This deletes the account **and all its
transactions**, and takes it out of your saving goals. It can't be undone, so
[export](import-and-export.md#export) first if you want a copy.

If the account is connected to a bank and you only want it to stop updating,
[stop syncing it](bank-connections.md#stop-syncing) instead. If a
sync is running, the delete waits until it finishes.
