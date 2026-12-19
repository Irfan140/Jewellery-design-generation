import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { ArrowUpRight, ArrowRight } from 'lucide-react-native'
import { Button, Copy, layout, Page } from '@/components/ui'
import { campaigns, samples } from '@/lib/art'
import { font, useTheme } from '@/theme'

function Campaigns() {
  const [width, setWidth] = useState(0)
  const [active, select] = useState(0)
  return (
    <View style={s.hero} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={(e) => select(Math.round(e.nativeEvent.contentOffset.x / width))}
          scrollEventThrottle={64}
        >
          {campaigns.map((item) => (
            <View key={item.title} style={[s.slide, { width }]}>
              <Image
                source={item.image}
                style={StyleSheet.absoluteFill}
                contentPosition="right center"
                accessibilityLabel={item.title + ' ' + item.detail + ' earrings'}
              />
              <LinearGradient
                colors={['#120b0560', 'transparent', '#150d07ec']}
                locations={[0, 0.28, 1]}
                style={s.overlay}
              >
                <Copy variant="label" style={s.gold}>
                  The JDG collection
                </Copy>
                <View>
                  <Copy style={s.heading}>{item.title}</Copy>
                  <Copy style={[s.heading, s.italic]}>{item.detail}</Copy>
                </View>
              </LinearGradient>
            </View>
          ))}
        </ScrollView>
      )}
      <View pointerEvents="none" style={s.indicators}>
        {campaigns.map((item, i) => (
          <View key={item.title} style={[s.line, i === active && s.active]} />
        ))}
      </View>
    </View>
  )
}

function Grid({ limit }: { limit?: number }) {
  const theme = useTheme()
  return (
    <View style={layout.grid}>
      {samples.slice(0, limit).map((item, index) => (
        <Pressable
          key={item.src}
          accessibilityRole="button"
          accessibilityLabel={item.name}
          style={layout.half}
          onPress={() => router.push({ pathname: '/sample', params: { index } })}
        >
          <Image source={item.image} style={layout.square} transition={180} />
          <View style={s.caption}>
            <Copy style={s.name}>{item.name}</Copy>
            <ArrowUpRight color={theme.gold} size={16} />
          </View>
        </Pressable>
      ))}
    </View>
  )
}
export function Home() {
  return (
    <Page>
      <Campaigns />
      <Button
        title="Start designing"
        icon={ArrowRight}
        onPress={() => router.navigate('/studio')}
      />
      <View style={layout.row}>
        <Copy variant="subtitle">Featured designs</Copy>
        <Button
          title="View all"
          icon={ArrowRight}
          kind="link"
          onPress={() => router.navigate('/gallery')}
        />
      </View>
      <Grid limit={4} />
    </Page>
  )
}
export function Gallery() {
  return (
    <Page>
      <View style={layout.stack}>
        <Copy variant="label">Inspiration</Copy>
        <Copy variant="title">Design gallery</Copy>
      </View>
      <Grid />
    </Page>
  )
}
const s = StyleSheet.create({
  slide: { height: 375 },
  hero: { height: 375, borderRadius: 18, overflow: 'hidden', backgroundColor: '#352316' },
  overlay: { flex: 1, padding: 22, paddingBottom: 45, justifyContent: 'space-between' },
  heading: { fontFamily: font.serif, fontSize: 54, lineHeight: 55, color: '#fff9ed' },
  gold: { color: '#ffdfa1' },
  italic: { fontFamily: font.italic, color: '#ffdfa1' },
  indicators: { position: 'absolute', bottom: 22, left: 24, flexDirection: 'row', gap: 5 },
  line: { height: 2, width: 18, backgroundColor: '#ffffff70' },
  active: { width: 36, backgroundColor: '#ffdfa1' },
  caption: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 3 },
  name: { fontFamily: font.serif, fontSize: 20, flex: 1, lineHeight: 24 },
})
