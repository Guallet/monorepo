---
title: Bank connections
description: Connect your bank through Lunch Flow, BankSync, Synci or Nordigen with your own credentials.
---

Guallet reads your balances and transactions through an open banking provider.
You sign up with the provider yourself and give Guallet the key, so the provider
relationship, and any cost, is yours.

![The connections screen with the four supported providers](/img/screenshots/connections.webp)

## Choose a provider

| Provider                                | Coverage                                                                             | What Guallet needs       | Where you link your bank |
| --------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------ | ------------------------ |
| Lunch Flow                              | EEA, UK, US, Canada, Brazil, New Zealand and several countries in Asia (41 in total) | API key                  | In Lunch Flow            |
| BankSync                                | Australia, Canada, New Zealand, UK and US                                            | API key                  | In BankSync              |
| Synci                                   | EEA, UK and New Zealand                                                              | Personal access token    | In Synci                 |
| Nordigen (GoCardless Bank Account Data) | EEA and UK                                                                           | Secret ID and secret key | In Guallet               |

Coverage was checked in November 2026 and depends on your bank. You can have one
connection per provider.

## Connect

1. Open **Settings → Bank connections → Manage connections**, and choose
   **Set up** next to a provider.
2. Enter the credentials from your provider account. Guallet tests them, then
   saves them encrypted. They are never shown again.
3. With Nordigen, choose your country and bank, then approve access on the
   bank's website. You come back to Guallet afterwards. With the other
   providers, link your bank in their app first.
4. Choose which accounts to import.

The mobile app has the same steps in **Settings → Bank connections**.

```mermaid
sequenceDiagram
  actor You
  participant G as Guallet
  participant P as Provider
  participant B as Your bank
  You->>G: Enter provider credentials
  G->>P: Check credentials
  opt Nordigen
    You->>B: Approve read access
    B-->>G: Return to Guallet
  end
  G->>P: List accounts
  You->>G: Choose accounts
  G->>P: Read balances and transactions
  Note over G,P: Repeats every night
```

## Syncing

Connected accounts sync once a day, at 03:00 in the server's time zone. You can
start a sync yourself from the connection's page. You get a notification when a
nightly sync brings in transactions that need a category.

## When access expires

Banks limit how long a provider may read your data. When Guallet knows the date,
the account shows the days that are left. When it runs out, renew the access:
in Guallet for Nordigen, or in the provider's app for the others. Your history
stays where it is.

## Stop syncing

- **One account:** unlink it. The account and its transactions stay.
- **A whole provider:** disconnect it. Guallet deletes the saved credentials,
  and your accounts and transactions stay.
