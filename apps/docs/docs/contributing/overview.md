---
title: Contributing
description: How to report problems, suggest ideas and change the code.
---

Guallet is open source under the Apache 2.0 licence, and help is welcome.

## Ways to help

- **Report a bug** or **suggest an idea** in the
  [issues](https://github.com/Guallet/monorepo/issues). Search first, in case it
  is already there.
- **Improve these docs.** Every page has an **Edit this page** link.
- **Change the code.** Issues labelled `good first issue` are a good start.

:::warning

Report security problems [in private](https://github.com/Guallet/monorepo/blob/develop/SECURITY.md), never in an issue.

:::

## From idea to merge

1. For anything big, open an issue first, so nobody works in vain.
2. Fork the repository and [set it up](local-development.md).
3. Create a branch from `develop`.
4. Make the change, with [tests](testing.md) and
   [documentation](documentation.md).
5. Run the checks below.
6. Open a pull request to `develop`.

```bash
pnpm lint
pnpm typecheck
pnpm format
pnpm --filter api test     # and the tests of what you changed
```

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org):

```text
feat(webapp): add dark mode toggle
fix(api): handle null user in login endpoint
docs(readme): update installation instructions
```

## Read before you start

| Changing                  | Read                                                                                                             |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Anything                  | [`AGENTS.md`](https://github.com/Guallet/monorepo/blob/develop/AGENTS.md), the conventions for people and agents |
| The user interface        | [`DESIGN.MD`](https://github.com/Guallet/monorepo/blob/develop/DESIGN.MD), the design system                     |
| The webapp                | [`apps/webapp/AGENTS.md`](https://github.com/Guallet/monorepo/blob/develop/apps/webapp/AGENTS.md)                |
| Tokens and OAuth          | [External apps design](/design/external-apps)                                                                    |
| Bank connections          | [Bank connections design](/design/openbanking)                                                                   |
| Suggestions, transactions | [Transaction classification design](/design/transaction-classification)                                          |

Everyone is expected to follow the [Code of Conduct](https://github.com/Guallet/monorepo/blob/develop/CODE_OF_CONDUCT.md).
