import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'
import { useEffect, useState } from 'react'
import { ScrollView, Pressable, StyleSheet, View } from 'react-native'
import { useDesign } from '@/hooks/useDesign'
import { router, useLocalSearchParams } from 'expo-router'
import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, ChevronUp, Sparkles } from 'lucide-react-native'
import { notificationAsync, NotificationFeedbackType } from 'expo-haptics'
import {
  generationStatus,
  variation,
  buildPrompt,
  options,
  defaults,
  type Settings,
} from '@shared/studio'
import { openDraft, saveDraft, resultKey, type StudioResult } from '@/lib/studio'
import { generation, type Choices } from '@/schemas/studio'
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

function Progress({ started }: { started: number }) {
  const [now, tick] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const { elapsed, message } = generationStatus(started, now)
  const theme = useTheme()
  const pulse = useSharedValue(0.45)
  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: 900 }), -1, true)
    return () => cancelAnimation(pulse)
  }, [pulse])
  const animation = useAnimatedStyle(() => ({ opacity: pulse.value }))
  return (
    <View style={layout.stack}>
      <Copy variant="subtitle">Creating your earrings… {elapsed}</Copy>
      <Copy variant="meta">{message}</Copy>
      <Button
        title="Continue in background"
        kind="link"
        onPress={() => router.navigate('/history')}
      />
      <Animated.View
        style={[layout.square, s.loading, { backgroundColor: theme.panel }, animation]}
      >
        <Sparkles color={theme.gold} size={38} />
      </Animated.View>
    </View>
  )
}

function Editor({ initial, source }: { initial: Settings; source?: string }) {
  const cache = useQueryClient()
  const [draft, setDraft] = useState(() => openDraft(cache, initial, source))
  const { values, choices, advanced } = draft
  useEffect(() => saveDraft(cache, draft), [cache, draft])
  const { data: result } = useQuery<StudioResult>({
    queryKey: resultKey,
    enabled: false,
    initialData: null,
  })
  const text = buildPrompt(values.prompt, choices)
  const [invalid, setInvalid] = useState('')
  const [example, cycle] = useState(0)
  const update = (key: keyof typeof values) => (text: string) =>
    setDraft((current) => ({ ...current, values: { ...current.values, [key]: text } }))
  const [started] = useMutationState({
    filters: { mutationKey: ['generate-design'], status: 'pending' },
    select: (mutation) => mutation.state.submittedAt,
  })
  const create = useMutation({
    mutationKey: ['generate-design'],
    retry: false,
    mutationFn: designs.create,
    onError: (error, settings) => {
      cache.setQueryData<StudioResult>(resultKey, { error: error.message, settings })
    },
    onSuccess: (design) => {
      cache.setQueryData<StudioResult>(resultKey, { id: design.id })
      cache.setQueryData(['design', design.id], design)
      void cache.invalidateQueries({ queryKey: ['library'] })
      void notificationAsync(NotificationFeedbackType.Success).catch(() => {})
    },
  })
  const busy = create.isPending || started !== undefined
  function submit() {
    if (busy) return
    try {
      setInvalid('')
      create.mutate(generation(values, choices))
    } catch (error) {
      setInvalid(error instanceof Error ? error.message : 'Check your settings.')
    }
  }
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
              setDraft({
                ...draft,
                values: {
                  ...values,
                  prompt: samples[example].prompt,
                  seed: String(samples[example].seed),
                },
              })
              cycle((example + 1) % samples.length)
            }}
          />
          <Copy variant="meta">{values.prompt.length} / 500</Copy>
        </View>
      </View>
      <Options choices={choices} set={(choices) => setDraft({ ...draft, choices })} />
      {values.prompt.trim() && text !== values.prompt.trim() ? (
        <Copy variant="meta">Generation prompt · {text}</Copy>
      ) : null}
      <Button
        title="Advanced settings"
        kind="outline"
        icon={advanced ? ChevronUp : ChevronDown}
        onPress={() => setDraft({ ...draft, advanced: !advanced })}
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
        title={busy ? 'Generating…' : 'Generate design'}
        icon={Sparkles}
        disabled={busy || !values.prompt.trim()}
        onPress={submit}
      />
      {busy ? (
        <Progress started={started ?? create.submittedAt} />
      ) : invalid ? (
        <Copy variant="error" accessibilityRole="alert">
          {invalid}
        </Copy>
      ) : result && 'error' in result ? (
        <View style={layout.stack}>
          <Copy variant="error" accessibilityRole="alert">
            {result.error} Check History before retrying.
          </Copy>
          <Button
            title="Retry generation"
            kind="outline"
            onPress={() => create.mutate(result.settings)}
          />
        </View>
      ) : result ? (
        <Result id={result.id} vary={create.mutate} />
      ) : null}
      <Copy variant="meta">Designs are saved automatically in your history.</Copy>
    </Page>
  )
}

function Result({ id, vary }: { id: string; vary: (settings: Settings) => void }) {
  const { data } = useDesign(id)
  if (!data) return null
  return (
    <View style={layout.stack}>
      <Copy variant="label">
        {data.mode === 'mock' ? 'Mock preview' : 'Your design'} · Seed {data.seed}
      </Copy>
      <PrivateImage key={id} design={data} />
      <Copy>{data.prompt}</Copy>
      <Button title="Generate variation" icon={Sparkles} onPress={() => vary(variation(data))} />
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
  return <Editor initial={data} source={id} />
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
        source={item ? `sample-${sample}` : undefined}
        initial={{ ...defaults, prompt: item?.prompt ?? '', seed: item?.seed }}
      />
    </Private>
  )
}
const s = StyleSheet.create({
  loading: { alignItems: 'center', justifyContent: 'center' },
  choices: { gap: 8 },
  chip: {
    paddingHorizontal: 16,
    borderRadius: 22,
    minHeight: 44,
    justifyContent: 'center',
    borderWidth: 1,
  },
})
