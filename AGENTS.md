# Guallet Monorepo – Agent Reference

Use this file as the canonical repository guidance for all coding agents. Skill
files under `.agents/skills/` contain detailed, task-specific workflows.

## Repo at a Glance

| App / Package     | Tech                                                 | Path                           |
| ----------------- | ---------------------------------------------------- | ------------------------------ |
| API               | NestJS 12, TypeORM, Better Auth, BullMQ              | `apps/api`                     |
| Webapp            | Vite 8, React 19, TanStack Router + Query, Mantine 9 | `apps/webapp`                  |
| Mobile            | Expo 58, React Native 0.88, Expo Router, Luna UI     | `apps/mobile`                  |
| MCP server        | MCP TypeScript SDK v2, Better Auth resource server   | `apps/mcp`                     |
| Docs site         | Docusaurus 3, Mermaid                                | `apps/docs`                    |
| API client types  | TypeScript (no runtime, types + fetch wrappers)      | `packages/guallet-api-client`  |
| React query hooks | TanStack Query wrappers over the API client          | `packages/guallet-api-react`   |
| Authentication    | Better Auth configuration shared across apps         | `packages/guallet-auth`        |
| Design tokens     | Platform-agnostic theme types and default values     | `packages/guallet-theme`       |
| Shared React UI   | Mantine-based components (web)                       | `packages/guallet-ui-react`    |
| Luna UI (web)     | Web design-system icons                              | `packages/guallet-luna`        |
| Luna UI (native)  | React Native components and icons                    | `packages/guallet-luna-mobile` |
| Money / currency  | Type-safe money library (80 % coverage threshold)    | `packages/guallet-money`       |

## Common Commands

Run commands from the monorepo root unless a command specifies a package.

```bash
pnpm dev                          # start all apps
pnpm build                        # build everything
pnpm lint                         # lint all packages
pnpm check-types                  # TypeScript check all packages
pnpm format                       # format supported files with Oxfmt
pnpm docker:compose:up            # start every service with Docker
pnpm docker:compose:down          # stop every service
pnpm docker:compose:reset         # recreate the services; keeps the data
pnpm --filter api dev             # API watch mode
pnpm --filter api build           # compile API
pnpm --filter api lint            # type-aware Oxlint
pnpm --filter api test            # API Vitest tests
pnpm --filter api test:watch      # API Vitest watch mode
pnpm --filter api test:cov        # API coverage
pnpm --filter api auth:db:init     # initialize Better Auth schema
pnpm --filter api auth:db:generate # generate Better Auth schema
pnpm --filter api db:migrations:generate src/database/migrations/ChangeName # build and generate TypeORM migration
pnpm --filter api db:migrations:run # build and run TypeORM migrations
pnpm --filter api auth:db:migrate # run Better Auth CLI migrations
pnpm --filter webapp dev          # Vite dev server; regenerates the route tree
pnpm --filter webapp build        # i18n extraction, TypeScript, and Vite build
pnpm --filter webapp lint         # Oxlint
pnpm --filter webapp i18n:extract # extract translation keys
pnpm --filter webapp analyze      # build and open a bundle size report
pnpm --filter mcp dev             # MCP server with file watching
pnpm --filter mcp test            # MCP server Vitest tests
pnpm --filter docs dev            # docs site on port 3001
pnpm --filter docs build          # docs site; fails on broken links
pnpm --filter mobile start        # Expo dev server
pnpm --filter mobile ios          # run on the iOS simulator
pnpm --filter mobile android      # run on the Android emulator
pnpm --filter @guallet/money test # money package tests (80% coverage enforced)
pnpm --filter @guallet/money test:cov # money package coverage
```

## Architecture

### API

