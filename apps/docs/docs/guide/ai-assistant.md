---
title: AI assistant
description: Chat about your finances with a model from OpenAI, OpenRouter or Vercel AI Gateway.
---

The assistant answers questions such as "Which category did I spend the most on
last year?". It uses an AI provider that you choose and pay for.

## Set it up

1. Open **Settings**, go to the AI settings, and add a provider: **OpenAI**,
   **OpenRouter** or **Vercel AI Gateway**. You need an API token from it.
2. Create an agent: choose the provider and a model, give it a name, and
   optionally write a prompt with your preferences.
3. Open **AI assistant** and start a chat.

In the mobile app, the chats are in **Settings**, under **AI assistant**. Add the
provider and the agent on the web first.

Your token is stored encrypted. Guallet only shows its last characters.

## What the model sees

Each message sends the provider the recent messages of the chat and a summary of
your finances. The summary has:

- account names, types and balances;
- the value, debt and equity of the properties you own;
- income and spending per month, and per category, for the last 24 months;
- your budgets, saving goals and regular payments.

The summary never has single transactions, addresses or notes. Anything you type
in the chat is sent as you wrote it. The provider handles what it receives under
its own privacy policy.

## What it can't do

- It can't change anything. It has no tools and can only answer.
- It can't tell you about a single transaction, unless you type it in the chat.
  An [AI client connected to Guallet](ai-clients.md) can.
- It can be wrong. Check important figures in [Reports](reports.md).

## Your chats

A chat takes its name from your first message. In the mobile app you can rename it.
If a reply fails or you stop it, the mobile app can ask for it again.

Chats are deleted 30 days after the last message.
