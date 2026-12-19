// The Expo auth session consumes the callback. Keep its cookie out of navigation
// state and leave the originating screen (including its gallery seed) in place.
export function redirectSystemPath({ path }: { path: string }) {
  return path.startsWith('jdgstudio://auth-complete') ? null : path
}
