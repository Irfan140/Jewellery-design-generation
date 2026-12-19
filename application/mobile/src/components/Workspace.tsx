import { useMemo, type PropsWithChildren } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { auth } from '@/lib/auth'

export function Workspace({ children }: PropsWithChildren) {
  const session = auth.useSession()
  const user = session.data?.user.id
  // Keep in-flight work and cached private designs isolated on account changes.
  const cache = useMemo(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: false, meta: { user } }, mutations: { retry: false } },
      }),
    [user],
  )
  return <QueryClientProvider client={cache}>{children}</QueryClientProvider>
}
