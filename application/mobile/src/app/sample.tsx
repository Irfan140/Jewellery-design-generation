import { useState } from 'react'
import { router, useLocalSearchParams } from 'expo-router'
import { Image } from 'expo-image'
import { FlatList, View } from 'react-native'
import { ChevronLeft, ChevronRight } from 'lucide-react-native'
import { Button, Page, Copy, layout, IconButton } from '@/components/ui'
import { Zoom } from '@/components/Zoom'
import { samples } from '@/lib/art'

function Preview({ initial }: { initial: number }) {
  const [position, select] = useState(initial)
  const [width, measure] = useState(0)
  const item = samples[position]
  function move(delta: number) {
    router.setParams({ index: String(position + delta) })
  }
  return (
    <Page back>
      <View onLayout={(e) => measure(e.nativeEvent.layout.width)}>
        {width > 0 && (
          <FlatList
            key={width}
            data={samples}
            initialScrollIndex={initial}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(entry) => entry.src}
            getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
            onScroll={(e) =>
              select(
                Math.max(
                  0,
                  Math.min(samples.length - 1, Math.round(e.nativeEvent.contentOffset.x / width)),
                ),
              )
            }
            scrollEventThrottle={64}
            renderItem={({ item: entry }) => (
              <View style={{ width }}>
                <Zoom>
                  <Image
                    source={entry.image}
                    style={layout.square}
                    accessibilityLabel={entry.name}
                  />
                </Zoom>
              </View>
            )}
          />
        )}
      </View>
      <View style={layout.row}>
        <IconButton
          label="Previous sample"
          icon={ChevronLeft}
          disabled={position === 0}
          onPress={() => move(-1)}
        />
        <Copy variant="label">
          {position + 1} of {samples.length}
        </Copy>
        <IconButton
          label="Next sample"
          icon={ChevronRight}
          disabled={position === samples.length - 1}
          onPress={() => move(1)}
        />
      </View>
      <Copy variant="title">{item.name}</Copy>
      <Copy>{item.prompt}</Copy>
      <Copy variant="meta">JDG collection · Seed {item.seed}</Copy>
      <Button
        title="Try this design"
        onPress={() =>
          router.navigate({ pathname: '/studio', params: { sample: String(position) } })
        }
      />
    </Page>
  )
}
export default function Sample() {
  const { index } = useLocalSearchParams<{ index: string }>()
  const initial = Number(index)
  if (!samples[initial])
    return (
      <Page back>
        <Copy>Design unavailable.</Copy>
      </Page>
    )
  return <Preview key={initial} initial={initial} />
}
