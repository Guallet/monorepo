---
title: Privacy and your data
description: Where your data lives, what leaves Guallet, and how to delete it.
---

## Where your data lives

Your data is in the database of the Guallet server you use. If you
[host it yourself](../self-hosting/overview.md), that is your own machine.

Files you import also stay for a while in Redis, the server's job queue. Closing
your account removes them; if Redis is down at that moment, the server tries again
every hour.

Bank credentials, AI provider tokens and suggestion service credentials are
encrypted in the database. Guallet never shows them again after you save them.

## What leaves Guallet

Nothing goes to these services until you set them up:

| Service                                         | What it receives                                                               |
| ----------------------------------------------- | ------------------------------------------------------------------------------ |
| [Bank connections](bank-connections.md)         | Your provider credentials. Data comes in, not out                              |
| [AI assistant](ai-assistant.md)                 | Your chat messages, and a summary of your finances without single transactions |
| [Category suggestions](category-suggestions.md) | Masked descriptions, currency, direction and category names                    |
| [AI clients](ai-clients.md)                     | What the client asks for, single transactions included                         |
| [Connected apps](../api/oauth-apps.md)          | What you allowed on the consent screen                                         |

The operator of a server can also turn on error reporting. Ask them if you don't
run it yourself.

## Take your data with you

[Export](import-and-export.md#export) your transactions as CSV, OFX or JSON.

## Close your account

Open **Settings → Danger zone → Close account**, on the web or in the mobile app.
This permanently deletes your accounts, transactions, budgets, goals and
everything else in your account.
It can't be undone, so export first if you want a copy.
