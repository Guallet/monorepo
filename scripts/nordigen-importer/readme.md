# Nordigen institution backup

This standalone script downloads institution data and logo images from the
GoCardless Bank Account Data API (formerly Nordigen) for every country currently
supported by Guallet. It does not connect to the Guallet API or database.

## Requirements

- Node.js 24 or newer
- Nordigen / GoCardless Bank Account Data client ID and secret
- An interactive terminal

## Run

From the repository root:

```sh
node scripts/nordigen-importer/import.mjs
```

Enter the client ID when prompted. The client secret is masked while typing.
Credentials and access tokens are only held in memory for the run.

## Output

The script creates one directory per supported country under
`scripts/nordigen-importer/output/`:

```text
output/
  GB/
    institutions.json
    images/
      institution-id.png
  FR/
    institutions.json
    images/
      institution-id.svg
```

- `institutions.json` contains the country’s institution records as returned by
  the API.
- `images/` contains the original downloaded image bytes. The filename
  extension is taken from the image content type, or from the URL when the
  content type is unavailable or unknown. Unknown formats use `.bin`; image
  content is never converted.

Repeated institution IDs may occur in different country folders. `dedupe.mjs`
merges them.

Generated output is ignored by Git. Move or copy it elsewhere if you want to
retain a particular backup outside this checkout.

## Failures

The script continues to the next country after a country request fails, and
continues to other images if an individual image cannot be downloaded. It
reports the failures at the end and exits with a nonzero status. Data files are
still saved when only image downloads fail. A token request failure
stops the run.

The country list is copied from `NORDIGEN_SUPPORTED_COUNTRIES` in the API's
Nordigen provider; update the script's list if it changes.

## Merge duplicates

The provider lists every regional member of a network (hundreds of Sparkassen,
for example) and every login of a bank (`Corporate`, `Business`) as its own
institution. `dedupe.mjs` merges them and rewrites `assets/institutions/`:

```sh
node scripts/nordigen-importer/dedupe.mjs --seed
pnpm exec oxfmt assets/institutions/institutions.json
```

- `institutions.json` lists each institution with its countries, logo, and the
  provider records merged into it. Review `providerRecords` after a run.
- `images/` holds one logo per institution.
- `--seed` also writes the rows an API migration inserts, to a new
  `apps/api/src/database/seeds/<timestamp>-institutions.ts`. Leave it out to
  refresh the catalogue only. Use the same timestamp for the migration, and add
  the new file to `.sonarcloud.properties`.
- `--input` reads another importer output folder.

The rules are in `merge-rules.mjs`. Records are the same bank when a network
rule takes them, by name or by an identical logo, or when their names match
once endings such as `Corporate` are removed. A bank in a network with its own
name and logo, such as Emil Banca, stays separate.

Institution IDs derive from the name, ignoring case, accents and punctuation.
Renaming an institution in the rules therefore gives it a new ID.

To add new banks to deployed databases, write a new seed file and a new
migration like `1798600000000-SeedInstitutions.ts`. Record the rows it inserts in
the `institution_seeds` table, but don't create or drop that table again.
Reverting a seed then removes only the unused institutions it added. Never change
a seed file whose migration has already run.

Images in a format browsers don't show are skipped with a warning, and the
institution is kept.

Run the tests with `node --test scripts/nordigen-importer/*.test.mjs`.
