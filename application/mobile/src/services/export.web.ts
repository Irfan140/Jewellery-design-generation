import { designs } from './designs'
export async function exportImage(id: string, action: 'save' | 'share') {
  const response = await fetch(designs.image(id), { credentials: 'include' })
  if (!response.ok) throw new Error('Could not download the design.')
  const file = new File([await response.blob()], 'jdg-' + id + '.png', { type: 'image/png' })
  if (action === 'share') {
    if (!navigator.canShare?.({ files: [file] }))
      throw new Error('Use Save PNG to share this file manually.')
    await navigator.share({ files: [file] })
    return
  }
  const anchor = document.createElement('a')
  const url = URL.createObjectURL(file)
  anchor.href = url
  anchor.download = file.name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
