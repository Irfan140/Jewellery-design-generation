import type { ExpoConfig } from 'expo/config'

// EAS supplies APP_VARIANT through each build profile. Local Metro defaults to dev.
export default function appConfig(): ExpoConfig {
  const variant = process.env.APP_VARIANT ?? 'dev'
  if (variant !== 'dev' && variant !== 'prev' && variant !== 'prod') {
    throw new Error('APP_VARIANT must be dev, prev or prod')
  }

  const names = { dev: 'JDG Dev', prev: 'JDG Preview', prod: 'JDG' }
  const id = variant === 'prod' ? 'com.irfan140.jdgstudio' : `com.irfan140.jdgstudio.${variant}`

  return {
    name: names[variant],
    slug: 'jdg-studio',
    version: '1.0.0',
    scheme: variant === 'prod' ? 'jdgstudio' : `jdgstudio-${variant}`,
    ios: { bundleIdentifier: id },
    android: { package: id },
    orientation: 'portrait',
    userInterfaceStyle: 'automatic',
    plugins: [
      'expo-router',
      'expo-font',
      'expo-secure-store',
      'expo-web-browser',
      [
        'expo-media-library',
        {
          savePhotosPermission: 'Save your JDG designs to Photos.',
          granularPermissions: [],
        },
      ],
    ],
  }
}
