import { useMemo, type PropsWithChildren } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { auth } from '@/lib/auth'
import { studioKey } from '@/lib/studio'

export function Workspace({ children }: PropsWithChildren) {
  const session = auth.useSession()
  const user = session.data?.user.id
  // Keep in-flight work and cached private designs isolated on account changes.
  const cache = useMemo(() => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, meta: { user } }, mutations: { retry: false } },
    })
    client.setQueryDefaults(studioKey, { gcTime: Infinity })
    return client
  }, [user])
  return <QueryClientProvider client={cache}>{children}</QueryClientProvider>
}
