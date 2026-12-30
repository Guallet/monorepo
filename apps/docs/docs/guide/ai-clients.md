---
title: Connect an AI client (MCP)
description: Let an AI app that supports the Model Context Protocol read your Guallet data.
---

If your AI app supports remote [MCP](https://modelcontextprotocol.io) servers, it
can read your Guallet data directly. Access is **read-only**.

:::note

The server you use must have the [MCP server](../self-hosting/mcp-server.md)
turned on. Its operator can give you the address. On your own computer it is
`http://localhost:5100/mcp`.

:::

## Connect

1. In your AI app, add a remote (streamable HTTP) MCP server with the address.
2. Guallet opens in your browser. Sign in, and check the app's name and the
   address it returns to. Anyone can choose any name for an app, so trust the
   address more.
3. Choose to allow it.

## What it can read

| Tool                    | Returns                                                   |
| ----------------------- | --------------------------------------------------------- |
| `get_profile`           | Your name, email and default currency                     |
| `list_accounts`         | Accounts with type, balance, currency and institution     |
| `list_categories`       | Categories                                                |
| `search_transactions`   | Transactions, by text, account, category, date and amount |
| `get_spending_summary`  | Income and spending by month, category or both            |
| `list_budgets`          | Budgets with the month's spending                         |
| `list_properties`       | Value, debt, equity and gain, without addresses or notes  |
| `list_saving_goals`     | Saving goals                                              |
| `list_regular_payments` | Regular payments                                          |

Unlike the [AI assistant](ai-assistant.md) inside Guallet, an AI client **can see
individual transactions**.

## Disconnect

Open **Settings → Connected apps** and disconnect it. Access stops straight away.
