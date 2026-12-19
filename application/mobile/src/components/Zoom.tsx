import { useState, type PropsWithChildren } from 'react'
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native'
import { GestureHandlerRootView, Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  clamp,
  withTiming,
} from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Expand, X } from 'lucide-react-native'
import { useTheme } from '@/theme'
import { IconButton, Copy, layout } from './ui'

function Canvas({ children }: PropsWithChildren) {
  const { width, height } = useWindowDimensions()
  const size = Math.min(width, height * 0.74)
  const scale = useSharedValue(1)
  const start = useSharedValue(1)
  const x = useSharedValue(0)
  const y = useSharedValue(0)
  const pinch = Gesture.Pinch()
    .onStart(() => {
      start.value = scale.value
    })
    .onUpdate((e) => {
      scale.value = clamp(start.value * e.scale, 1, 5)
      const bound = ((scale.value - 1) * size) / 2
      x.value = clamp(x.value, -bound, bound)
      y.value = clamp(y.value, -bound, bound)
    })
  const pan = Gesture.Pan()
    .averageTouches(true)
    .onChange((e) => {
      const bound = ((scale.value - 1) * size) / 2
      x.value = clamp(x.value + e.changeX, -bound, bound)
      y.value = clamp(y.value + e.changeY, -bound, bound)
    })
  const tap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      scale.value = withTiming(scale.value > 1 ? 1 : 2.5)
      x.value = withTiming(0)
      y.value = withTiming(0)
    })
  const transform = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }],
  }))
  return (
    <GestureDetector gesture={Gesture.Simultaneous(pinch, pan, tap)}>
      <View style={[s.crop, { width: size, height: size }]}>
        <Animated.View style={transform}>{children}</Animated.View>
      </View>
    </GestureDetector>
  )
}
export function Zoom({ children }: PropsWithChildren) {
  const [open, show] = useState(false)
  const t = useTheme()
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Enlarge design"
        onPress={() => show(true)}
      >
        {children}
        <View style={s.badge}>
          <Expand size={18} color="white" />
        </View>
      </Pressable>
      <Modal visible={open} onRequestClose={() => show(false)} animationType="fade">
        <GestureHandlerRootView style={layout.grow}>
          <SafeAreaView style={[s.preview, { backgroundColor: t.bg }]}>
            <IconButton icon={X} label="Close preview" onPress={() => show(false)} />
            {open && <Canvas>{children}</Canvas>}
            <Copy variant="meta">Pinch or double-tap to zoom</Copy>
          </SafeAreaView>
        </GestureHandlerRootView>
      </Modal>
    </>
  )
}
const s = StyleSheet.create({
  preview: { flex: 1, alignItems: 'center', justifyContent: 'space-evenly' },
  crop: { overflow: 'hidden' },
  badge: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    backgroundColor: '#181411a8',
    padding: 10,
    borderRadius: 20,
  },
})