API features live under `apps/api/src/features/`: `accounts`, `ai`, `budgets`,
`categories`, `transactions`, `institutions`, `reports`, `rules`,
`saving-goals`, `properties`, `subscriptions`, `regular-payments`, `data-importer`,
`data-exporter`, `openbanking`, `nordigen`, `webhooks`, `notifications`,
`email`, `classification`, `mcp`, `personal-tokens`, `developer-apps`,
`connected-apps`, `user-credentials`, and `users`. Authentication uses Better Auth; database configuration
is in `apps/api/src/database/`, and background jobs use BullMQ with Redis.

The AI feature manages user-owned connections and agents for OpenAI, OpenRouter,
and Vercel AI Gateway. Provider credentials are encrypted at rest with
`DATABASE_CREDENTIALS_ENCRYPTION_KEY`; API responses expose only a token hint.
The AI assistant chat streams through the Vercel AI SDK. It receives a
server-built aggregate summary of the user's finances, not raw transactions,
and a server-owned policy prompt; no tools are passed. Chat sessions are
user-scoped and purged after 30 days.

There is no global throttle guard. Expensive endpoints (AI, open banking,
classification, data import and export) use `UserThrottlerGuard`, which counts
per user. Don't use the library's `ThrottlerGuard`: it counts per IP address,
which all users share behind a proxy. Better Auth limits its own routes.

The classification feature suggests categories for uncategorised transactions.
Categorisation rules are evaluated live when the inbox is read and always take
priority. For the rest, an optional user-configured Jev-compatible decision
service is called from a BullMQ worker fed by a PostgreSQL outbox
(`classification_work`, filled by database triggers). Suggestions never change a
transaction until the user accepts one. Read `docs/transaction-classification.md`
before changing transaction ingestion, category or rule writes, or deletion.

The properties feature holds real estate with dated valuations. Mortgages link to
it through `accounts.propertyId`, so each belongs to one property at most. Money
values are an amount and a currency column; `PropertiesService` keeps all of a
property's money in one currency, links only mortgages in that currency, and is
the only writer of `propertyId`. A bank sync can still change the currency of a
linked mortgage; that must not block other changes to the property, and its debt
and equity are then null. Net worth is the account balances plus the current
value of the properties not sold. MCP and the AI assistant never get addresses
or notes.

Emails (`email` feature) are Handlebars templates wrapped in the shared
`templates/partials/layout.hbs`, which owns the header, footer and styles. Texts
live in `locales/{en,es}.ts`, never in the templates. Emails use the language
saved in `users.language`, then the request's `Accept-Language`, then English.
Keep `SUPPORTED_LANGUAGES` in the API, `guallet-api-client` and the webapp in
step.

The MCP server (`apps/mcp`) gives AI clients read-only access to a user's
data. The API is its OAuth 2.1 authorization server: Better Auth's `jwt` and
OAuth provider plugins, enabled by `MCP_RESOURCE_URL` or `API_RESOURCE_URL`,
plus the `mcp` and `cimd` plugins, enabled by `MCP_RESOURCE_URL` only. The webapp hosts the
`/oauth/authorize` and `/oauth/consent` pages. The MCP app verifies access
tokens itself and reads data from the API's `/internal/mcp/*` endpoints with a
shared key plus the user's access token in an internal header. The API verifies
that token again, checks the user's consent for the client still exists, and
takes the user id from it, so the key alone reads nothing. Those endpoints are
internal, excluded from OpenAPI, and every query is scoped by that user id. Read `docs/mcp-server.md` before changing auth plugins, scopes or the
internal endpoints.

