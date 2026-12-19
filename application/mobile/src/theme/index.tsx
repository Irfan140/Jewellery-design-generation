import { createContext, useContext, useState, type PropsWithChildren } from 'react'
import { useColorScheme } from 'react-native'
import { StatusBar } from 'expo-status-bar'

const light = {
  bg: '#fcf9f3',
  panel: '#f2eadf',
  ink: '#29241f',
  muted: '#73675c',
  gold: '#8c5a20',
  line: '#e2d7c7',
  danger: '#a73030',
  dark: false,
}
const dark = {
  bg: '#1d1a17',
  panel: '#2c2722',
  ink: '#fff5e4',
  muted: '#c9beae',
  gold: '#ebc180',
  line: '#494039',
  danger: '#ff9d96',
  dark: true,
}
export const font = {
  serif: 'Cormorant',
  italic: 'CormorantItalic',
  body: 'Inter',
  bold: 'InterMedium',
}
const Theme = createContext({ ...light, toggle: () => {} })
export const useTheme = () => useContext(Theme)

export function ThemeProvider({ children }: PropsWithChildren) {
  const system = useColorScheme()
  const [override, setOverride] = useState<boolean>()
  const colors = (override ?? system === 'dark') ? dark : light
  return (
    <Theme.Provider value={{ ...colors, toggle: () => setOverride(!colors.dark) }}>
      <StatusBar style={colors.dark ? 'light' : 'dark'} />
      {children}
    </Theme.Provider>
  )
}
