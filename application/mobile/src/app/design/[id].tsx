import { forgetDesign } from '@/lib/library'
import { Zoom } from '@/components/Zoom'
import { ExportButtons } from '@/components/ExportButtons'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { Heart, RotateCcw, Trash2 } from 'lucide-react-native'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { selectionAsync } from 'expo-haptics'
import type { Design } from '@shared/studio'
import { Button, Copy, IconButton, layout, Page } from '@/components/ui'
import { PrivateImage } from '@/components/PrivateImage'
import { Private } from '@/features/Account'
import { useDesign } from '@/hooks/useDesign'
import { designs } from '@/services/designs'

function Details({ id }: { id: string }) {
  const cache = useQueryClient()
  const { data, error, refetch } = useDesign(id)
  const [confirm, ask] = useState(false)
  const update = useMutation({
    mutationFn: (action: 'delete' | 'favorite') =>
      action === 'delete' ? designs.remove(id) : designs.favorite(id, !data?.favorite),
    onSuccess: async (_, action) => {
      if (action === 'delete') {
        await forgetDesign(cache, id)
        router.dismissTo('/history')
      } else {
        cache.setQueryData<Design>(
          ['design', id],
          (prev) => prev && { ...prev, favorite: !prev.favorite },
        )
        void selectionAsync().catch(() => {})
      }
      void cache.invalidateQueries({ queryKey: ['library'] })
    },
  })
  if (!data)
    return (
      <Page back>
        <Copy>{error?.message ?? 'Loading design…'}</Copy>
        {error && <Button title="Retry" onPress={() => void refetch()} />}
      </Page>
    )
  return (
    <Page back>
      <View style={layout.row}>
        <Copy variant="label">{data.mode === 'mock' ? 'Mock preview' : 'Generated design'}</Copy>
        <IconButton
          icon={Heart}
          label={data.favorite ? 'Remove from favourites' : 'Add to favourites'}
          active={data.favorite}
          disabled={update.isPending}
          onPress={() => update.mutate('favorite')}
        />
      </View>
      <Zoom>
        <PrivateImage design={data} />
      </Zoom>
      <ExportButtons id={data.id} />
      <Copy>{data.prompt}</Copy>
      {!!data.negativePrompt && <Copy variant="meta">Avoid {data.negativePrompt}</Copy>}
      <Copy variant="meta">
        Seed {data.seed} · Strength {data.strength} · Guidance {data.guidanceScale} · {data.steps}{' '}
        steps
      </Copy>
      <Button
        title="Reuse settings"
        icon={RotateCcw}
        onPress={() => router.navigate({ pathname: '/studio', params: { reuse: id } })}
      />
      {update.error && <Copy variant="error">{update.error.message}</Copy>}
      {confirm ? (
        <View style={layout.stack}>
          <Copy>Delete this design permanently from your account?</Copy>
          <Button
            title="Delete permanently"
            disabled={update.isPending}
            onPress={() => update.mutate('delete')}
          />
          <Button
            kind="outline"
            title="Cancel"
            disabled={update.isPending}
            onPress={() => ask(false)}
          />
        </View>
      ) : (
        <Button title="Delete design" icon={Trash2} kind="link" onPress={() => ask(true)} />
      )}
    </Page>
  )
}
export default function DesignPage() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return (
    <Private back>
      <Details key={id} id={id} />
    </Private>
  )
}
