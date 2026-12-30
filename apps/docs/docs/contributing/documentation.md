---
title: Writing documentation
description: Where docs live, how to preview them, and how to write them.
---

This site is a [Docusaurus](https://docusaurus.io) app in `apps/docs`.

| Where             | What                                                                      |
| ----------------- | ------------------------------------------------------------------------- |
| `apps/docs/docs`  | The pages of this site                                                    |
| `docs`            | Design documents: why something works as it does. Also shown on this site |
| `README.md` files | How to work on one app or package                                         |

## Preview

```bash
pnpm --filter docs dev     # http://localhost:3001, reloads as you type
pnpm --filter docs build   # the full check: broken links fail
```

Search only works in a build. After building, run `pnpm --filter docs serve`.

## Add a page

1. Create a `.md` file in the right folder, with a `title` and a `description`.
2. Add it to `sidebars.ts`.
3. Link to other pages by file, such as `[Budgets](../guide/budgets.md)`, so the
   build can check the link.

A design document in the root `docs` folder appears in the sidebar on its own.

## Diagrams

Write diagrams as [Mermaid](https://mermaid.js.org) in a code block. They diff
well, and follow light and dark mode.

````md
```mermaid
flowchart LR
  A[Transaction] --> B[Inbox]
```
````

## Screenshots

- Use made-up data, never a real account.
- Save them as WebP in `apps/docs/static/img/screenshots`.
- Describe what the picture shows in its alt text.

## Style

- Write for the reader of that section: people who use Guallet, run it, or build
  on it.
- Say what someone can do, then how. Keep sentences short.
- Use the words on the screen, in **bold**.
- Say what doesn't work, too.
- Markdown only, never HTML files.
