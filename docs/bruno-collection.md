# Bruno collection for the Guallet API

Investigation and decision record for issue #198: should the API ship a Bruno
collection for endpoint documentation and manual exploration?

## Recommendation

Yes. Ship a small, curated Bruno collection at `apps/api/bruno/`, next to the
API it documents. This PR adds the first version: sign-in flow plus
representative requests for health, accounts, transactions and categories.

## Why Bruno, and why this location

- Bruno stores every request as a plain text `.bru` file. The collection diffs
  and reviews like normal code, with no binary workspace files and no cloud
  account required, which suits an open-source repo.
- Co-locating at `apps/api/bruno/` keeps the collection in the same review and
  CI blast radius as the controllers it describes. A change to an endpoint and
  a change to its request file can land in one PR.

Alternatives considered: Postman (cloud/workspace oriented, exports diff
poorly) and a docs-only approach relying on the Swagger UI at `/docs` (good
reference, but no saved, shareable request flows). The collection complements
the Swagger UI rather than replacing it.

## Authentication and environment handling

- The API uses Better Auth with session cookies (7 day sessions). The
  collection signs in with the email OTP flow (`Send sign-in OTP` then
  `Sign in with OTP`); Bruno's cookie jar then authenticates every other
  request.
  The magic-link flow also works but completes in a browser, so OTP is the
  documented path for API exploration.
- The Swagger setup declares bearer auth, but no endpoint currently issues
  bearer tokens; cookie auth is what actually works today. Noted as a
  follow-up (below).
- Environment values live in `environments/Local.bru` (`baseUrl`, `accountId`).
  A hosted/staging environment can be added as another file without touching
  the requests. Real secrets, if ever needed, belong in Bruno's
  `vars:secret` storage, which Bruno keeps out of the request files.

## Alignment with the NestJS/OpenAPI contract

- The OpenAPI document is built from the NestJS decorators. It is served at
  `/docs` (JSON at `/docs-json`) and committed as `apps/api/openapi.json`,
  exported with `pnpm --filter api openapi:export`. The export boots the app
  in Nest's preview mode, so it needs no database or Redis.
- `src/openapi/dto-schemas.spec.ts` checks that every DTO property is
  documented with its declared shape.
- The collection is intentionally a curated subset, not a mirror of every
  route. Covering every endpoint would duplicate the Swagger UI and invite
  drift.

## Keeping the collection aligned (CI)

API CI runs two checks after the build:

1. **The spec is current.** CI regenerates `openapi.json` and fails if it
   differs from the committed file, so every controller or DTO change ships
   with its contract diff.
2. **Bruno matches the spec.** `pnpm --filter api bruno:check`
   (`scripts/check-bruno-collection.mjs`) fails when a request names an
   undocumented operation or query parameter, sends an undocumented body
   field, omits a required one, or sends a body to an operation that takes
   none. Better Auth routes (`/auth/*`) are outside the document and are
   skipped.

The check covers what the collection sends, not the response examples in
request docs; keep those in step by hand.

## Trade-offs

- Hand-curated collection: readable and reviewable, but can drift from the
  API. Mitigated by the CI check above.
- Generating `.bru` files from the OpenAPI document is possible, but the
  output loses curated examples and sign-in guidance. Revisit if drift becomes
  a real problem.

## Follow-up tasks

1. Add a staging/hosted environment file once a stable URL exists.
2. Extend coverage to budgets and reports as they stabilise. Open banking
   flows are covered in the **Open Banking** folder, saving goals in
   **Saving Goals**.
3. Either issue real bearer tokens for API clients or drop `addBearerAuth()`
   from the Swagger setup so the documented auth matches reality.
