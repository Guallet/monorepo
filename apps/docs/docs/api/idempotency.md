---
title: Retry writes safely
description: Use the Idempotency-Key header to repeat a write without doing it twice.
---

A write can succeed even though you never got the response, for example after
a timeout. To retry without writing twice, send an `Idempotency-Key` header
with a new unique value, such as a UUID, for each write:

```bash
curl https://api.guallet.example/institutions \
  -H "Authorization: Bearer ACCESS_TOKEN" \
  -H "Idempotency-Key: 5f0c2c1e-8a53-4c0e-9d5b-0c7c3f1f8f0a" \
  -H "Content-Type: application/json" \
  -d '{"name": "My bank"}'
```

If you repeat the request with the same key, method, URL and body within 24
hours, you get the first response again, with `Idempotent-Replayed: true`, and
nothing is written. All `POST`, `PUT`, `PATCH` and `DELETE` endpoints that
accept tokens support it.

## The details

- **Keys** are 1 to 255 printable ASCII characters without spaces. They belong
  to one personal token, or to one app and user, so they can't clash with
  another caller's.
- **`409 Conflict` with `Retry-After`** means the first request is still
  running. Wait that long and retry with the same key. A `409` without
  `Retry-After` is the endpoint's own: the request conflicts with existing
  data, and the message says how.
- **`422 Unprocessable Entity`** with a message about the key means that you
  already used it for a different request, or that your token's scopes have
  changed since. Check whether the first request was saved before you repeat
  it with a new key.
- **Client errors** such as `400` and `404` are stored and replayed too. Fix
  the request and send it with a new key.
- **Errors that may not last** (`401`, `403`, `409`, `429` and `5xx`) aren't
  stored. Retry with the same key and the request runs again.
- A request that was cut off by a server crash holds its key for five minutes.
  After that, a retry runs it again. If the crash came right after the write
  was saved, that writes twice: check first if you got no answer for minutes.
