---
title: Personal access tokens
description: Create a token for your own scripts.
---

A personal access token lets your own script or automation use the API as you.

![Creating a token: a name, an expiry and the access for each resource](/img/screenshots/api-token.webp)

## Create a token

1. In the webapp, open **Settings → API tokens → Create token**.
2. Choose a name, the access for each resource, and an expiry (7, 30, 90 or
   365 days).
3. Copy the token. It starts with `gua_pat_` and is shown only once.

```bash
curl https://api.guallet.example/accounts \
  -H "Authorization: Bearer gua_pat_…"
```

You can have up to 20 tokens.

## Keep it safe

A token acts as you, with the [scopes](scopes.md) you chose. Give it only the
access it needs, and keep it out of your code, for example in an environment
variable. Revoke it in the same screen
as soon as you no longer need it, or if it leaks.
