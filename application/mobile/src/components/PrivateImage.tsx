import { useQuery } from '@tanstack/react-query'
import { Image } from 'expo-image'
import { memo, useMemo, useState } from 'react'
import { layout, Copy } from './ui'
import { designs, sessionHeaders } from '@/services/designs'
import type { Design } from '@shared/studio'

export const PrivateImage = memo(
  function PrivateImage({ design }: { design: Design }) {
    const [failed, setFailed] = useState(false)
    const { data, error } = useQuery({
      queryKey: ['imageHeaders'],
      queryFn: sessionHeaders,
      staleTime: 30000,
    })
    const source = useMemo(
      () => (data ? { uri: designs.image(design.id), headers: data } : null),
      [data, design.id],
    )
    if (error || failed) return <Copy variant="error">Preview unavailable.</Copy>
    return (
      <Image
        accessibilityLabel={design.prompt}
        style={layout.square}
        cachePolicy="none"
        recyclingKey={design.id}
        onError={() => setFailed(true)}
        source={source}
      />
    )
  },
  (a, b) => a.design.id === b.design.id && a.design.prompt === b.design.prompt,
)