External apps can also call the API itself with OAuth access tokens
(`API_RESOURCE_URL`); see `docs/external-apps.md`. `ApiAuthGuard`
(`apps/api/src/auth/`) is the global guard and replaces the Better Auth module's
own: it accepts session cookies everywhere and access tokens only on handlers
marked `@ApiScopes(...)`. Users' own scripts can use personal access tokens
(`gua_pat_` prefix, `personal-tokens` feature, Better Auth `api-key` plugin),
which the same guard checks against the same scopes. Never add `@ApiScopes` to
endpoints that manage authentication, OAuth clients, consents, credentials,
personal tokens or the account itself. `api-scopes.contract.spec.ts` pins every
route that accepts tokens: update it and the scope table in
`docs/external-apps.md` together with the decorator. Token calls are rate
limited per OAuth app and user or per personal token (`ApiTokenRateLimiter`).
Users register OAuth apps in the `developer-apps` feature, which writes
clients through Better Auth's server-only admin endpoints with the marker from
`apps/api/src/auth/oauth-server-calls.ts`; `clientPrivileges` refuses any other
client write. `connected-apps` lists and revokes the apps a user authorised.
Token writes accept an `Idempotency-Key` header (global interceptor in
`apps/api/src/idempotency/`).
The developer guide is the API section of the docs site, `apps/docs/docs/api/`.
Keep its `scopes.md` in step with the scopes too.

Errors go to Sentry when `SENTRY_DSN` is set. `instrument.ts` must stay the first
import of `main.ts`. `ErrorReportingFilter` reports unexpected errors and every
5xx except `ExpectedUnavailableException`; `onAuthApiError` does so for
Better Auth's own `/auth/*` endpoints; the SDK reports failed jobs, schedules and event handlers. Never widen
`dataCollection` in `sentry-options.ts`, and keep user data out of error messages:
they are sent as they are.

### Webapp

The webapp uses TanStack Router for file-based routes, TanStack Query for server
state, and Zustand for client state. Generic components live in
`apps/webapp/src/components/`; feature-specific screens and components live in
`apps/webapp/src/features/`. Its AI chat uses a raw streaming `fetch` hook for
streamed messages and TanStack Query for session and message CRUD.

See [apps/webapp/AGENTS.md](apps/webapp/AGENTS.md) for web-specific routing,
Mantine, forms, localization, and component conventions.

### Internal packages

Workspace packages use the `workspace:*` protocol. API types flow from
`guallet-api-client` to `guallet-api-react` hooks and then to the web or mobile
app. Update API client types before consuming a changed API contract.

## Data-Flow Contract

When adding a new backend resource, **always proceed in this order**:

1. Add the feature module in `apps/api/src/features/{name}/`
2. Add types + API class in `packages/guallet-api-client/src/{domain}/` and register in `GualletClient.ts`
3. Add TanStack Query hooks in `packages/guallet-api-react/src/{domain}/` and export from `index.ts`
4. Consume the hooks in `apps/webapp` and/or `apps/mobile`

Skipping step 2 or 3 before step 4 breaks the type-chain.

## Auth in the API

```typescript
// Extract the logged-in user in any controller handler:
@Get()
async myHandler(@RequestUser() user: UserPrincipal) {
  // user.id  – UUID, use this to scope ALL queries
  // user.email
}
```

- `@RequestUser()` reads the principal `ApiAuthGuard` puts on the request: a
  Better Auth session, or a token on endpoints marked `@ApiScopes(...)`.
  `user.auth` says which.
- **Every service query must be scoped by `user_id`** – never return cross-user data
- Every table with an owner column needs a cascading `@ForeignKey` to `User`, so
  closing an account deletes the user's rows (`UsersService.removeUser`).
  User data stored elsewhere, such as Redis, is removed on the `user.deleted`
  event.

## OpenAPI Contracts

- Swagger compiler autodocumentation is intentionally disabled. Never add the
  `@nestjs/swagger` compiler plugin or generated metadata files.
- Every DTO property must use `@ApiProperty`. Primitive `string`, `number`, and
  `boolean` properties may omit `type` because Nest can reflect those basic
  types; use `required: false` for optional properties. Add explicit schema
  options whenever reflection is insufficient, including array element types,
  enums, formats, nullability, and nested DTOs.
- Every controller operation must explicitly declare its operation and response.
  Document request bodies, path parameters, and query parameters with Swagger
  decorators when the route actually defines them.
