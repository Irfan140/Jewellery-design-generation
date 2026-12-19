import { useState } from 'react'
import { ScrollView, Pressable, StyleSheet, View } from 'react-native'
import { useDesign } from '@/hooks/useDesign'
import { router, useLocalSearchParams } from 'expo-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, ChevronUp, Sparkles } from 'lucide-react-native'
import { notificationAsync, NotificationFeedbackType } from 'expo-haptics'
import { buildPrompt, options, defaults, type Settings } from '@shared/studio'
import { generation, formValues, type Choices } from '@/schemas/studio'
import { useTheme } from '@/theme'
import { samples } from '@/lib/art'
import { designs } from '@/services/designs'
import { Button, Copy, layout, Page } from '@/components/ui'
import { Field } from '@/components/Field'
import { PrivateImage } from '@/components/PrivateImage'
import { Private } from './Account'

function Options({ choices, set }: { choices: Choices; set: (value: Choices) => void }) {
  const t = useTheme()
  return (
    <>
      {(Object.keys(options) as (keyof Choices)[]).map((key) => (
        <View key={key} style={layout.stack}>
          <Copy variant="label">{key}</Copy>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.choices}
          >
            {options[key].map((option) => {
              const selected = choices[key] === option
              return (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={[
                    s.chip,
                    {
                      borderColor: selected ? t.gold : t.line,
                      backgroundColor: selected ? t.panel : t.bg,
                    },
                  ]}
                  onPress={() => set({ ...choices, [key]: selected ? undefined : option })}
                >
                  <Copy style={{ color: selected ? t.gold : t.ink }}>{option}</Copy>
                </Pressable>
              )
            })}
          </ScrollView>
        </View>
      ))}
    </>
  )
}

function Editor({ initial }: { initial: Settings }) {
  const [values, set] = useState(() => formValues(initial))
  const [choices, choose] = useState<Choices>({})
  const text = buildPrompt(values.prompt, choices)
  const [advanced, toggle] = useState(false)
  const [example, cycle] = useState(0)
  const cache = useQueryClient()
  const update = (key: keyof typeof values) => (text: string) =>
    set((current) => ({ ...current, [key]: text }))
  const create = useMutation({
    mutationFn: async () => designs.create(generation(values, choices)),
    onSuccess: (design) => {
      cache.setQueryData(['design', design.id], design)
      void cache.invalidateQueries({ queryKey: ['library'] })
      void notificationAsync(NotificationFeedbackType.Success).catch(() => {})
    },
  })
  return (
    <Page>
      <Copy variant="title">Design studio</Copy>
      <View style={layout.stack}>
        <Field
          multiline
          maxLength={500}
          label="Describe your earrings"
          placeholder="Gold hoops with tiny emerald drops…"
          value={values.prompt}
          onChangeText={update('prompt')}
        />
        <View style={layout.row}>
          <Button
            title="Try a prompt"
            kind="link"
            icon={Sparkles}
            onPress={() => {
              set({
                ...values,
                prompt: samples[example].prompt,
                seed: String(samples[example].seed),
              })
              cycle((example + 1) % samples.length)
            }}
          />
          <Copy variant="meta">{values.prompt.length} / 500</Copy>
        </View>
      </View>
      <Options choices={choices} set={choose} />
      {values.prompt.trim() && text !== values.prompt.trim() ? (
        <Copy variant="meta">Generation prompt · {text}</Copy>
      ) : null}
      <Button
        title="Advanced settings"
        kind="outline"
        icon={advanced ? ChevronUp : ChevronDown}
        onPress={() => toggle(!advanced)}
      />
      {advanced && (
        <View style={layout.stack}>
          <Field
            label="Negative prompt"
            maxLength={500}
            value={values.negativePrompt}
            placeholder="What to avoid"
            onChangeText={update('negativePrompt')}
          />
          {(
            [
              ['seed', 'Seed · 0–4294967295'],
              ['strength', 'LoRA strength · 0–1.2'],
              ['guidanceScale', 'Guidance · 1–15'],
              ['steps', 'Steps · 5–50'],
            ] as const
          ).map(([key, label]) => (
            <Field
              key={key}
              label={label}
              keyboardType={key === 'seed' || key === 'steps' ? 'number-pad' : 'decimal-pad'}
              value={values[key]}
              placeholder={key === 'seed' ? 'Random' : undefined}
              onChangeText={update(key)}
            />
          ))}
        </View>
      )}
      <Button
        title={create.isPending ? 'Creating your design…' : 'Generate design'}
        icon={Sparkles}
        disabled={create.isPending || !values.prompt.trim()}
        onPress={() => create.mutate()}
      />
      {create.isPending && (
        <Copy variant="meta">The first generation can take up to three minutes.</Copy>
      )}
      {create.error && (
        <Copy variant="error" accessibilityRole="alert">
          {create.error.message}
        </Copy>
      )}
      {create.data && <Result id={create.data.id} />}
      <Copy variant="meta">Designs are saved automatically in your history.</Copy>
    </Page>
  )
}

function Result({ id }: { id: string }) {
  const { data } = useDesign(id)
  if (!data) return null
  return (
    <View style={layout.stack}>
      <Copy variant="label">
        {data.mode === 'mock' ? 'Mock preview' : 'Your design'} · Seed {data.seed}
      </Copy>
      <PrivateImage key={id} design={data} />
      <Copy>{data.prompt}</Copy>
      <Button title="View design" onPress={() => router.push('/design/' + id)} />
    </View>
  )
}

function Reuse({ id }: { id: string }) {
  const { data, error } = useDesign(id)
  if (data === null) return <Editor initial={defaults} />
  if (!data)
    return (
      <Page>
        <Copy>{error?.message ?? 'Loading settings…'}</Copy>
        <Button title="New design" onPress={() => router.replace('/studio')} />
      </Page>
    )
  return <Editor initial={data} />
}
export function Studio() {
  const { sample, reuse } = useLocalSearchParams<{ sample?: string; reuse?: string }>()
  if (reuse)
    return (
      <Private>
        <Reuse key={reuse} id={reuse} />
      </Private>
    )
  const item = sample === undefined ? undefined : samples[Number(sample)]
  return (
    <Private>
      <Editor
        key={sample}
        initial={{ ...defaults, prompt: item?.prompt ?? '', seed: item?.seed }}
      />
    </Private>
  )
}
const s = StyleSheet.create({
  choices: { gap: 8 },
  chip: {
    paddingHorizontal: 16,
    borderRadius: 22,
    minHeight: 44,
    justifyContent: 'center',
    borderWidth: 1,
  },
})
