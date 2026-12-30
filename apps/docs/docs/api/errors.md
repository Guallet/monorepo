---
title: Errors
description: Status codes, what they mean and what to do.
---

| Status | Meaning                                                                                                                                                                                                           |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `401`  | The token is missing, invalid, expired, revoked, or for another resource. `WWW-Authenticate: Bearer error="invalid_token"`. Refresh it, or reconnect.                                                             |
| `403`  | The token lacks a scope. `WWW-Authenticate: Bearer error="insufficient_scope", scope="…"` names the scopes needed. Refreshing doesn't help: ask the user for access again. Or the endpoint doesn't accept tokens. |
| `503`  | The API can't check tokens right now. Keep your tokens and retry shortly.                                                                                                                                         |
| `429`  | Rate limited. See `Retry-After`.                                                                                                                                                                                  |
| `400`  | The request body or query is invalid. The response says which field.                                                                                                                                              |
| `404`  | Not found, or not the user's.                                                                                                                                                                                     |

See [Retry writes safely](idempotency.md) for `409` and `422` on
requests with an `Idempotency-Key`.

## What an error looks like

```json
{
  "message": "Validation failed (uuid is expected)",
  "error": "Bad Request",
  "statusCode": 400
}
```

`message` is a string, or a list of strings when several fields are wrong. Use the
status code in your code, not the text: it can change.
