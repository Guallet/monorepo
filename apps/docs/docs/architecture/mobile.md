---
title: Mobile app
description: How the Expo app is organised.
---

`apps/mobile` is an [Expo](https://expo.dev) app for Android and iOS. It uses the
same API client, hooks, money library and calculators as the webapp.

```text
apps/mobile
├── app/           Routes, with Expo Router
│   ├── login/
│   └── (protected)/
│       └── (tabs)/   Dashboard, accounts, transactions, budgets, settings
├── features/      Screens and logic for each feature
├── components/    Shared components
├── auth/          Session
└── theme/         Light and dark
```

- **Interface:** components come from `@guallet/luna-mobile`, Guallet's design
  system for React Native. That includes every bottom sheet.
- **Forms:** TanStack Form with Zod.
- **Session:** the Better Auth cookie is in `expo-secure-store`. The app opens
  links that start with `guallet://`.

## Settings

| Variable                 | What it is                                                                     |
| ------------------------ | ------------------------------------------------------------------------------ |
| `EXPO_PUBLIC_API_URL`    | Address of the API                                                             |
| `EXPO_PUBLIC_WEBAPP_URL` | Address of the webapp, optional. Sign-up links to its terms and privacy policy |
| `EXPO_PUBLIC_SENTRY_DSN` | Sentry, optional                                                               |
| `EXPO_PUBLIC_VEXO_KEY`   | Vexo analytics, optional                                                       |

They are built into the app, so they must not be secrets.

The [mobile app guide](../guide/mobile-app.md) lists what it can do, and
[Continuous integration](../contributing/continuous-integration.md#mobile-releases)
how it is released.
