---
title: Category suggestions
description: Connect your own decision service to suggest categories when no rule matches.
---

This is optional. If you run or subscribe to a service that is compatible with
[Jev](https://github.com/jev-ai/system-one-jev), Guallet can ask it for a
category when none of your rules match.

1. **Your rules come first.** A transaction that matches a rule is never sent.
2. **The service suggests.** It scores your categories, and Guallet keeps only
   clear winners.
3. **You decide.** The suggestion waits in the inbox until you accept, change or
   dismiss it.

## Set it up

Open **Settings → Category suggestions** and enter the address of the service and
how to sign in to it. Guallet tests the connection when you save.

| Setting                            | What it does                                                        |
| ---------------------------------- | ------------------------------------------------------------------- |
| Minimum suggestion score           | Higher values show fewer, more certain suggestions                  |
| Minimum gap from the next category | Skips transactions where two categories score almost the same       |
| Share transaction notes            | Also sends your notes. Off by default, because they can be personal |

The scores are the service's own estimates, not a measured accuracy.

New transactions are then sent automatically. To get suggestions for ones that
were already in your inbox, choose **Suggest categories** there.

## What leaves Guallet

| Sent                                                        | Never sent                        |
| ----------------------------------------------------------- | --------------------------------- |
| The description, with IBANs, emails and long numbers masked | Exact amounts and dates           |
| The currency, and whether money came in or went out         | Account names and identifiers     |
| The names of your categories                                | Notes, unless you turn on sharing |

Masking is best effort: free text can still hold something personal.

You can pause the connection, or delete it. Deleting removes the saved
credentials and pending suggestions.
