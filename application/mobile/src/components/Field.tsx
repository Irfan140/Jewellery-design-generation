import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native'
import { font, useTheme } from '@/theme'
import { Copy } from './ui'

export function Field({ label, style, ...input }: TextInputProps & { label: string }) {
  const t = useTheme()
  return (
    <View style={s.field}>
      <Copy>{label}</Copy>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={t.muted}
        selectionColor={t.gold}
        style={[s.input, { borderColor: t.line, color: t.ink }, input.multiline && s.multi, style]}
        {...input}
      />
    </View>
  )
}
const s = StyleSheet.create({
  field: { gap: 7, flexGrow: 1 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    fontFamily: font.body,
    fontSize: 16,
    minHeight: 50,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  multi: { minHeight: 106, textAlignVertical: 'top' },
})
