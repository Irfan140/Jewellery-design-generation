import { useNetworkState } from 'expo-network'
import { useState } from 'react'
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { Check, Heart, Columns2 } from 'lucide-react-native'
import { Button, Copy, layout, Page } from '@/components/ui'
import { PrivateImage } from '@/components/PrivateImage'
import { useTheme } from '@/theme'
import { designs } from '@/services/designs'
import { Private } from './Account'

function Library({ favorites }: { favorites: boolean }) {
  const [page, setPage] = useState(1)
  const [first, pick] = useState<string | null>(null)
  const t = useTheme()
  const network = useNetworkState()
  const offline = network.isConnected === false || network.isInternetReachable === false
  const query = useQuery({
    queryKey: ['library', favorites, page],
    queryFn: () => designs.list(page, favorites),
  })
  function select(id: string) {
    if (first === null) return router.push('/design/' + id)
    if (!first || id === first) return pick(first ? '' : id)
    router.push({ pathname: '/compare', params: { left: first, right: id } })
    pick(null)
  }
  return (
    <Page
      back={favorites}
      key={page}
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching}
          onRefresh={() => void query.refetch()}
          tintColor={t.gold}
        />
      }
    >
      <Copy variant="title">{favorites ? 'Favourites' : 'Design history'}</Copy>
      <View style={layout.row}>
        <Button
          kind="link"
          title={first === null ? 'Compare' : 'Cancel'}
          icon={Columns2}
          onPress={() => pick(first === null ? '' : null)}
        />
        {!favorites && (
          <Button
            kind="link"
            title="Favourites"
            icon={Heart}
            onPress={() => router.push('/favourites')}
          />
        )}
      </View>
      {first !== null && (
        <Copy variant="meta">
          {first ? 'Choose a second design.' : 'Choose two designs to compare.'}
        </Copy>
      )}
      {offline && <Copy variant="meta">You’re offline. Pull to refresh when you reconnect.</Copy>}
      {query.isPending && !offline && (
        <View style={layout.grid} accessibilityLabel="Loading designs">
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={[layout.half, s.card]}>
              <View style={[layout.square, { backgroundColor: t.panel }]} />
              <View style={[s.placeholder, { backgroundColor: t.panel }]} />
            </View>
          ))}
        </View>
      )}
      {query.error && !offline && (
        <>
          <Copy variant="error">{query.error.message}</Copy>
          <Button kind="outline" title="Retry" onPress={() => void query.refetch()} />
        </>
      )}
      {query.data?.items.length === 0 && (
        <>
          <Copy>
            {page > 1
              ? 'No more designs.'
              : favorites
                ? 'Tap the heart on a design to save it here.'
                : 'Your first design will appear here.'}
          </Copy>
          {page === 1 && <Button title="Open studio" onPress={() => router.navigate('/studio')} />}
        </>
      )}
      <View style={layout.grid}>
        {query.data?.items.map((d) => (
          <Pressable
            key={d.id}
            accessibilityRole="button"
            accessibilityState={{ selected: d.id === first }}
            accessibilityLabel={d.prompt}
            style={[layout.half, s.card]}
            onPress={() => select(d.id)}
          >
            <PrivateImage design={d} thumbnail />
            {(d.id === first || d.favorite) && (
              <View style={s.badge}>
                {d.id === first ? (
                  <Check size={20} color="white" />
                ) : (
                  <Heart size={16} color="white" fill="white" />
                )}
              </View>
            )}
            <Copy numberOfLines={2}>{d.prompt}</Copy>
            <Copy variant="meta">
              {new Date(d.createdAt).toLocaleDateString()} · {d.mode}
            </Copy>
          </Pressable>
        ))}
      </View>
      {(page > 1 || query.data?.hasMore) && (
        <View style={layout.row}>
          <Button
            kind="link"
            disabled={page === 1}
            title="Previous"
            onPress={() => setPage(page - 1)}
          />
          <Copy variant="meta">Page {page}</Copy>
          <Button
            kind="link"
            disabled={!query.data?.hasMore}
            title="Next"
            onPress={() => setPage(page + 1)}
          />
        </View>
      )}
    </Page>
  )
}
export function History() {
  return (
    <Private>
      <Library favorites={false} />
    </Private>
  )
}
export function Favourites() {
  return (
    <Private back>
      <Library favorites />
    </Private>
  )
}
const s = StyleSheet.create({
  placeholder: { height: 14, width: '75%', borderRadius: 5 },
  card: { gap: 6 },
  badge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#231b13a8',
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