- Do not use Swagger mapped types such as `PartialType` or `OmitType`; define
  update DTO fields explicitly so validation and OpenAPI contracts stay visible.
- Use `@ApiOkResponse`/`@ApiCreatedResponse` (or `@ApiResponse` with a
  `status`); a bare `@ApiResponse` files the schema under `default`.
- The live document NestJS serves at `/docs` (JSON at `/docs-json`) is the
  contract. When a controller or DTO changes, update the matching types in
  `packages/guallet-api-client` and the requests in `apps/api/bruno/` in the
  same change.

## Environment Setup

Copy the sample files before starting:

```bash
cp database.env.sample .env
cp api.env.sample apps/api/.env
cp webapp.env.sample apps/webapp/.env
cp mcp.env.sample apps/mcp/.env   # optional: MCP server
```

The MCP server is optional. To enable it, set `MCP_RESOURCE_URL`,
`MCP_INTERNAL_API_KEY` and `WEBAPP_URL` in the API's `.env`, and use the same
resource URL and key in `apps/mcp/.env`. Without `MCP_RESOURCE_URL` the API
serves no `/internal/mcp/*` endpoints, and without it or `API_RESOURCE_URL` no
OAuth provider. See
[apps/mcp/README.md](apps/mcp/README.md).

Local development uses PostgreSQL 18 and Redis 8 via Docker. Optional
integrations such as open banking, email, and Sentry can remain
unconfigured.
The API requires `DATABASE_CREDENTIALS_ENCRYPTION_KEY`; generate a 32-byte
base64 key with `openssl rand -base64 32`.

## Testing

- API unit tests use Vitest with SWC; end-to-end tests use a separate Vitest
  configuration.
- `guallet-money` enforces 80% coverage for branches, functions, lines, and
  statements.
- The webapp and the mobile app have Vitest unit tests: `pnpm --filter webapp test`
  and `pnpm --filter mobile test`.

## Available Skills

Load the matching skill from `.agents/skills/` when implementing its task. Other
task-specific guidance is available there for authentication, Mantine, planning,
architecture, and skill authoring:

| Skill                           | When to use                                                                     |
| ------------------------------- | ------------------------------------------------------------------------------- |
| `create-api-feature`            | Add a new NestJS feature module (entity + DTOs + service + controller + module) |
| `add-api-client-domain`         | Add a new domain to `guallet-api-client` + `guallet-api-react` hooks            |
| `create-webapp-feature`         | Add a new page/section to the web frontend (route + screen + components)        |
| `add-mobile-screen`             | Add a new screen to the Expo mobile app                                         |
| `create-react-native-component` | Add or adapt a component in the Luna React Native package                       |
| `migrate-database`              | Generate and apply a TypeORM API database migration                             |

## Quick Pattern Index

### API feature files

```
apps/api/src/features/{name}/
  {name}.module.ts
  {name}.controller.ts
  {name}.service.ts
  dto/create-{name}.dto.ts
  dto/update-{name}.dto.ts
  dto/{name}.dto.ts
  entities/{name}.entity.ts
```

Register in: `apps/api/src/app.module.ts` under `// APP MODULES`

### API client domain files

```
packages/guallet-api-client/src/{domain}/
  {domain}.models.ts   – TS types only (Dto, CreateRequest, UpdateRequest)
  {domain}.api.ts      – class with getAll / get / create / update / delete
  index.ts             – re-exports
```

Register in: `packages/guallet-api-client/src/GualletClient.ts` (interface + class property + constructor)
Export from: `packages/guallet-api-client/src/index.ts`

### React query hooks

```
packages/guallet-api-react/src/{domain}/
  use{Domain}.tsx           – useQuery hooks
  use{Domain}Mutations.tsx  – useMutation hooks
  index.ts                  – re-exports
```

Export from: `packages/guallet-api-react/src/index.ts`

### Webapp feature files

