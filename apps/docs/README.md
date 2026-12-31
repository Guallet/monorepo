# Guallet docs

The documentation site at [docs.guallet.io](https://docs.guallet.io), built with
[Docusaurus](https://docusaurus.io).

```bash
pnpm --filter docs dev      # http://localhost:3001
pnpm --filter docs build    # writes dist/, and fails on broken links
pnpm --filter docs serve    # serves dist/, with search
pnpm --filter docs lint
pnpm --filter docs typecheck
pnpm --filter docs format
```

- `docs/` has the pages, and `sidebars.ts` their order.
- The design documents in the repository's `/docs` folder are shown under
  `/design`, without a copy.
- `static/img/screenshots/` has screenshots, taken with made-up data.

See [Writing documentation](docs/contributing/documentation.md) before you add a
page.

## Deploy

The site is static files. `vercel.json` has the settings for Vercel. In the
Vercel project:

1. Set the root directory to `apps/docs`.
2. Keep **Include files outside the root directory** on: the build reads the
   workspace's lockfile and `/docs`.
3. Use Node.js 24.
4. Add the domain `docs.guallet.io`.

To report errors in the browser to Sentry, set `SENTRY_DSN` when the site is
built. Without it, Sentry isn't loaded.

Any other static host works too: publish `dist/` after a build.
