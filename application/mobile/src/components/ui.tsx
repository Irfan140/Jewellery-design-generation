import { type PropsWithChildren, type ReactNode } from 'react'
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type TextProps,
  type ScrollViewProps,
  Platform,
  KeyboardAvoidingView,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ArrowLeft, Moon, Sun, type LucideIcon } from 'lucide-react-native'
import { router } from 'expo-router'
import Svg, { Path } from 'react-native-svg'
import { font, useTheme } from '@/theme'

export function Copy({
  variant = 'body',
  style,
  ...props
}: TextProps & { variant?: 'title' | 'subtitle' | 'body' | 'label' | 'meta' | 'error' }) {
  const t = useTheme()
  const color =
    variant === 'label'
      ? t.gold
      : variant === 'meta'
        ? t.muted
        : variant === 'error'
          ? t.danger
          : t.ink
  return <Text style={[{ color, fontFamily: font.body }, s[variant], style]} {...props} />
}
export function Button({
  title,
  icon: Icon,
  onPress,
  disabled = false,
  kind = 'solid',
}: {
  title: string
  icon?: LucideIcon | (() => React.JSX.Element)
  onPress: () => void
  disabled?: boolean
  kind?: 'solid' | 'outline' | 'link' | 'ivory'
}) {
  const t = useTheme()
  const color =
    kind === 'solid' ? t.bg : kind === 'ivory' ? '#2d231b' : kind === 'link' ? t.gold : t.ink
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        kind === 'link'
          ? s.link
          : kind === 'outline'
            ? [s.outline, { borderColor: t.line }]
            : { backgroundColor: kind === 'ivory' ? '#fff0d4' : t.ink },
        (disabled || pressed) && s.dim,
      ]}
    >
      {Icon && <Icon size={17} color={color} />}
      <Text style={[s.buttonText, { color }]}>{title}</Text>
    </Pressable>
  )
}
export function IconButton({
  icon: Icon,
  label,
  onPress,
  active,
  disabled,
}: {
  icon: LucideIcon
  label: string
  onPress: () => void
  active?: boolean
  disabled?: boolean
}) {
  const t = useTheme()
  return (
    <Pressable
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [s.icon, (pressed || disabled) && s.dim]}
    >
      <Icon
        size={22}
        color={active ? t.gold : t.ink}
        strokeWidth={1.65}
        fill={active ? t.gold : 'none'}
      />
    </Pressable>
  )
}
export function Page({
  children,
  back = false,
  action,
  ...scroll
}: PropsWithChildren<ScrollViewProps & { back?: boolean; action?: ReactNode }>) {
  const t = useTheme()
  return (
    <SafeAreaView
      edges={back ? ['top', 'bottom'] : ['top']}
      style={[s.fill, { backgroundColor: t.bg }]}
    >
      <View style={s.header}>
        {back && (
          <IconButton
            icon={ArrowLeft}
            label="Go back"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          />
        )}
        <View style={s.brand}>
          <Svg width={28} height={28} viewBox="-21 -21 42 42">
            {Array.from({ length: 8 }, (_, i) => (
              <Path
                key={i}
                d="M0-20Q-12-10 0 0Q12-10 0-20Z"
                fill="none"
                stroke={t.gold}
                strokeWidth={1.3}
                rotation={i * 45}
              />
            ))}
          </Svg>
          <Text style={[s.logo, { color: t.ink }]}>JDG</Text>
        </View>
        {action}
        <IconButton
          label={t.dark ? 'Light theme' : 'Dark theme'}
          icon={t.dark ? Sun : Moon}
          onPress={t.toggle}
        />
      </View>
      <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.page} {...scroll}>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}
export const layout = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  stack: { gap: 12 },
  grow: { flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 20 },
  half: { width: '48%' },
  square: { width: '100%', aspectRatio: 1, borderRadius: 12, backgroundColor: '#928779' },
})
const s = StyleSheet.create({
  fill: { flex: 1 },
  header: {
    width: '100%',
    alignSelf: 'center',
    maxWidth: 720,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    height: 64,
  },
  brand: { flex: 1, flexDirection: 'row', gap: 8, alignItems: 'center', marginLeft: 6 },
  logo: { fontFamily: font.serif, fontSize: 30, letterSpacing: 2 },
  page: {
    width: '100%',
    alignSelf: 'center',
    maxWidth: 720,
    padding: 20,
    paddingTop: 8,
    gap: 20,
    paddingBottom: 42,
  },
  title: { fontFamily: font.serif, fontSize: 39, lineHeight: 44 },
  subtitle: { fontFamily: font.serif, fontSize: 26, lineHeight: 30 },
  label: { fontFamily: font.bold, fontSize: 11, letterSpacing: 2, textTransform: 'uppercase' },
  body: { fontSize: 15, lineHeight: 23 },
  meta: { fontSize: 13, lineHeight: 20 },
  error: { fontSize: 14, lineHeight: 21 },
  button: {
    paddingHorizontal: 16,
    minHeight: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    flexDirection: 'row',
  },
  outline: { borderWidth: 1 },
  link: { paddingHorizontal: 0, minHeight: 44 },
  icon: { height: 44, width: 44, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontFamily: font.bold, fontSize: 14 },
  dim: { opacity: 0.5 },
})
