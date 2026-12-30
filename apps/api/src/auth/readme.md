# Auth

This uses [Better Auth](https://www.better-auth.com/).

## Changing a sign-in email

Use `PATCH /users` for the name and profile image. The endpoint rejects
`email`. Web and mobile clients can call
`useAuth().requestEmailChange(newEmail, callbackURL)` with a trusted return
URL. This calls Better Auth's `POST /auth/change-email`.

A session aged 15 minutes or more returns `SESSION_NOT_FRESH`. Ask the user
to sign in again and retry. A successful request leaves the current address
in place. Prompt the user to check the new inbox for a link that expires in
10 minutes. Better Auth redirects to the callback with `error=TOKEN_EXPIRED`
for an expired link. Refresh the session after confirmation to read the
updated address. Better Auth preserves the account's prior verification flag.

The current address also gets a notice that a change was requested. Its owner
can stop the change by resetting the password before the link is opened. That
signs out every session and cancels links sent earlier, which then redirect
with `error=INVALID_TOKEN`. Changing the password also cancels them. Personal
access tokens and connected apps keep working; they can't change the email.

Clients need to handle these cases:

- Success means the request was accepted, not that the email was sent. A failed
  send is only logged, so let the user request the link again.
- Success is also returned when the new address belongs to another account, and
  no link is sent. Don't reveal it: say "if the address is available, we've
  sent a link".
- A link that is opened again redirects with `error=INVALID_TOKEN`, even if it
  worked the first time. Refresh the session before showing an error.
- If another account takes the address before the link is opened, confirming
  answers with a 500 instead of a redirect.

The 15-minute limit is `session.freshAge`. It also applies to the other Better
Auth endpoints that need a fresh session: `/auth/list-sessions` and
`/auth/unlink-account`.

`POST /auth/send-verification-email` is disabled, because it works without a
session.

## Database migrations

The initial TypeORM migration in `src/database/migrations/` creates the
application and authentication tables together. Auth entities are registered
in `UsersModule` and match the Better Auth mappings: `users`, `session`,
`auth_accounts`, and `verification`. Apply this migration only to an empty
database through TypeORM's migration runner. The API applies pending TypeORM
migrations automatically at startup; the standalone TypeORM CLI data source
can also run them manually.

The `users` table retains application preferences and soft deletion alongside
Better Auth's fields. Auth IDs are text; auth timestamps use `timestamptz`. The
initial migration's rollback drops the tables and their data.

The initial migration was generated with TypeORM's `migration:generate` command
against an empty PostgreSQL database. Its SQL comes from the entity metadata;
the UUID extension bootstrap is added explicitly before the generated queries.

For future migrations, run from `apps/api` with the database environment
variables pointing to a database at the current migration version. Generate
migrations with a path under `src/database/migrations`, for example:

```bash
pnpm db:migrations:generate src/database/migrations/DescriptiveChange
```

Review each generated migration before committing it; add a new migration for
later Better Auth schema changes.

For later Better Auth upgrades, inspect the required schema and add a new
TypeORM migration rather than reapplying or editing the initial migration.

Build the API, then verify schema compatibility in an isolated PostgreSQL cluster:

```bash
INITIAL_SCHEMA_DATABASE_TEST=1 pg_virtualenv pnpm --filter api exec vitest run src/database/initial-schema.database.spec.ts --maxWorkers=1
```

Run this test command from the monorepo root. The test drops and recreates the
`public` schema; use only a disposable test cluster.

## Email events

`createAuth` does not depend on `EmailService` directly. Instead, it awaits
NestJS `EventEmitter2` listeners when Better Auth needs to send an email.
`EmailEventListener` (in the `email` feature module) handles these events and
calls the appropriate `EmailService` methods. Awaiting the listeners keeps
email work inside the originating operation trace.

| Event                         | Trigger                      | Handler method           |
| ----------------------------- | ---------------------------- | ------------------------ |
| `auth.email.password-reset`   | User requests password reset | `sendPasswordResetEmail` |
| `auth.email.otp`              | Email OTP verification sent  | `sendAuthOtpEmail`       |
| `auth.email.magic-link`       | Magic link sign-in requested | `sendAuthMagicLinkEmail` |
| `auth.email.verification`     | New address to confirm       | `sendVerificationEmail`  |
| `auth.email.change-requested` | Email change requested       | `sendEmailChangeNotice`  |
| `user.created`                | Account created              | `sendWelcomeEmail`       |

New users are created with the language of the app they signed up in, from the
same header. A social sign-up keeps it in the OAuth state, because the callback
request comes from the browser.

The auth email events carry the request's `Accept-Language` header as `acceptLanguage`. The
listener writes in the user's saved language, or else in the requested one. The
webapp and mobile auth clients send the app's language in that header.

The Better Auth CLI uses `src/auth/better-auth.cli.ts`. That module loads
`.env` before creating its environment-backed auth instance. Keep the CLI
instance separate from `better-auth.ts`, which is imported by the Nest runtime
and only exports the `createAuth` factory. This avoids constructing an extra
Better Auth instance with uninitialized environment values during API startup.
The CLI instance omits the `eventEmitter`, so it does not emit email events;
this is intentional.
