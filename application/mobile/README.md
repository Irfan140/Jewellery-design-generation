# JDG mobile

Expo SDK 55 with React Native 0.83, Expo Router, TypeScript and React Native
StyleSheet. Use Bun 1.4.5 to match all three EAS profiles.
Install with `bun install --frozen-lockfile` from this directory.
Use `bun run android` with an Android SDK or `bun run ios` on macOS with Xcode
to build the development client. Start Metro with `bun run start`.

Keep the repository layout intact. Metro reads the shared gallery and studio
settings from `../shared` and the existing artwork from `../frontend/public`.
Run `bun run check` for type checking, lint and tests.

## Sign in

Use a development build with the `jdgstudio-dev` scheme. The native Better Auth
client keeps cookies in SecureStore. For local testing start `bun run dev` at
the repository root. With an Android device connected by USB, run
`adb reverse tcp:4100 tcp:4100` to make localhost reach Express. The iOS simulator
can use localhost directly. For another device, use an HTTPS backend reachable
from the phone. Set `EXPO_PUBLIC_API_URL` in the ignored `.env.development`
file and restart Metro. Google sign-in also requires a reachable
`BETTER_AUTH_URL` and matching Google redirect URI on the server.

Set the HTTPS origin in `.env.production` for a local release export or in your
EAS environment for a remote build. Only the public Express origin belongs in
this app. Keep database, Google client secrets and inference credentials on
the server. For a browser preview, set the backend's FRONTEND_ORIGIN to
the exact Expo web origin and use the same hostname for the API.

## Development walkthrough

1. From the repository root run `(cd application/backend && bun install --frozen-lockfile)`
   after switching branches. This picks up the Expo auth plugin. Start Docker
   and run `bun run dev` for the existing mock stack.
2. In a second terminal, enter `application/mobile`. Run
   `bun install --frozen-lockfile`. The default development API is
   `http://localhost:4100`. Copy `.env.example` to `.env.development`
   only if you need to change that default.
3. For Android, configure the Android SDK and JDK, start an emulator or
   connect a USB debugging device, check `adb devices`, then run
   `adb reverse tcp:4100 tcp:4100` and `bun run android`.
   Repeat the reverse command after reconnecting. On a Mac with Xcode
   use `bun run ios` for the simulator. The run command starts Metro.
   For subsequent JavaScript changes, use `bun run start` and open the
   installed development build. Rebuild after native module or scheme changes.
4. Open Gallery, choose Pearl cascade and tap Try this design. Register a
   test user. Confirm the prompt and seed 789 in Studio, then generate.
   Mock results use a fixture and carry the mock label.
5. Open the result, zoom, save a PNG and share it. Favourite the design,
   reuse its settings and generate a second design. From History compare
   the two, delete only a disposable test design, then sign out. Confirm
   that a different test account has its own history.
6. Check the same account on the web. For live testing, stop the mock
   launcher first and use `bun run dev:live` from the root. Live generation
   consumes Modal credits.

## Build checks

```sh
bun run check
bunx expo install --check
bunx expo-doctor
EXPO_PUBLIC_API_URL=https://api.example.test bunx expo export --platform all
```

The example HTTPS origin is for bundle validation only. Use your real backend
for distribution. Confirm the app identifier `com.irfan140.jdgstudio` and
signing configuration before creating a store build. The checked-in EAS
profiles cover development, internal preview and production.

## Build variants

`app.config.ts` defines shared settings and selects the app name, native
identifiers and callback scheme using APP_VARIANT from the EAS profile.

| EAS profile | APP_VARIANT | App | Android and iOS identifier | Scheme |
| --- | --- | --- | --- | --- |
| development | dev | JDG Dev | com.irfan140.jdgstudio.dev | jdgstudio-dev |
| preview | prev | JDG Preview | com.irfan140.jdgstudio.prev | jdgstudio-prev |
| production | prod | JDG | com.irfan140.jdgstudio | jdgstudio |

Local Metro defaults to dev. Use `APP_VARIANT=prev bunx expo config --type public`
to inspect preview settings. Set `EXPO_PUBLIC_API_URL` separately in each EAS
environment. Rebuild native clients after changing identifiers or schemes.

## Native Google sign-in

Set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID to the backend GOOGLE_CLIENT_ID in
.env.development and each EAS environment. Never copy the client secret.
In the same Google Cloud project register Android OAuth clients for each
package above and its signing certificate SHA-1 (EAS credentials, local
debug and Play signing keys can differ). No Firebase files are needed.
For iOS register each bundle ID and set EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID
per environment before building. Rebuild for native configuration changes.
Web keeps the existing browser callback. Native clients exchange the Google
ID token for a Better Auth session and stay on the original route.

## EAS builds and updates

Run `bun run build:development:android` for the Android development client.
Substitute preview or production for development, and ios or all for android.
Install a fresh native build after adding Google Sign-In, Updates or Observe.

Each profile uses its own update channel. Use the matching variant and EAS
environment when publishing. For example, after testing a preview build,
run `APP_VARIANT=prev eas update --channel preview --environment preview`
to publish compatible JavaScript and assets to preview clients. The fingerprint
runtime policy requires a new build when native dependencies change.
Expo Observe records launch metrics when the root renders and fonts finish
loading or fall back. Check Observe in the JDG Expo dashboard after release
build launches. No user identifiers or prompts are added to metrics.

## Android builds on GitHub Actions

After the workflow reaches main, open Actions → Android Build → Run workflow. Select a trusted branch and a profile. Preview (default) creates an installable APK, development creates a Metro development client APK, and production creates a Play Store AAB and increments the remote build number. Download the signed file from the run's Artifacts section within seven days. The workflow runs manually and does not submit to Google Play.

- Add an Expo access token with JDG project access as the GitHub Actions repository secret `EXPO_TOKEN`. Keep the token out of the app and Git.
- Use the existing EAS environments and Android signing keys. Check the public API URL and Google web client ID for each profile. Local EAS builds cannot read variables with Secret visibility. Register each package and its signing SHA-1 with Google.
- If a profile has no Android keystore, run `eas credentials -p android` interactively from this directory to set it up before starting the workflow. Preserve existing keys.
- GitHub hosts compilation. EAS supplies project metadata and managed signing credentials. Treat artifacts as shareable with repository readers. This workflow does not change the existing EAS cloud build scripts.
