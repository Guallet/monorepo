---
title: Shared packages
description: What each internal package is for, and which app uses it.
---

Packages are in `packages/`. Apps use them through the workspace, straight from
their TypeScript source, so there is no build step in between.

```mermaid
flowchart BT
  client[api-client] --> react[api-react]
  react --> webapp[Webapp]
  react --> mobile[Mobile]
  auth[auth] --> webapp
  auth --> mobile
  money[money] --> calc[calculators]
  money --> webapp
  money --> mobile
  calc --> webapp
  calc --> mobile
  theme[theme] --> ui[ui-react]
  theme --> lunam[luna-mobile]
  theme --> luna[luna]
  luna --> webapp
  ui --> webapp
  lunam --> mobile
```

| Package                | What it is                                           |
| ---------------------- | ---------------------------------------------------- |
| `@guallet/api-client`  | Types of the API and a function for each call        |
| `@guallet/api-react`   | TanStack Query hooks over the client                 |
| `@guallet/auth`        | Better Auth client and session context               |
| `@guallet/money`       | Amounts, currencies, formatting and parsing          |
| `@guallet/calculators` | Loan, mortgage and stamp duty maths                  |
| `@guallet/theme`       | Design tokens and category icons, for every platform |
| `@guallet/ui-react`    | Shared web components and theme hook                 |
| `@guallet/luna`        | Icons for the web                                    |
| `@guallet/luna-mobile` | Components and icons for React Native                |

The API doesn't use `@guallet/money`. It has its own `Money` in
`apps/api/src/utils/Money.ts`, and both must stay in step.
