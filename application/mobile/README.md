# JDG mobile

Expo SDK 55 with React Native 0.83, Expo Router, TypeScript and React Native
StyleSheet. Install with `bun install --frozen-lockfile` from this directory.
Use `bun run android` with an Android SDK or `bun run ios` on macOS with Xcode
to build the development client. Start Metro with `bun run start`.

Keep the repository layout intact. Metro reads the shared gallery and studio
settings from `../shared` and the existing artwork from `../frontend/public`.
Run `bun run check` for type checking, lint and tests.

## Sign in

Use a development build with the `jdgstudio` scheme. The native Better Auth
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
