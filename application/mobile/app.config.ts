import type { ExpoConfig } from 'expo/config'

// EAS supplies APP_VARIANT through each build profile. Local Metro defaults to dev.
export default function appConfig(): ExpoConfig {
  const variant = process.env.APP_VARIANT ?? 'dev'
  if (variant !== 'dev' && variant !== 'prev' && variant !== 'prod') {
    throw new Error('APP_VARIANT must be dev, prev or prod')
  }

  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID
  const googlePlugins: NonNullable<ExpoConfig['plugins']> = iosClientId
    ? [
        [
          '@react-native-google-signin/google-signin',
          { iosUrlScheme: iosClientId.split('.').reverse().join('.') },
        ],
      ]
    : []

  const projectId = '348e6a80-da0d-4e56-89c7-c65a5705e6ee'
  const names = { dev: 'JDG Dev', prev: 'JDG Preview', prod: 'JDG' }
  const id = variant === 'prod' ? 'com.irfan140.jdgstudio' : `com.irfan140.jdgstudio.${variant}`

  return {
    name: names[variant],
    slug: 'jdg-studio',
    owner: 'irfan140',
    extra: { eas: { projectId } },
    updates: { url: `https://u.expo.dev/${projectId}` },
    runtimeVersion: { policy: 'fingerprint' },
    version: '1.0.0',
    scheme: variant === 'prod' ? 'jdgstudio' : `jdgstudio-${variant}`,
    ios: { bundleIdentifier: id },
    icon: './assets/icon.png',
    web: { favicon: './assets/favicon.png' },
    android: {
      package: id,
      adaptiveIcon: {
        foregroundImage: './assets/adaptive.png',
        monochromeImage: './assets/monochrome.png',
        backgroundColor: '#211812',
      },
    },
    orientation: 'portrait',
    userInterfaceStyle: 'automatic',
    plugins: [
      ...googlePlugins,
      'expo-router',
      [
        'expo-splash-screen',
        { image: './assets/adaptive.png', imageWidth: 200, backgroundColor: '#211812' },
      ],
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
