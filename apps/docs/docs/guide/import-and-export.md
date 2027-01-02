---
title: Import and export
description: Import transactions from a CSV file, and export them as CSV, OFX or JSON.
---

## Import a CSV file

Open **Settings → Import data** and choose the CSV importer.

![The CSV importer, with its five steps](/img/screenshots/import-csv.webp)

The file needs a first row with column names, and columns for the date, the
amount and the description. It can be up to 5 MB.

1. **Upload** the file.
2. **Map fields.** Choose which column holds the date, amount and description.
   Account, category and notes are optional.
3. **Accounts.** Match the accounts in the file to yours, or create new ones.
4. **Categories.** Match the categories, or leave them uncategorised.
5. **Review** and start the import.

The import runs on the server. You can leave the page, and you get an email and a
notification when it ends.

### Amounts

`1,234` can mean one thousand or one and a bit. When Guallet can't tell how your
file writes numbers, choose the **Amount format** yourself.

### Dates

These formats are recognised. `YYYY-MM-DD` is the safest, because a date such as
`03/04/2026` is read as day first.

`YYYY-MM-DD` · `YYYY/MM/DD` · `DD/MM/YYYY` · `DD-MM-YYYY` · `DD.MM.YYYY` ·
`MM/DD/YYYY`

### Limits

A file that breaks one of these limits is refused before anything is imported.
Split it into smaller ones.

| Limit                                        | Maximum       |
| -------------------------------------------- | ------------- |
| Transactions                                 | 100,000       |
| Columns                                      | 200           |
| Characters in one cell                       | 10,000        |
| Different accounts, and different categories | 1,000 of each |
| Data sent to the server                      | 10 MB         |

The server receives the column names again in every row, so a 5 MB file with many
columns can go over the last limit.

You can start 10 imports per minute. After that, wait a minute and try again.

## Export

Open **Settings → Export data**. Choose a date range and accounts, or leave both
empty for everything, and a format:

| Format | File    | Good for                         |
| ------ | ------- | -------------------------------- |
| CSV    | `.csv`  | Spreadsheets                     |
| OFE    | `.ofx`  | Other finance apps that read OFX |
| JSON   | `.json` | Scripts                          |

The export holds the date, description, amount, currency, account, category and
notes of each transaction. **You receive it by email**, so the server needs
[email set up](../self-hosting/configuration.md#email).

OFX files leave out the category and round amounts to two decimals. Use CSV or
JSON if you need categories, or a currency with three decimals such as the
Kuwaiti dinar.

For regular exports, a script with a
[personal token](../api/personal-tokens.md) is a better fit.

You can ask for 5 exports per minute. After that, wait a minute and try again.

## Limits for scripts

The import and export limits are for each user. Over them, the API answers
`429 Too Many Requests`, and the `Retry-After` header says how many seconds to
wait.
