import { useEffect } from 'react'
import { AppMetrics, AppMetricsRoot } from 'expo-observe'
import { Workspace } from '@/components/Workspace'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { Stack } from 'expo-router'
import { useFonts } from 'expo-font'
import { CormorantGaramond_600SemiBold } from '@expo-google-fonts/cormorant-garamond/600SemiBold'
import { CormorantGaramond_500Medium_Italic } from '@expo-google-fonts/cormorant-garamond/500Medium_Italic'
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular'
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium'
import { ThemeProvider } from '@/theme'
import { layout } from '@/components/ui'

export default function Root() {
  const [ready, error] = useFonts({
    Cormorant: CormorantGaramond_600SemiBold,
    CormorantItalic: CormorantGaramond_500Medium_Italic,
    Inter: Inter_400Regular,
    InterMedium: Inter_500Medium,
  })
  const interactive = ready || Boolean(error)
  useEffect(() => {
    if (interactive) AppMetrics.markInteractive()
  }, [interactive])
  if (!interactive) return null
  return (
    <AppMetricsRoot>
      <GestureHandlerRootView style={layout.grow}>
        <ThemeProvider>
          <Workspace>
            <Stack screenOptions={{ headerShown: false }} />
          </Workspace>
        </ThemeProvider>
      </GestureHandlerRootView>
    </AppMetricsRoot>
  )
}
