import { File, Paths } from 'expo-file-system'
import * as MediaLibrary from 'expo-media-library'
import * as Sharing from 'expo-sharing'
import { Platform } from 'react-native'
import { designs, sessionHeaders } from './designs'

export async function exportImage(id: string, action: 'save' | 'share') {
  if (action === 'share' && !(await Sharing.isAvailableAsync()))
    throw new Error('Sharing is unavailable on this device.')
  if (action === 'save' && (Platform.OS === 'ios' || Number(Platform.Version) < 33)) {
    const { granted } = await MediaLibrary.requestPermissionsAsync(true)
    if (!granted) throw new Error('Allow JDG to save images in device settings.')
  }
  const url = designs.image(id)
  const file = new File(Paths.cache, 'jdg-' + id + '-' + Date.now() + '.png')
  try {
    await File.downloadFileAsync(url, file, { headers: await sessionHeaders() })
    if (action === 'save') await MediaLibrary.saveToLibraryAsync(file.uri)
    else
      await Sharing.shareAsync(file.uri, {
        mimeType: 'image/png',
        UTI: 'public.png',
        dialogTitle: 'Share design',
      })
  } catch {
    throw new Error('Could not ' + action + ' this image. Check your connection and permissions.')
  } finally {
    if (file.exists) file.delete()
  }
}
