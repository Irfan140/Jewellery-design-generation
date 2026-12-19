import { router, useLocalSearchParams } from 'expo-router'
import { View } from 'react-native'
import { Button, Copy, layout, Page } from '@/components/ui'
import { PrivateImage } from '@/components/PrivateImage'
import { Private } from '@/features/Account'
import { useDesign } from '@/hooks/useDesign'

function Column({ id }: { id: string }) {
  const { data, error } = useDesign(id)
  return (
    <View style={[layout.half, layout.stack]}>
      {data ? (
        <>
          <PrivateImage design={data} />
          <Copy variant="label">{data.mode}</Copy>
          <Copy>{data.prompt}</Copy>
          <Copy variant="meta">
            Seed {data.seed}
            {'\n'}Strength {data.strength}
            {'\n'}Guidance {data.guidanceScale}
            {'\n'}
            {data.steps} steps
          </Copy>
          {!!data.negativePrompt && <Copy variant="meta">Avoid {data.negativePrompt}</Copy>}
          <Button kind="outline" title="View" onPress={() => router.push('/design/' + data.id)} />
        </>
      ) : (
        <Copy>{error?.message ?? 'Loading…'}</Copy>
      )}
    </View>
  )
}
export default function Compare() {
  const { left, right } = useLocalSearchParams<{ left: string; right: string }>()
  return (
    <Private back>
      <Page back>
        <Copy variant="title">Compare designs</Copy>
        <View style={layout.grid}>
          <Column id={left} />
          <Column id={right} />
        </View>
      </Page>
    </Private>
  )
}
