# JDG mobile

Expo SDK 55 with React Native 0.83, Expo Router, TypeScript and React Native
StyleSheet. Install with `bun install --frozen-lockfile` from this directory.
Use `bun run android` with an Android SDK or `bun run ios` on macOS with Xcode
to build the development client. Start Metro with `bun run start`.

Keep the repository layout intact. Metro reads the shared gallery and studio
settings from `../shared` and the existing artwork from `../frontend/public`.
Run `bun run check` for type checking, lint and tests.
