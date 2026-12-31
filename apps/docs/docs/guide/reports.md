---
title: Reports
description: The cash flow, money flow and mobile monthly reports.
---

Both reports leave currencies separate and depend on your categories, so
[empty your inbox](transactions.md#the-inbox) first.

## Cash flow

A table of one year: a row for each category, a column for each month. Expand a
parent to see its categories. Filter by account, category and dates.

If you have several currencies there is a table for each one, starting with your
default currency. Guallet doesn't convert or add them together.

![The cash flow report](/img/screenshots/cashflow.webp)

Use it to compare months and to choose [budget](budgets.md) limits.

## Money flow

A diagram of one period, from where money came in to where it went. What you
didn't spend shows as **Left over**. If you spent more than came in, the
difference shows as **Shortfall**.

![The money flow report as a Sankey diagram](/img/screenshots/money-flow.webp)

**Level 1** shows parent categories and **Level 2** shows the ones inside them.
**View category amounts** opens the same data as a table.

## Monthly report on mobile

In the mobile app, open **View reports** on the dashboard. It shows one
calendar month, in UTC, and starts with the last full month. You can also
choose the current month, which includes transactions dated later in it.

- **Spending** and **Income** show a ring chart and a row for each category,
  with its amount and share. Tap a parent to see the categories inside it.
- **Cash flow** shows income, expenses and the difference between them.
- **Filters** choose accounts and categories. Choosing a parent includes the
  categories inside it.

Income adds up the amounts that came in and expenses the amounts that went out,
so refunds count as income. Transfers between your accounts count on both
sides. Transactions without a category show as **Untagged**.

Each currency has its own report; if you have more than one, choose it at the
top. Transactions in a currency the app doesn't support are left out, and the
report says how many.
