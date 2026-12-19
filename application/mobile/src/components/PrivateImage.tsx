import { useQuery } from '@tanstack/react-query'
import { Image } from 'expo-image'
import { memo, useMemo, useState } from 'react'
import { Pressable } from 'react-native'
import { layout, Copy } from './ui'
import { designs, sessionHeaders } from '@/services/designs'
import { auth } from '@/lib/auth'
import { useTheme } from '@/theme'
import type { Design } from '@shared/studio'

type Props = { design: Design; thumbnail?: boolean }

export const PrivateImage = memo(
  function PrivateImage({ design, thumbnail = false }: Props) {
    const [failed, setFailed] = useState(false)
    const { panel } = useTheme()
    const session = auth.useSession().data?.session.id
    const { data, error, refetch } = useQuery({
      queryKey: ['imageHeaders', session],
      queryFn: sessionHeaders,
      enabled: !!session,
      staleTime: 30000,
    })
    // Keep cookies out of cache keys. A fresh session cannot reuse another session's images.
    const uri = designs.image(design.id) + (thumbnail ? '?view=thumbnail' : '')
    const source = useMemo(
      () => (session && data ? { uri, headers: data, cacheKey: session + ':' + uri } : null),
      [data, session, uri],
    )
    if (error || failed)
      return (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setFailed(false)
            void refetch()
          }}
        >
          <Copy variant="error">Preview unavailable. Tap to retry.</Copy>
        </Pressable>
      )
    return (
      <Image
        accessibilityLabel={design.prompt}
        style={[layout.square, { backgroundColor: panel }]}
        cachePolicy="memory"
        recyclingKey={source?.cacheKey}
        onError={() => setFailed(true)}
        source={source}
      />
    )
  },
  (a, b) =>
    a.design.id === b.design.id &&
    a.design.prompt === b.design.prompt &&
    a.thumbnail === b.thumbnail,
)