```
apps/webapp/src/routes/_app/{name}/index.tsx   – list route
apps/webapp/src/routes/_app/{name}/$id.tsx     – detail route (if needed)
apps/webapp/src/features/{name}/
  screens/   – container components (hold state + hooks)
  components/ – presentational components
  models/    – local types (if needed)
  state/     – Zustand stores (only for complex multi-step UI)
```

Import alias: `@/` → `apps/webapp/src/`
Run `pnpm --filter webapp dev` after adding route files to regenerate `routeTree.gen.ts`.

### Mobile screen files

```
apps/mobile/app/(tabs)/{name}.tsx    – new tab screen
apps/mobile/app/{name}/index.tsx     – stack screen
apps/mobile/app/{name}/[id].tsx      – detail screen with param
```

Expo Router requires `export default function` (not named exports) for all route files.

### Mobile forms

New mobile screens that contain forms must use TanStack Form's standard
`useForm` hook and `form.Field` render props with Luna controlled inputs.
Define validation with Zod schemas in the form component. Use ordinary Luna
`Button`s with `form.Subscribe` for submit state, and call
`form.handleSubmit()` from button and keyboard handlers after checking
`isSubmitting`. Keep values and validation in the form; local state is for UI
controls and request errors. See the `add-mobile-screen` skill for details.

### Mobile bottom sheets

- Use `BottomSheet` from `@guallet/luna-mobile` for every
  mobile bottom sheet.
- Pass `isOpen`, `title`, and `onClose`; use `showCloseIcon` to opt into the
  shared close button. `onClose` handles both the button and native user
  dismissal. Update the open state in that callback. The sheet owns its header,
  so consumers should not duplicate its title or close control.
- Do not import `BottomSheet` directly from `@expo/ui` or use another bottom
  sheet implementation in the mobile app.
- `packages/guallet-luna-mobile/src/overlays/BottomSheet.tsx` owns Expo's
  `BottomSheet`, theme mapping, and the `RNHostView` bridge that lets React
  Native content inside the native sheet receive touches. Keep that bridge
  in the shared wrapper; consumers pass ordinary React Native children.

## Code Style Reminders

- TypeScript strict mode everywhere; no `any` unless unavoidable
- Oxfmt: single quotes, trailing commas, and an 80-character print width
- Oxlint uses the shared root config; warnings fail CI. Run `pnpm lint` before
  committing.
- Workspace dependencies: `"@guallet/api-client": "workspace:*"` protocol

## UI & Design System

Consult [DESIGN.MD](DESIGN.MD) before UI changes. Use the platform's theme hook
for design tokens: `@guallet/ui-react` on web and the Luna mobile theme on
React Native. Keep money colors semantically consistent (positive is green,
negative is red) and use tabular numerals for amounts.

**Always use `@guallet/money` for money amounts.** Format displayed amounts
with `Money.format()` instead of ad hoc `Intl.NumberFormat`, `toFixed`, or
string concatenation. Get minor-unit precision from `Currency.decimalPlaces`
when validating inputs or rounding calculations; do not assume two decimals.
The API can't load that package: use `Currency` and `Money` from
`apps/api/src/utils/Money.ts` there, and keep both in step. Parse amounts written
as text with `parseAmount()` or, in the API, `Money.parse()`; never with
`Number()` or `parseFloat()`.

## Documentation

Always write documentation in Markdown (`.md`). Never add documentation as
`.html` or `.htm`, including design mockups. Link images from Markdown when a
visual is needed.

The public docs site (docs.guallet.io) is `apps/docs`: user guide, self-hosting,
API, contributing and architecture. When a change alters what users see, a
setting, a scope or the architecture, update its page in the same change. Design
documents stay in `docs/`, and the site shows them under `/design`. Every page
of `apps/docs/docs` needs an entry in `apps/docs/sidebars.ts`. See
`apps/docs/docs/contributing/documentation.md`.
