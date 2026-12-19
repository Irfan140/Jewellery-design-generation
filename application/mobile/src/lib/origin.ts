export function apiOrigin(value: string | undefined, development: boolean) {
  const raw = value?.trim() || (development ? 'http://localhost:4100' : '')
  try {
    const url = new URL(raw)
    if (
      url.origin !== raw.replace(/\/$/, '') ||
      !(url.protocol === 'https:' || (development && url.protocol === 'http:'))
    )
      return null
    return url.origin
  } catch {
    return null
  }
}
