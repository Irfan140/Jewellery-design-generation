import { router, useLocalSearchParams } from 'expo-router'
import { Image } from 'expo-image'
import { Button, Page, Copy, layout } from '@/components/ui'
import { samples } from '@/lib/art'

export default function Sample() {
  const { index } = useLocalSearchParams<{ index: string }>()
  const item = samples[Number(index)]
  if (!item)
    return (
      <Page back>
        <Copy>Design unavailable.</Copy>
      </Page>
    )
  return (
    <Page back>
      <Image source={item.image} style={layout.square} accessibilityLabel={item.name} />
      <Copy variant="title">{item.name}</Copy>
      <Copy>{item.prompt}</Copy>
      <Copy variant="meta">JDG collection · Seed {item.seed}</Copy>
      <Button
        title="Try this design"
        onPress={() => router.navigate({ pathname: '/studio', params: { sample: index } })}
      />
    </Page>
  )
}
