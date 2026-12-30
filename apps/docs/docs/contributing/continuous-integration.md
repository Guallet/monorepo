---
title: Continuous integration
description: What GitHub Actions checks, and how the mobile app is released.
---

GitHub Actions runs the checks of each part when its files change.

| Workflow          | Runs                                                  |
| ----------------- | ----------------------------------------------------- |
| API CI            | Lint, format, types, unit tests, coverage, build      |
| Webapp CI         | Lint, format, types, tests, build                     |
| Mobile CI         | Lint, types, tests, format                            |
| MCP CI            | Lint, format, types, tests, build                     |
| Docs CI           | Lint, format, types, build with a check of every link |
| Package workflows | Checks for the client, hooks, money and calculators   |
| CodeQL            | Security analysis                                     |

Warnings from the linter fail the run.

## Mobile releases

```mermaid
flowchart LR
  develop[Merge to develop] --> ota[Update over the air<br/>development channel]
  main[Merge to main] --> build[Production Android build]
  build --> approve{Approval}
  approve --> play[Google Play]
  manual[Started by hand] --> dev[Development build]
```

The details and the settings they need are in the
[mobile README](https://github.com/Guallet/monorepo/blob/develop/apps/mobile/README.md).
