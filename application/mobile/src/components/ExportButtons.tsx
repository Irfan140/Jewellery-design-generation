import { View } from 'react-native'
import { Download, Share2 } from 'lucide-react-native'
import { useMutation } from '@tanstack/react-query'
import { exportImage } from '@/services/export'
import { Button, Copy, layout } from './ui'

export function ExportButtons({ id }: { id: string }) {
  const task = useMutation({ mutationFn: (action: 'save' | 'share') => exportImage(id, action) })
  return (
    <View style={layout.stack}>
      <View style={layout.row}>
        <View style={layout.grow}>
          <Button
            kind="outline"
            icon={Download}
            title="Save PNG"
            disabled={task.isPending}
            onPress={() => task.mutate('save')}
          />
        </View>
        <View style={layout.grow}>
          <Button
            kind="outline"
            icon={Share2}
            title="Share"
            disabled={task.isPending}
            onPress={() => task.mutate('share')}
          />
        </View>
      </View>
      {task.isPending && <Copy variant="meta">Preparing image…</Copy>}
      {task.isSuccess && task.variables === 'save' && <Copy variant="meta">Image saved.</Copy>}
      {task.error && task.error.name !== 'AbortError' && (
        <Copy variant="error">{task.error.message}</Copy>
      )}
    </View>
  )
}
