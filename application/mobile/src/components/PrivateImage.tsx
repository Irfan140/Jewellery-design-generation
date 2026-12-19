import { useQuery } from '@tanstack/react-query'
import { Image } from 'expo-image'
import { useState } from 'react'
import { layout, Copy } from './ui'
import { designs, sessionHeaders } from '@/services/designs'
import type { Design } from '@shared/studio'

export function PrivateImage({ design }: { design: Design }) {
  const [failed, setFailed] = useState(false)
  const { data, error } = useQuery({
    queryKey: ['imageHeaders'],
    queryFn: sessionHeaders,
    staleTime: 30000,
  })
  if (error || failed) return <Copy variant="error">Preview unavailable.</Copy>
  return (
    <Image
      accessibilityLabel={design.prompt}
      style={layout.square}
      cachePolicy="none"
      recyclingKey={design.id}
      onError={() => setFailed(true)}
      source={data ? { uri: designs.image(design.id), headers: data } : null}
    />
  )
}
