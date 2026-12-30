---
title: Webapp
description: How the React webapp is organised.
---

`apps/webapp` is a React app built with Vite. It is served as static files and
talks to the API from the browser.

| Job          | Library                                        |
| ------------ | ---------------------------------------------- |
| Routes       | TanStack Router, from files                    |
| Server data  | TanStack Query, through `@guallet/api-react`   |
| Client state | React state. Zustand for flows with many steps |
| Components   | Mantine                                        |
| Forms        | Mantine Form with Zod                          |
| Translations | i18next, in English and Spanish                |

## Layers

```mermaid
flowchart TD
  route[Route<br/>src/routes] --> screen[Screen<br/>src/features/x/screens]
  screen --> comp[Components<br/>src/features/x/components]
  screen --> hooks[Hooks<br/>@guallet/api-react]
  hooks --> client[Client<br/>@guallet/api-client]
  client --> api[API]
```

- **Routes** are thin: they name the path and show a screen. Everything under
  `src/routes/_app` needs a session.
- **Screens** load data and hold state.
- **Components** show what they are given.

`routeTree.gen.ts` is generated. Don't edit it.

The AI chat is the exception to TanStack Query: it reads a stream with `fetch`.

## Rules worth knowing

- Never call the API client from a component. Use a hook.
- Take spacing, colours and type from the theme, not from numbers.
- Show amounts with `@guallet/money`, and signed ones with `AmountLabel`.
- Check every screen at 360 px wide.

[`apps/webapp/AGENTS.md`](https://github.com/Guallet/monorepo/blob/develop/apps/webapp/AGENTS.md)
has the full list.
