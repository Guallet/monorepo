## Guallet Mobile app

## How to build and run the app

From the `apps/mobile` directory, run

```bash
pnpm install
pnpm start
```

to install the dependencies and run the Metro server. You will need to configure some prerequisites to run the app as expected:

### Create .env file

Create a `.env` file in the mobile root folder

```bash
cd apps/mobile
touch .env
```

Use the `.env.sample` file to see the required variables the app requires.

### Configure Better Auth

Mobile authentication uses the Better Auth Expo client. Set
`EXPO_PUBLIC_API_URL` to the API base URL; the client persists the Better Auth
session cookie in `expo-secure-store` and uses the `guallet` deep-link scheme
for OAuth callbacks.

## Standalone Android preview APK

The `preview` profile in `eas.json` builds a release APK for internal
distribution. It includes the JavaScript bundle and runs without a Metro
server. Use this profile when sharing the app with testers.

Before building, sign in to EAS with `eas login` and configure the `preview`
environment in the Guallet project on the Expo dashboard:

- Set `EXPO_PUBLIC_API_URL` to an HTTPS API URL reachable from the test device.
  `localhost` points to the device itself, so do not use it for a hosted preview.
- Set `EXPO_PUBLIC_SENTRY_DSN` and `EXPO_PUBLIC_VEXO_KEY` if those integrations
  are needed.
- Configure `SENTRY_AUTH_TOKEN` as a secret for Sentry source-map uploads.

Use plain-text or sensitive visibility for `EXPO_PUBLIC_*` values, since Expo
inlines them into the bundle. They must not contain secrets. EAS builds use the
selected EAS environment; an ignored local `.env` file is not uploaded.

From the monorepo root, run:

```bash
pnpm --filter mobile eas:android:preview
```

Or from `apps/mobile`, run:

```bash
eas build --profile preview --platform android
```

After EAS finishes, download the APK from the build link and install it on the
Android device. Open Guallet directly; there is no need to run `pnpm start` or
scan a development-server QR code. Login and data still require access to the
API. Changes to JavaScript or bundled environment values require a new build.

The preview uses the `Guallet` name and `io.guallet.mobile` package identifier,
so it shares the production app's installation slot. The `development` profile
is for development-client builds that connect to Metro; the
`development-release` profile builds the standalone dev app described below.

## GitHub Actions and EAS deployment

The mobile deployment workflows live in the repository's `.github/workflows`
folder:

- Changes to `develop` publish an Android OTA update to the EAS `development`
  channel.
- `EAS Build - Development` is started manually. It builds the
  `development-release` profile: the `Guallet (Dev)` app
  (`io.guallet.mobile.dev`) without the development client, on the
  `development` channel. Once installed, it downloads the latest OTA update from
  `develop` when it starts and applies it on the next launch.
- Changes to `main` build a production Android App Bundle. The workflow pauses
  at the protected GitHub `production` environment before submitting the exact
  build to Google Play production.

Before enabling the workflows, configure these EAS environment values for both
the `development` and `production` environments:

- `APP_VARIANT` as a plain-text value (`development` or `production`)
- `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SENTRY_DSN`, and
  `EXPO_PUBLIC_VEXO_KEY` with the matching environment values
- `GOOGLE_SERVICES_JSON` as a secret file variable containing the matching
  Firebase `google-services.json`
- `SENTRY_AUTH_TOKEN` as a secret, so remote EAS builds can upload native
  source maps (optional)

Configure these GitHub secrets:

- `EXPO_TOKEN`
- `SENTRY_AUTH_TOKEN` (optional, for OTA update source-map uploads)

Create a protected GitHub `production` environment with required reviewers, and
store `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` as a secret of that environment: a
Google Play service-account JSON key that can release the production
application. The submit job runs in that environment, so the key is only
available after a reviewer approves the release.

Create the `io.guallet.mobile` application in Google Play Console and grant the
service account release permissions. Google Play accepts API uploads only after
an application's first App Bundle has been uploaded by hand, so before the first
workflow release run `eas build --platform android --profile production` once
and upload that bundle in Play Console (an internal testing track is enough).
EAS increments the `versionCode`, so the workflow's next build can still be
submitted.

The dev application uses the `io.guallet.mobile.dev` identifier and is
distributed through EAS internal builds rather than a public store listing.

All three workflows run the shared mobile validation job first. The production
workflow expects the user-facing `version` in `app.config.ts` to change on every
release. After a successful Google Play submission it tags the released commit
`mobile-v<version>`, and every later push or manual run fails before building if
that version already has a tag. The first release has no tags, so it passes.
Android `versionCode` values are managed and incremented remotely by EAS.

The runtime version follows the app `version`, so an OTA update only reaches
builds with the same `version`. When a change on `develop` adds or upgrades
native code, bump `version` and run `EAS Build - Development`; otherwise
installed dev apps would receive JavaScript that their native code cannot
run.

### Pull request previews

Pull requests into `develop` that change the mobile app or its packages publish
an Android update to their own EAS branch, `pr-<number>`. No channel points to
these branches, so installed apps never download them. The workflow comments on
the pull request with a QR code; scan it with an Android device that has the
development-client build (`development` profile) installed to open the update.
The build must have the same app `version` as the pull request.

Previews are skipped for pull requests from forks and Dependabot, which get no
repository secrets. They do not wait for Mobile CI.

## Built with

![React Native](https://img.shields.io/badge/react_native-%2320232a.svg?style=for-the-badge&logo=react&logoColor=%2361DAFB)
![React Query](https://img.shields.io/badge/-React%20Query-FF4154?style=for-the-badge&logo=react%20query&logoColor=white)
![React Hook Form](https://img.shields.io/badge/React%20Hook%20Form-%23EC5990.svg?style=for-the-badge&logo=reacthookform&logoColor=white)
![Better Auth](https://img.shields.io/badge/better_auth-%23EC5990.svg?style=for-the-badge&logo=reacthookform&logoColor=white)
